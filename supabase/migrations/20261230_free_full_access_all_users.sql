-- Migration: Free Full Access For All Users
-- Project: MedStudium (dbasrieullmopgvklfdj)
-- Created at: 2026-12-30
-- Purpose: Remove the 10-theme free limit and grant full unlimited access to every current and future user.

-- 1. Remove the 10-theme limit trigger and make check_theme_limit() a safe no-op
DROP TRIGGER IF EXISTS trg_check_theme_limit ON public.themes;

CREATE OR REPLACE FUNCTION public.check_theme_limit()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.check_theme_limit() FROM PUBLIC, anon, authenticated;

-- 2. Update defaults on public.profiles so every new profile starts with full unlimited access
ALTER TABLE public.profiles
  ALTER COLUMN plan SET DEFAULT 'lifetime',
  ALTER COLUMN subscription_status SET DEFAULT 'active',
  ALTER COLUMN is_premium SET DEFAULT true;

-- 3. Upgrade all existing profiles to full unlimited access
UPDATE public.profiles
SET plan = 'lifetime',
    subscription_status = 'active',
    is_premium = true,
    current_period_end = NULL,
    updated_at = now();

-- 4. Update handle_new_user() trigger so every new auth.users signup gets full unlimited access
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
    'lifetime',
    'active',
    true,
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

-- 5. Update INSERT policy and billing guard trigger to allow default full-access profile creation
--    while keeping Stripe columns null and protected on UPDATE.
ALTER POLICY "Users can insert own profile"
  ON public.profiles
  WITH CHECK (
    (select auth.uid()) = id
    AND plan IN ('free', 'lifetime')
    AND subscription_status IN ('free', 'active')
    AND is_premium IN (false, true)
    AND stripe_customer_id IS NULL
    AND stripe_subscription_id IS NULL
    AND stripe_price_id IS NULL
    AND current_period_end IS NULL
    AND trial_started_at IS NULL
    AND trial_expires_at IS NULL
  );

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
    IF COALESCE(NEW.plan, 'lifetime') NOT IN ('free', 'lifetime')
       OR COALESCE(NEW.subscription_status, 'active') NOT IN ('free', 'active')
       OR NEW.stripe_customer_id IS NOT NULL
       OR NEW.stripe_subscription_id IS NOT NULL
       OR NEW.stripe_price_id IS NOT NULL
       OR NEW.current_period_end IS NOT NULL
       OR NEW.trial_started_at IS NOT NULL
       OR NEW.trial_expires_at IS NOT NULL THEN
      RAISE EXCEPTION 'Operação não permitida: campos de cobrança são controlados pelo servidor.';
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
