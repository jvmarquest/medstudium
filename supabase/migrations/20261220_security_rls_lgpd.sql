-- Migration: Security Hardening, RLS Consolidation, Billing Protection & LGPD Compliance
-- Created at: 2026-12-20
-- Idempotent: safe to re-run in Supabase SQL Editor / CLI migrations.

BEGIN;

-- ============================================================================
-- 1. PROFILES: Constraints, Grants Mínimos e Políticas RLS Estritas
-- ============================================================================

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'profiles'
  ) THEN
    -- Garantir colunas necessárias sem quebrar bancos existentes
    ALTER TABLE public.profiles
      ADD COLUMN IF NOT EXISTS plan text NOT NULL DEFAULT 'free',
      ADD COLUMN IF NOT EXISTS subscription_status text NOT NULL DEFAULT 'free',
      ADD COLUMN IF NOT EXISTS is_premium boolean NOT NULL DEFAULT false,
      ADD COLUMN IF NOT EXISTS trial_started_at timestamptz,
      ADD COLUMN IF NOT EXISTS trial_expires_at timestamptz,
      ADD COLUMN IF NOT EXISTS stripe_customer_id text,
      ADD COLUMN IF NOT EXISTS stripe_subscription_id text,
      ADD COLUMN IF NOT EXISTS stripe_price_id text,
      ADD COLUMN IF NOT EXISTS current_period_end timestamptz,
      ADD COLUMN IF NOT EXISTS onboarding_completed boolean NOT NULL DEFAULT false,
      ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

    -- Corrigir default legado ('inactive') que violava subscription_status_check
    ALTER TABLE public.profiles
      ALTER COLUMN subscription_status SET DEFAULT 'free',
      ALTER COLUMN plan SET DEFAULT 'free',
      ALTER COLUMN is_premium SET DEFAULT false,
      ALTER COLUMN onboarding_completed SET DEFAULT false;

    -- Normalizar eventuais valores legados antes de recriar constraints
    UPDATE public.profiles
    SET subscription_status = 'free'
    WHERE subscription_status IS NULL
       OR subscription_status NOT IN ('trial', 'active', 'expired', 'free', 'canceled', 'canceled_pending');

    UPDATE public.profiles
    SET plan = 'free'
    WHERE plan IS NULL
       OR plan NOT IN ('free', 'monthly', 'lifetime', 'dev');

    ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_plan_check;
    ALTER TABLE public.profiles
      ADD CONSTRAINT profiles_plan_check
      CHECK (plan IN ('free', 'monthly', 'lifetime', 'dev'));

    ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS subscription_status_check;
    ALTER TABLE public.profiles
      ADD CONSTRAINT subscription_status_check
      CHECK (subscription_status IN ('trial', 'active', 'expired', 'free', 'canceled', 'canceled_pending'));

    CREATE INDEX IF NOT EXISTS idx_profiles_stripe_customer_id
      ON public.profiles (stripe_customer_id);

    -- Revogar permissões excessivas (especialmente de anon)
    REVOKE ALL ON TABLE public.profiles FROM anon;
    REVOKE ALL ON TABLE public.profiles FROM authenticated;
    GRANT SELECT, INSERT, UPDATE ON TABLE public.profiles TO authenticated;
    GRANT ALL ON TABLE public.profiles TO service_role;

    ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

    -- Remover policies antigas/duplicadas
    DROP POLICY IF EXISTS "Users can view own profile payment data" ON public.profiles;
    DROP POLICY IF EXISTS "Users can view own profile" ON public.profiles;
    DROP POLICY IF EXISTS "Users can insert own profile" ON public.profiles;
    DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;

    CREATE POLICY "Users can view own profile"
      ON public.profiles
      FOR SELECT
      USING (auth.uid() = id);

    CREATE POLICY "Users can insert own profile"
      ON public.profiles
      FOR INSERT
      WITH CHECK (
        auth.uid() = id
        AND plan = 'free'
        AND subscription_status = 'free'
        AND is_premium = false
        AND stripe_customer_id IS NULL
        AND stripe_subscription_id IS NULL
        AND stripe_price_id IS NULL
        AND current_period_end IS NULL
        AND trial_started_at IS NULL
        AND trial_expires_at IS NULL
      );

    CREATE POLICY "Users can update own profile"
      ON public.profiles
      FOR UPDATE
      USING (auth.uid() = id)
      WITH CHECK (auth.uid() = id);
  END IF;
