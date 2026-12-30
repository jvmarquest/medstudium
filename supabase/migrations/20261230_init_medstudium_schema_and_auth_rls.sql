-- Migration: Initial MedStudium Schema, Auth Triggers, Billing Protection, RLS & LGPD
-- Project: MedStudium (dbasrieullmopgvklfdj)
-- Created at: 2026-12-30
-- Idempotent: safe to re-run.

-- ============================================================================
-- 1. TABLES
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  plan text NOT NULL DEFAULT 'free' CHECK (plan IN ('free', 'monthly', 'lifetime', 'dev')),
  subscription_status text NOT NULL DEFAULT 'free' CHECK (subscription_status IN ('trial', 'active', 'expired', 'free', 'canceled', 'canceled_pending')),
  is_premium boolean NOT NULL DEFAULT false,
  trial_started_at timestamptz,
  trial_expires_at timestamptz,
  stripe_customer_id text,
  stripe_subscription_id text,
  stripe_price_id text,
  current_period_end timestamptz,
  onboarding_completed boolean NOT NULL DEFAULT false,
  onboarding_completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_profiles_stripe_customer_id
  ON public.profiles (stripe_customer_id)
  WHERE stripe_customer_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.user_preferences (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  nome text,
  sexo text CHECK (sexo IS NULL OR sexo IN ('M', 'F')),
  data_prova date,
  dias_disponiveis_semana integer NOT NULL DEFAULT 5,
  especialidades jsonb NOT NULL DEFAULT '["Clínica Médica","Cirurgia Geral","Pediatria","Ginecologia e Obstetrícia","Medicina Preventiva"]'::jsonb,
  prioridades_por_especialidade jsonb NOT NULL DEFAULT '{}'::jsonb,
  onboarding_completed boolean NOT NULL DEFAULT false,
  last_sync_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.themes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  nome text NOT NULL,
  especialidade text,
  grande_area text,
  data_estudo_inicial date,
  total_questoes integer NOT NULL DEFAULT 0,
  acertos integer NOT NULL DEFAULT 0,
  taxa_acerto numeric NOT NULL DEFAULT 0,
  dificuldade text NOT NULL DEFAULT 'Médio',
  ultima_revisao date,
  proxima_revisao date,
  srs_level integer NOT NULL DEFAULT 0,
  image_url text,
  study_mode text NOT NULL DEFAULT 'questions',
  self_evaluation text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_themes_user_next_review
  ON public.themes (user_id, proxima_revisao);

CREATE INDEX IF NOT EXISTS idx_themes_user_created_at
  ON public.themes (user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  theme_id uuid NOT NULL REFERENCES public.themes(id) ON DELETE CASCADE,
  data_prevista date,
  data_realizada date,
  taxa_acerto numeric,
  dificuldade_resultante text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_reviews_user_completed_date
  ON public.reviews (user_id, data_realizada);

CREATE INDEX IF NOT EXISTS idx_reviews_theme_id
  ON public.reviews (theme_id);

CREATE TABLE IF NOT EXISTS public.theme_reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  theme_id uuid NOT NULL REFERENCES public.themes(id) ON DELETE CASCADE,
  total_questions integer NOT NULL DEFAULT 0,
  correct_answers integer NOT NULL DEFAULT 0,
  accuracy_percent numeric NOT NULL DEFAULT 0,
  difficulty text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_theme_reviews_theme_created_at
  ON public.theme_reviews (theme_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_theme_reviews_user_id
  ON public.theme_reviews (user_id);

CREATE TABLE IF NOT EXISTS public.subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'free',
  plan text NOT NULL DEFAULT 'free',
  expires_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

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

CREATE TABLE IF NOT EXISTS public.stripe_webhook_events (
  event_id text PRIMARY KEY,
  event_type text NOT NULL,
  processed_at timestamptz NOT NULL DEFAULT now()
);

-- ============================================================================
-- 2. GRANTS & ROW LEVEL SECURITY
-- ============================================================================

REVOKE ALL ON TABLE public.profiles FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE public.profiles TO authenticated;
GRANT ALL ON TABLE public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can insert own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;

CREATE POLICY "Users can view own profile"
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING ((select auth.uid()) = id);

CREATE POLICY "Users can insert own profile"
  ON public.profiles
  FOR INSERT
  TO authenticated
  WITH CHECK (
    (select auth.uid()) = id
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
  TO authenticated
  USING ((select auth.uid()) = id)
  WITH CHECK ((select auth.uid()) = id);

-- User data tables: full CRUD scoped strictly to owner
DO $$
DECLARE
  v_table text;
BEGIN
  FOREACH v_table IN ARRAY ARRAY['themes', 'reviews', 'theme_reviews', 'user_preferences']
  LOOP
    EXECUTE format('REVOKE ALL ON TABLE public.%I FROM anon, authenticated', v_table);
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.%I TO authenticated', v_table);
    EXECUTE format('GRANT ALL ON TABLE public.%I TO service_role', v_table);
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', v_table);

    EXECUTE format('DROP POLICY IF EXISTS "Users can select own %I" ON public.%I', v_table, v_table);
    EXECUTE format('DROP POLICY IF EXISTS "Users can insert own %I" ON public.%I', v_table, v_table);
    EXECUTE format('DROP POLICY IF EXISTS "Users can update own %I" ON public.%I', v_table, v_table);
    EXECUTE format('DROP POLICY IF EXISTS "Users can delete own %I" ON public.%I', v_table, v_table);

    EXECUTE format(
      'CREATE POLICY "Users can select own %I" ON public.%I FOR SELECT TO authenticated USING ((select auth.uid()) = user_id)',
      v_table, v_table
    );
    EXECUTE format(
      'CREATE POLICY "Users can insert own %I" ON public.%I FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = user_id)',
      v_table, v_table
    );
    EXECUTE format(
      'CREATE POLICY "Users can update own %I" ON public.%I FOR UPDATE TO authenticated USING ((select auth.uid()) = user_id) WITH CHECK ((select auth.uid()) = user_id)',
      v_table, v_table
    );
    EXECUTE format(
      'CREATE POLICY "Users can delete own %I" ON public.%I FOR DELETE TO authenticated USING ((select auth.uid()) = user_id)',
      v_table, v_table
    );
  END LOOP;
END $$;

-- Subscriptions: read-only for owner; writes strictly via service_role
REVOKE ALL ON TABLE public.subscriptions FROM anon, authenticated;
GRANT SELECT ON TABLE public.subscriptions TO authenticated;
GRANT ALL ON TABLE public.subscriptions TO service_role;
ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can select own subscriptions" ON public.subscriptions;
CREATE POLICY "Users can select own subscriptions"
  ON public.subscriptions
  FOR SELECT
  TO authenticated
  USING ((select auth.uid()) = user_id);

-- LGPD Consents: append-only & read for owner
REVOKE ALL ON TABLE public.user_consents FROM anon, authenticated;
GRANT SELECT, INSERT ON TABLE public.user_consents TO authenticated;
GRANT ALL ON TABLE public.user_consents TO service_role;
ALTER TABLE public.user_consents ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own consents" ON public.user_consents;
DROP POLICY IF EXISTS "Users can insert own consents" ON public.user_consents;

CREATE POLICY "Users can view own consents"
  ON public.user_consents
  FOR SELECT
  TO authenticated
  USING ((select auth.uid()) = user_id);

CREATE POLICY "Users can insert own consents"
  ON public.user_consents
  FOR INSERT
  TO authenticated
  WITH CHECK ((select auth.uid()) = user_id);

-- Stripe webhook idempotency: service_role only
REVOKE ALL ON TABLE public.stripe_webhook_events FROM anon, authenticated;
GRANT ALL ON TABLE public.stripe_webhook_events TO service_role;
ALTER TABLE public.stripe_webhook_events ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- 3. SECURITY DEFINER FUNCTIONS & TRIGGERS (SET search_path = '')
-- ============================================================================

-- Prevent clients from escalating plan/billing columns on public.profiles
CREATE OR REPLACE FUNCTION public.protect_profile_billing_columns()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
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
    NEW.updated_at := now();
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
    NEW.updated_at := now();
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

REVOKE ALL ON FUNCTION public.protect_profile_billing_columns() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_protect_profile_billing_columns ON public.profiles;
CREATE TRIGGER trg_protect_profile_billing_columns
  BEFORE INSERT OR UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_profile_billing_columns();

-- Auto-create profile & user_preferences when a new auth.users row is created
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_name text := COALESCE(
    NULLIF(btrim(NEW.raw_user_meta_data->>'full_name'), ''),
    NULLIF(btrim(NEW.raw_user_meta_data->>'name'), '')
  );
BEGIN
  INSERT INTO public.profiles (
    id,
    plan,
    subscription_status,
    is_premium,
    onboarding_completed
  ) VALUES (
    NEW.id,
    'free',
    'free',
    false,
    false
  )
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.user_preferences (
    user_id,
    nome,
    onboarding_completed
  ) VALUES (
    NEW.id,
    v_name,
    false
  )
  ON CONFLICT (user_id) DO NOTHING;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- Keep profiles.onboarding_completed synced with user_preferences
CREATE OR REPLACE FUNCTION public.handle_sync_user_preferences_to_profile()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  UPDATE public.profiles
     SET onboarding_completed = COALESCE(NEW.onboarding_completed, onboarding_completed),
         onboarding_completed_at = CASE
           WHEN NEW.onboarding_completed = true AND onboarding_completed_at IS NULL THEN now()
           ELSE onboarding_completed_at
         END,
         updated_at = now()
   WHERE id = NEW.user_id;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.handle_sync_user_preferences_to_profile() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_sync_user_preferences_to_profile ON public.user_preferences;
CREATE TRIGGER trg_sync_user_preferences_to_profile
  AFTER INSERT OR UPDATE OF onboarding_completed ON public.user_preferences
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_sync_user_preferences_to_profile();

-- Sync subscriptions table updates to profiles
CREATE OR REPLACE FUNCTION public.sync_subscription_to_profile()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_current_plan text;
BEGIN
  SELECT plan INTO v_current_plan
    FROM public.profiles
   WHERE id = NEW.user_id;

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

REVOKE ALL ON FUNCTION public.sync_subscription_to_profile() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_sync_subscription_to_profile ON public.subscriptions;
CREATE TRIGGER trg_sync_subscription_to_profile
  AFTER INSERT OR UPDATE ON public.subscriptions
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_subscription_to_profile();

-- Enforce free-tier 10 theme limit
CREATE OR REPLACE FUNCTION public.check_theme_limit()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_sub_status text;
  v_plan text;
  v_period_end timestamptz;
  v_trial_expires timestamptz;
  v_theme_count integer;
  v_target_user uuid := COALESCE(NEW.user_id, auth.uid());
BEGIN
  IF v_target_user IS NULL THEN
    RAISE EXCEPTION 'Usuário inválido ao cadastrar tema.';
  END IF;

  SELECT subscription_status, plan, current_period_end, trial_expires_at
    INTO v_sub_status, v_plan, v_period_end, v_trial_expires
    FROM public.profiles
   WHERE id = v_target_user;

  IF v_plan = 'lifetime' AND COALESCE(v_sub_status, 'active') NOT IN ('canceled', 'expired') THEN
    RETURN NEW;
  END IF;

  IF v_sub_status = 'active' AND (v_period_end IS NULL OR v_period_end > now()) THEN
    RETURN NEW;
  END IF;

  IF v_sub_status = 'canceled_pending' AND v_period_end IS NOT NULL AND v_period_end > now() THEN
    RETURN NEW;
  END IF;

  IF v_sub_status = 'trial' AND v_trial_expires IS NOT NULL AND v_trial_expires > now() THEN
    RETURN NEW;
  END IF;

  SELECT count(*) INTO v_theme_count
    FROM public.themes
   WHERE user_id = v_target_user;

  IF v_theme_count >= 10 THEN
    RAISE EXCEPTION 'Limite do plano gratuito atingido (Max: 10 temas). Faça upgrade para continuar.';
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.check_theme_limit() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_check_theme_limit ON public.themes;
CREATE TRIGGER trg_check_theme_limit
  BEFORE INSERT ON public.themes
  FOR EACH ROW
  EXECUTE FUNCTION public.check_theme_limit();

-- Secure RPC for activating free plan from client
CREATE OR REPLACE FUNCTION public.activate_free_plan()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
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

  SELECT id, plan, subscription_status, is_premium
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

  IF v_profile.plan IN ('monthly', 'lifetime')
     AND v_profile.subscription_status IN ('active', 'canceled_pending') THEN
    RETURN jsonb_build_object(
      'success', false,
      'error', 'Você já possui um plano pago ativo.',
      'plan', v_profile.plan,
      'subscription_status', v_profile.subscription_status
    );
  END IF;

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

REVOKE ALL ON FUNCTION public.activate_free_plan() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.activate_free_plan() TO authenticated, service_role;
