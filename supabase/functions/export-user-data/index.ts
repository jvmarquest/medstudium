import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import {
  buildCorsHeaders,
  getBearerToken,
  handlePreflightAndMethod,
  jsonResponse,
} from "../_shared/cors.ts";

serve(async (req) => {
  const cors = buildCorsHeaders(req);
  const guard = handlePreflightAndMethod(req, cors, 'POST');
  if (guard) return guard;

  try {
    const token = getBearerToken(req);
    if (!token) {
      return jsonResponse({ error: 'Não autorizado.' }, 401, cors.headers);
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY');
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

    if (!supabaseUrl || !supabaseAnonKey || !serviceRoleKey) {
      return jsonResponse({ error: 'Configuração do servidor indisponível.' }, 500, cors.headers);
    }

    const supabaseClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: `Bearer ${token}` } },
    });
    const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey);

    const { data: { user }, error: authError } = await supabaseClient.auth.getUser();
    if (authError || !user) {
      return jsonResponse({ error: 'Sessão inválida ou expirada.' }, 401, cors.headers);
    }

    const [
      profileRes,
      prefsRes,
      subsRes,
      themesRes,
      reviewsRes,
      themeReviewsRes,
      consentsRes,
      examStrategyRes,
      mockExamsRes,
      focusSessionsRes,
    ] = await Promise.all([
      supabaseAdmin.from('profiles').select('id, plan, subscription_status, is_premium, trial_started_at, trial_expires_at, current_period_end, onboarding_completed, updated_at').eq('id', user.id).maybeSingle(),
      supabaseAdmin.from('user_preferences').select('*').eq('user_id', user.id).maybeSingle(),
      supabaseAdmin.from('subscriptions').select('status, plan, expires_at').eq('user_id', user.id),
      supabaseAdmin.from('themes').select('*').eq('user_id', user.id),
      supabaseAdmin.from('reviews').select('*').eq('user_id', user.id),
      supabaseAdmin.from('theme_reviews').select('*').eq('user_id', user.id),
      supabaseAdmin.from('user_consents').select('terms_version, privacy_version, source, accepted, accepted_at').eq('user_id', user.id).order('accepted_at', { ascending: false }),
      supabaseAdmin.from('user_exam_strategy').select('*').eq('user_id', user.id).maybeSingle(),
      supabaseAdmin.from('mock_exams').select('*').eq('user_id', user.id).order('date', { ascending: false }),
      supabaseAdmin.from('focus_sessions').select('*').eq('user_id', user.id).order('completed_at', { ascending: false }),
    ]);

    const payload: Record<string, unknown> = {
      exported_at: new Date().toISOString(),
      source: 'supabase_online',
      legal_basis: 'LGPD (Lei 13.709/2018) - Art. 18, II e V (Acesso e Portabilidade)',
      user: {
        id: user.id,
        email: user.email,
        created_at: user.created_at,
        user_metadata: user.user_metadata || {},
      },
      profile: profileRes.data || null,
      preferences: prefsRes.data || null,
      subscriptions: subsRes.data || [],
      themes: themesRes.data || [],
      reviews: reviewsRes.data || [],
      theme_reviews: themeReviewsRes.data || [],
      user_consents: consentsRes.error ? [] : (consentsRes.data || []),
      exam_strategy: examStrategyRes.error ? null : (examStrategyRes.data || null),
      mock_exams: mockExamsRes.error ? [] : (mockExamsRes.data || []),
      focus_sessions: focusSessionsRes.error ? [] : (focusSessionsRes.data || []),
    };

    return jsonResponse(payload, 200, cors.headers);
  } catch (error) {
    console.error('[export-user-data] Unexpected error:', error instanceof Error ? error.message : 'unknown');
    return jsonResponse({ error: 'Não foi possível exportar os dados.' }, 500, cors.headers);
  }
});