END $$;

-- Trigger de proteção contra escalação de privilégio em colunas de cobrança/plano
CREATE OR REPLACE FUNCTION public.protect_profile_billing_columns()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_jwt_role text := current_setting('request.jwt.claim.role', true);
  v_is_privileged boolean := (
    current_user IN ('service_role', 'postgres', 'supabase_admin')
    OR v_jwt_role = 'service_role'
    OR current_setting('app.allow_billing_update', true) = 'true'
  );
BEGIN
  IF v_is_privileged THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    IF COALESCE(NEW.plan, 'free') <> 'free'
       OR COALESCE(NEW.subscription_status, 'free') <> 'free'
       OR COALESCE(NEW.is_premium, false) <> false
       OR NEW.stripe_customer_id IS NOT NULL
       OR NEW.stripe_subscription_id IS NOT NULL
       OR NEW.stripe_price_id IS NOT NULL
       OR NEW.current_period_end IS NOT NULL
       OR NEW.trial_started_at IS NOT NULL
       OR NEW.trial_expires_at IS NOT NULL THEN
      RAISE EXCEPTION 'Operação não permitida: campos de plano e cobrança são controlados pelo servidor.';
    END IF;
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    IF NEW.plan IS DISTINCT FROM OLD.plan
       OR NEW.subscription_status IS DISTINCT FROM OLD.subscription_status
       OR NEW.is_premium IS DISTINCT FROM OLD.is_premium
       OR NEW.stripe_customer_id IS DISTINCT FROM OLD.stripe_customer_id
       OR NEW.stripe_subscription_id IS DISTINCT FROM OLD.stripe_subscription_id
       OR NEW.stripe_price_id IS DISTINCT FROM OLD.stripe_price_id
       OR NEW.current_period_end IS DISTINCT FROM OLD.current_period_end
       OR NEW.trial_started_at IS DISTINCT FROM OLD.trial_started_at
       OR NEW.trial_expires_at IS DISTINCT FROM OLD.trial_expires_at THEN
      RAISE EXCEPTION 'Operação não permitida: não é possível alterar plano ou cobrança diretamente pelo cliente.';
    END IF;
  END IF;

  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'profiles'
  ) THEN
    DROP TRIGGER IF EXISTS trg_protect_profile_billing_columns ON public.profiles;
    CREATE TRIGGER trg_protect_profile_billing_columns
      BEFORE INSERT OR UPDATE ON public.profiles
      FOR EACH ROW
      EXECUTE FUNCTION public.protect_profile_billing_columns();
  END IF;
END $$;

-- ============================================================================
-- 2. RPC SEGURA: activate_free_plan() (substitui .update() direto no cliente)
-- ============================================================================

CREATE OR REPLACE FUNCTION public.activate_free_plan()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_profile record;
BEGIN
  IF v_user_id IS NULL THEN
    RETURN jsonb_build_object(
      'success', false,
      'error', 'Usuário não autenticado.'
    );
  END IF;

  SELECT id, plan, subscription_status, is_premium, trial_started_at, trial_expires_at
    INTO v_profile
    FROM public.profiles
   WHERE id = v_user_id;

  PERFORM set_config('app.allow_billing_update', 'true', true);

  IF NOT FOUND THEN
    INSERT INTO public.profiles (
      id,
      plan,
      subscription_status,
      is_premium,
      onboarding_completed,
      updated_at
    ) VALUES (
      v_user_id,
      'free',
      'free',
      false,
      false,
      now()
    );

    RETURN jsonb_build_object(
      'success', true,
      'plan', 'free',
      'subscription_status', 'free',
      'is_premium', false
    );
  END IF;

  -- Não rebaixar plano pago ativo ou lifetime
  IF v_profile.plan IN ('monthly', 'lifetime')
     AND v_profile.subscription_status IN ('active', 'canceled_pending') THEN
    RETURN jsonb_build_object(
      'success', false,
      'error', 'Você já possui um plano pago ativo.',
      'plan', v_profile.plan,
      'subscription_status', v_profile.subscription_status
    );
  END IF;

  -- Impedir reinício de trial já utilizado (mantém 'free' se já usou ou expirou)
  UPDATE public.profiles
     SET plan = 'free',
         subscription_status = 'free',
         is_premium = false,
         updated_at = now()
   WHERE id = v_user_id;

  RETURN jsonb_build_object(
    'success', true,
    'plan', 'free',
    'subscription_status', 'free',
    'is_premium', false
  );
