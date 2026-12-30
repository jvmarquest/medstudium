import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import Stripe from "https://esm.sh/stripe@12.0.0?target=deno";
import {
  buildCorsHeaders,
  getBearerToken,
  handlePreflightAndMethod,
  jsonResponse,
  parseJsonBody,
} from "../_shared/cors.ts";

serve(async (req) => {
  const cors = buildCorsHeaders(req);
  const guard = handlePreflightAndMethod(req, cors, 'POST');
  if (guard) return guard;

  try {
    const token = getBearerToken(req);
    if (!token) {
      return jsonResponse({ success: false, error: 'Não autorizado.' }, 401, cors.headers);
    }

    const body = await parseJsonBody(req);
    if (body?.confirm !== true) {
      return jsonResponse(
        { success: false, error: 'Confirmação explícita obrigatória para excluir a conta.' },
        400,
        cors.headers
      );
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY');
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    const stripeSecretKey = Deno.env.get('STRIPE_SECRET_KEY');

    if (!supabaseUrl || !supabaseAnonKey || !serviceRoleKey) {
      return jsonResponse(
        { success: false, error: 'Configuração do servidor indisponível.' },
        500,
        cors.headers
      );
    }

    const supabaseClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: `Bearer ${token}` } },
    });
    const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey);

    const { data: { user }, error: authError } = await supabaseClient.auth.getUser();
    if (authError || !user) {
      return jsonResponse(
        { success: false, error: 'Sessão inválida ou expirada.' },
        401,
        cors.headers
      );
    }

    // Se houver assinatura recorrente ativa real no Stripe, tenta cancelá-la antes da exclusão
    const { data: profile } = await supabaseAdmin
      .from('profiles')
      .select('stripe_subscription_id')
      .eq('id', user.id)
      .maybeSingle();

    if (
      stripeSecretKey &&
      profile?.stripe_subscription_id &&
      !profile.stripe_subscription_id.startsWith('sim_')
    ) {
      try {
        const stripe = new Stripe(stripeSecretKey, {
          apiVersion: '2022-11-15',
          httpClient: Stripe.createFetchHttpClient(),
        });
        await stripe.subscriptions.cancel(profile.stripe_subscription_id);
      } catch (stripeErr) {
        console.warn(
          '[delete-account] Stripe cancel warning:',
          stripeErr instanceof Error ? stripeErr.message : 'unknown'
        );
      }
    }

    // Limpeza explícita de dados pessoais/de estudo do titular (LGPD Art. 18, VI)
    const userScopedTables = [
      'focus_sessions',
      'mock_exams',
      'user_exam_strategy',
      'theme_reviews',
      'reviews',
      'themes',
      'user_consents',
      'user_preferences',
      'subscriptions',
    ];

    for (const table of userScopedTables) {
      const { error } = await supabaseAdmin.from(table).delete().eq('user_id', user.id);
      if (error && error.code !== '42P01') {
        console.warn(`[delete-account] Delete warning on ${table}:`, error.message);
      }
    }

    const { error: profileDelError } = await supabaseAdmin
      .from('profiles')
      .delete()
      .eq('id', user.id);

    if (profileDelError && profileDelError.code !== '42P01') {
      console.warn('[delete-account] Profile delete warning:', profileDelError.message);
    }

    // Exclusão definitiva do usuário no Supabase Auth
    const { error: deleteUserError } = await supabaseAdmin.auth.admin.deleteUser(user.id);
    if (deleteUserError) {
      console.error('[delete-account] auth.admin.deleteUser failed:', deleteUserError.message);
      return jsonResponse(
        { success: false, error: 'Não foi possível finalizar a exclusão da conta.' },
        500,
        cors.headers
      );
    }

    return jsonResponse(
      {
        success: true,
        message:
          'Conta e dados pessoais excluídos. Registros obrigatórios por lei (fiscal e registros de acesso Marco Civil Art. 15) permanecem retidos de forma segura apenas pelo prazo legal.',
      },
      200,
      cors.headers
    );
  } catch (error) {
    console.error('[delete-account] Unexpected error:', error instanceof Error ? error.message : 'unknown');
    return jsonResponse(
      { success: false, error: 'Erro interno ao excluir a conta.' },
      500,
      cors.headers
    );
  }
});
