-- Migration: 20261230_cloud_study_sync_and_realtime.sql
-- Purpose: Cloud sync tables for exam strategy, mock exams, and focus sessions,
--          idempotent Realtime publication for public.profiles, and dev-plan
--          allowance in public.check_theme_limit().

-- 1. public.user_exam_strategy
CREATE TABLE IF NOT EXISTS public.user_exam_strategy (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  selected_exams text[] NOT NULL DEFAULT ARRAY['SCMBH','FELUMA','PSU-MG']::text[],
  current_block integer NOT NULL DEFAULT 1 CHECK (current_block BETWEEN 1 AND 26),
  completed_lesson_ids text[] NOT NULL DEFAULT '{}'::text[],
  lesson_theme_links jsonb NOT NULL DEFAULT '{}'::jsonb,
  target_accuracy smallint NOT NULL DEFAULT 90 CHECK (target_accuracy IN (80, 90)),
  skipped_date date,
  skipped_lesson_ids text[] NOT NULL DEFAULT '{}'::text[],
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_selected_exams_non_empty CHECK (
    cardinality(selected_exams) >= 1
    AND selected_exams <@ ARRAY['SCMBH','FELUMA','PSU-MG']::text[]
  )
);

REVOKE ALL ON TABLE public.user_exam_strategy FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.user_exam_strategy TO authenticated;
GRANT ALL ON TABLE public.user_exam_strategy TO service_role;

ALTER TABLE public.user_exam_strategy ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'user_exam_strategy' AND policyname = 'user_exam_strategy_select_own'
  ) THEN
    CREATE POLICY "user_exam_strategy_select_own"
      ON public.user_exam_strategy
      FOR SELECT
      TO authenticated
      USING ((select auth.uid()) = user_id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'user_exam_strategy' AND policyname = 'user_exam_strategy_insert_own'
  ) THEN
    CREATE POLICY "user_exam_strategy_insert_own"
      ON public.user_exam_strategy
      FOR INSERT
      TO authenticated
      WITH CHECK ((select auth.uid()) = user_id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'user_exam_strategy' AND policyname = 'user_exam_strategy_update_own'
  ) THEN
    CREATE POLICY "user_exam_strategy_update_own"
      ON public.user_exam_strategy
      FOR UPDATE
      TO authenticated
      USING ((select auth.uid()) = user_id)
      WITH CHECK ((select auth.uid()) = user_id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'user_exam_strategy' AND policyname = 'user_exam_strategy_delete_own'
  ) THEN
    CREATE POLICY "user_exam_strategy_delete_own"
      ON public.user_exam_strategy
      FOR DELETE
      TO authenticated
      USING ((select auth.uid()) = user_id);
  END IF;
END $$;

-- 2. public.mock_exams
CREATE TABLE IF NOT EXISTS public.mock_exams (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  id text NOT NULL,
  kind text NOT NULL CHECK (kind IN ('prova_antiga','simulado')),
  institution text NOT NULL,
  exam_id text CHECK (exam_id IS NULL OR exam_id IN ('SCMBH','FELUMA','PSU-MG')),
  year integer CHECK (year IS NULL OR (year BETWEEN 1990 AND 2035)),
  title text NOT NULL,
  date date NOT NULL,
  total_questions integer NOT NULL CHECK (total_questions BETWEEN 1 AND 1000),
  correct_answers integer NOT NULL CHECK (correct_answers >= 0 AND correct_answers <= total_questions),
  accuracy smallint NOT NULL CHECK (accuracy BETWEEN 0 AND 100),
  duration_minutes integer CHECK (duration_minutes IS NULL OR (duration_minutes BETWEEN 1 AND 1440)),
  notes text,
  area_breakdown jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, id)
);

CREATE INDEX IF NOT EXISTS idx_mock_exams_user_date
  ON public.mock_exams (user_id, date DESC, created_at DESC);

REVOKE ALL ON TABLE public.mock_exams FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.mock_exams TO authenticated;
GRANT ALL ON TABLE public.mock_exams TO service_role;

ALTER TABLE public.mock_exams ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'mock_exams' AND policyname = 'mock_exams_select_own'
  ) THEN
    CREATE POLICY "mock_exams_select_own"
      ON public.mock_exams
      FOR SELECT
      TO authenticated
      USING ((select auth.uid()) = user_id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'mock_exams' AND policyname = 'mock_exams_insert_own'
  ) THEN
    CREATE POLICY "mock_exams_insert_own"
      ON public.mock_exams
      FOR INSERT
      TO authenticated
      WITH CHECK ((select auth.uid()) = user_id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'mock_exams' AND policyname = 'mock_exams_update_own'
  ) THEN
    CREATE POLICY "mock_exams_update_own"
      ON public.mock_exams
      FOR UPDATE
      TO authenticated
      USING ((select auth.uid()) = user_id)
      WITH CHECK ((select auth.uid()) = user_id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'mock_exams' AND policyname = 'mock_exams_delete_own'
  ) THEN
    CREATE POLICY "mock_exams_delete_own"
      ON public.mock_exams
      FOR DELETE
      TO authenticated
      USING ((select auth.uid()) = user_id);
  END IF;
END $$;

-- 3. public.focus_sessions
CREATE TABLE IF NOT EXISTS public.focus_sessions (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  id text NOT NULL,
  completed_at timestamptz NOT NULL,
  date date NOT NULL,
  duration_minutes integer NOT NULL CHECK (duration_minutes BETWEEN 1 AND 1440),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, id)
);

CREATE INDEX IF NOT EXISTS idx_focus_sessions_user_completed
  ON public.focus_sessions (user_id, completed_at DESC);

REVOKE ALL ON TABLE public.focus_sessions FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.focus_sessions TO authenticated;
GRANT ALL ON TABLE public.focus_sessions TO service_role;

ALTER TABLE public.focus_sessions ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'focus_sessions' AND policyname = 'focus_sessions_select_own'
  ) THEN
    CREATE POLICY "focus_sessions_select_own"
      ON public.focus_sessions
      FOR SELECT
      TO authenticated
      USING ((select auth.uid()) = user_id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'focus_sessions' AND policyname = 'focus_sessions_insert_own'
  ) THEN
    CREATE POLICY "focus_sessions_insert_own"
      ON public.focus_sessions
      FOR INSERT
      TO authenticated
      WITH CHECK ((select auth.uid()) = user_id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'focus_sessions' AND policyname = 'focus_sessions_update_own'
  ) THEN
    CREATE POLICY "focus_sessions_update_own"
      ON public.focus_sessions
      FOR UPDATE
      TO authenticated
      USING ((select auth.uid()) = user_id)
      WITH CHECK ((select auth.uid()) = user_id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'focus_sessions' AND policyname = 'focus_sessions_delete_own'
  ) THEN
    CREATE POLICY "focus_sessions_delete_own"
      ON public.focus_sessions
      FOR DELETE
      TO authenticated
      USING ((select auth.uid()) = user_id);
  END IF;
END $$;

-- 4. Realtime publication idempotent check for public.profiles
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'profiles'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.profiles;
  END IF;
END $$;

-- 5. Allow unlimited themes for plan = 'dev' in public.check_theme_limit()
CREATE OR REPLACE FUNCTION public.check_theme_limit()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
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

  IF v_plan = 'dev' THEN
    RETURN NEW;
  END IF;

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
$function$;

REVOKE ALL ON FUNCTION public.check_theme_limit() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.check_theme_limit() TO service_role;