END;
$$;

REVOKE ALL ON FUNCTION public.activate_free_plan() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.activate_free_plan() FROM anon;
GRANT EXECUTE ON FUNCTION public.activate_free_plan() TO authenticated, service_role;

-- ============================================================================
-- 3. CORRIGIR TRIGGERS LEGADOS (sync_user_preferences, sync_subscription, theme limit)
-- ============================================================================

-- Remove atualização de colunas dropadas (full_name, exam_date, study_days_per_week)
CREATE OR REPLACE FUNCTION public.handle_sync_user_preferences_to_profile()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.profiles
     SET onboarding_completed = COALESCE(NEW.onboarding_completed, onboarding_completed),
         updated_at = now()
   WHERE id = NEW.user_id;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.sync_subscription_to_profile()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_current_plan text;
BEGIN
  SELECT plan INTO v_current_plan
    FROM public.profiles
   WHERE id = NEW.user_id;

  -- Nunca rebaixar usuário lifetime por evento antigo de assinatura
  IF v_current_plan = 'lifetime' AND NEW.status IN ('canceled', 'unpaid', 'incomplete_expired', 'past_due') THEN
    RETURN NEW;
  END IF;

  PERFORM set_config('app.allow_billing_update', 'true', true);

  IF (TG_OP = 'UPDATE' AND OLD.status IS DISTINCT FROM NEW.status) OR TG_OP = 'INSERT' THEN
    IF NEW.status IN ('active', 'lifetime') THEN
      UPDATE public.profiles
         SET subscription_status = 'active',
             plan = CASE WHEN NEW.status = 'lifetime' THEN 'lifetime' ELSE COALESCE(plan, 'monthly') END,
             is_premium = true,
             updated_at = now()
       WHERE id = NEW.user_id;
    ELSIF NEW.status = 'trialing' THEN
      UPDATE public.profiles
         SET subscription_status = 'trial',
             is_premium = false,
             updated_at = now()
       WHERE id = NEW.user_id;
    ELSIF NEW.status IN ('canceled', 'unpaid', 'incomplete_expired', 'past_due') THEN
      UPDATE public.profiles
         SET subscription_status = 'expired',
             plan = 'free',
             is_premium = false,
             updated_at = now()
       WHERE id = NEW.user_id;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

-- Corrige check_theme_limit: usa NEW.user_id, respeita current_period_end e search_path fixo
CREATE OR REPLACE FUNCTION public.check_theme_limit()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_sub_status text;
  v_plan text;
  v_period_end timestamptz;
  v_trial_expires timestamptz;
  v_theme_count int;
  v_target_user uuid := COALESCE(NEW.user_id, auth.uid());
BEGIN
  IF v_target_user IS NULL THEN
    RAISE EXCEPTION 'Usuário inválido ao cadastrar tema.';
  END IF;

  SELECT subscription_status, plan, current_period_end, trial_expires_at
    INTO v_sub_status, v_plan, v_period_end, v_trial_expires
    FROM public.profiles
   WHERE id = v_target_user;

  -- Lifetime ativo
  IF v_plan = 'lifetime' AND COALESCE(v_sub_status, 'active') NOT IN ('canceled', 'expired') THEN
    RETURN NEW;
  END IF;

  -- Assinatura mensal ativa
  IF v_sub_status = 'active' AND (v_period_end IS NULL OR v_period_end > now()) THEN
    RETURN NEW;
  END IF;

  -- Cancelamento agendado ainda dentro do período pago
  IF v_sub_status = 'canceled_pending' AND v_period_end IS NOT NULL AND v_period_end > now() THEN
    RETURN NEW;
  END IF;

  -- Trial ainda dentro da validade
  IF v_sub_status = 'trial' AND v_trial_expires IS NOT NULL AND v_trial_expires > now() THEN
    RETURN NEW;
  END IF;

  -- Plano gratuito / expirado / cancelado: limite de 10 temas
  SELECT count(*) INTO v_theme_count
    FROM public.themes
   WHERE user_id = v_target_user;

  IF v_theme_count >= 10 THEN
    RAISE EXCEPTION 'Limite do plano gratuito atingido (Max: 10 temas). Faça upgrade para continuar.';
  END IF;

  RETURN NEW;
END;
$$;

-- ============================================================================
-- 4. RLS CONSOLIDADA EM TABELAS DE DADOS DO USUÁRIO
-- ============================================================================

DO $$
DECLARE
  v_table text;
BEGIN
  FOREACH v_table IN ARRAY ARRAY['themes', 'reviews', 'theme_reviews', 'user_preferences']
  LOOP
    IF EXISTS (
      SELECT 1 FROM information_schema.tables
      WHERE table_schema = 'public' AND table_name = v_table
    ) THEN
      EXECUTE format('REVOKE ALL ON TABLE public.%I FROM anon', v_table);
      EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.%I TO authenticated', v_table);
      EXECUTE format('GRANT ALL ON TABLE public.%I TO service_role', v_table);
      EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', v_table);

      EXECUTE format('DROP POLICY IF EXISTS "Users can select own %I" ON public.%I', v_table, v_table);
      EXECUTE format('DROP POLICY IF EXISTS "Users can insert own %I" ON public.%I', v_table, v_table);
      EXECUTE format('DROP POLICY IF EXISTS "Users can update own %I" ON public.%I', v_table, v_table);
      EXECUTE format('DROP POLICY IF EXISTS "Users can delete own %I" ON public.%I', v_table, v_table);

      EXECUTE format(
        'CREATE POLICY "Users can select own %I" ON public.%I FOR SELECT USING (auth.uid() = user_id)',
        v_table, v_table
      );
      EXECUTE format(
        'CREATE POLICY "Users can insert own %I" ON public.%I FOR INSERT WITH CHECK (auth.uid() = user_id)',
        v_table, v_table
      );
      EXECUTE format(
        'CREATE POLICY "Users can update own %I" ON public.%I FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id)',
        v_table, v_table
      );
      EXECUTE format(
        'CREATE POLICY "Users can delete own %I" ON public.%I FOR DELETE USING (auth.uid() = user_id)',
        v_table, v_table
      );
    END IF;
  END LOOP;

  -- Subscriptions: leitura própria apenas; escrita restrita ao service_role
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'subscriptions'
  ) THEN
    REVOKE ALL ON TABLE public.subscriptions FROM anon;
    REVOKE ALL ON TABLE public.subscriptions FROM authenticated;
    GRANT SELECT ON TABLE public.subscriptions TO authenticated;
    GRANT ALL ON TABLE public.subscriptions TO service_role;
    ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;

    DROP POLICY IF EXISTS "Users can select own subscriptions" ON public.subscriptions;
    CREATE POLICY "Users can select own subscriptions"
      ON public.subscriptions
      FOR SELECT
      USING (auth.uid() = user_id);
  END IF;
END $$;

-- ============================================================================
-- 5. LGPD: REGISTRO DE CONSENTIMENTO (Art. 8º, §2º)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.user_consents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  terms_version text NOT NULL,
  privacy_version text NOT NULL,
  source text NOT NULL CHECK (source IN ('signup', 'oauth', 'settings', 'checkout')),
  accepted boolean NOT NULL DEFAULT true,
  accepted_at timestamptz NOT NULL DEFAULT now(),
  user_agent text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_user_consents_user_accepted
  ON public.user_consents (user_id, accepted_at DESC);

REVOKE ALL ON TABLE public.user_consents FROM anon;
REVOKE ALL ON TABLE public.user_consents FROM authenticated;
GRANT SELECT, INSERT ON TABLE public.user_consents TO authenticated;
GRANT ALL ON TABLE public.user_consents TO service_role;

ALTER TABLE public.user_consents ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own consents" ON public.user_consents;
DROP POLICY IF EXISTS "Users can insert own consents" ON public.user_consents;

CREATE POLICY "Users can view own consents"
  ON public.user_consents
  FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own consents"
  ON public.user_consents
  FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- ============================================================================
-- 6. IDEMPOTÊNCIA DO WEBHOOK STRIPE (acesso exclusivo service_role)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.stripe_webhook_events (
  event_id text PRIMARY KEY,
  event_type text NOT NULL,
  processed_at timestamptz NOT NULL DEFAULT now()
);

REVOKE ALL ON TABLE public.stripe_webhook_events FROM anon;
REVOKE ALL ON TABLE public.stripe_webhook_events FROM authenticated;
GRANT ALL ON TABLE public.stripe_webhook_events TO service_role;

ALTER TABLE public.stripe_webhook_events ENABLE ROW LEVEL SECURITY;

COMMIT;
