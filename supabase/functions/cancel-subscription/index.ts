import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import Stripe from "https://esm.sh/stripe@12.0.0?target=deno";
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
      return jsonResponse({ success: false, error: 'Não autorizado.' }, 401, cors.headers);
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY');
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    const stripeSecretKey = Deno.env.get('STRIPE_SECRET_KEY');

    if (!supabaseUrl || !supabaseAnonKey || !serviceRoleKey || !stripeSecretKey) {
      console.error('[cancel-subscription] Missing required environment variables.');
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

    const { data: profile, error: profileError } = await supabaseAdmin
      .from('profiles')
      .select('stripe_subscription_id, plan, subscription_status, current_period_end')
      .eq('id', user.id)
      .maybeSingle();

    if (profileError || !profile) {
      return jsonResponse(
        { success: false, error: 'Perfil não encontrado.' },
        404,
        cors.headers
      );
    }

    if (profile.plan !== 'monthly') {
      return jsonResponse(
        { success: false, error: 'Apenas assinaturas mensais podem ser canceladas por aqui.' },
        400,
        cors.headers
      );
    }

    if (!profile.stripe_subscription_id) {
      return jsonResponse(
        { success: false, error: 'Assinatura não encontrada. Contate o suporte.' },
        404,
        cors.headers
      );
    }

    // Simulação permitida SOMENTE se habilitada explicitamente em ambiente de dev/teste
    const allowSimulation = Deno.env.get('ALLOW_SUBSCRIPTION_SIMULATION') === 'true';
    if (profile.stripe_subscription_id.startsWith('sim_')) {
      if (!allowSimulation) {
        return jsonResponse(
          { success: false, error: 'Identificador de assinatura inválido.' },
          400,
          cors.headers
        );
      }

      const mockDate = profile.current_period_end
        ? new Date(profile.current_period_end)
        : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

      const { error: simError } = await supabaseAdmin
        .from('profiles')
        .update({
          subscription_status: 'canceled_pending',
          current_period_end: mockDate.toISOString(),
          updated_at: new Date().toISOString(),
        })
        .eq('id', user.id);

      if (simError) {
        console.error('[cancel-subscription] Simulation update error:', simError.message);
        return jsonResponse(
          { success: false, error: 'Erro ao atualizar status da assinatura.' },
          500,
          cors.headers
        );
      }

      return jsonResponse(
        {
          success: true,
          subscription_status: 'canceled_pending',
          current_period_end: Math.floor(mockDate.getTime() / 1000),
          protocol: `CANC-SIM-${Date.now()}`,
        },
        200,
        cors.headers
      );
    }

    const stripe = new Stripe(stripeSecretKey, {
      apiVersion: '2022-11-15',
      httpClient: Stripe.createFetchHttpClient(),
    });

    let subscription;
    try {
      subscription = await stripe.subscriptions.update(profile.stripe_subscription_id, {
        cancel_at_period_end: true,
      });
    } catch (stripeError: any) {
      console.error('[cancel-subscription] Stripe error:', stripeError?.code || 'unknown');

      if (stripeError?.code === 'resource_missing') {
        const { error: dbErr } = await supabaseAdmin
          .from('profiles')
          .update({
            subscription_status: 'canceled',
            plan: 'free',
            is_premium: false,
            updated_at: new Date().toISOString(),
          })
          .eq('id', user.id);

        if (dbErr) {
          return jsonResponse(
            { success: false, error: 'Erro ao sincronizar cancelamento.' },
            500,
            cors.headers
          );
        }

        return jsonResponse(
          {
            success: true,
            message: 'Assinatura não estava mais ativa no Stripe. Status atualizado.',
            subscription_status: 'canceled',
            protocol: `CANC-${Date.now()}`,
          },
          200,
          cors.headers
        );
      }

      return jsonResponse(
        { success: false, error: 'Não foi possível cancelar a assinatura no provedor de pagamento.' },
        502,
        cors.headers
      );
    }

    const periodEndIso = subscription.current_period_end
      ? new Date(subscription.current_period_end * 1000).toISOString()
      : null;

    const { error: optimisticError } = await supabaseAdmin
      .from('profiles')
      .update({
        subscription_status: 'canceled_pending',
        current_period_end: periodEndIso,
        updated_at: new Date().toISOString(),
      })
      .eq('id', user.id);

    if (optimisticError) {
      console.error('[cancel-subscription] DB update error:', optimisticError.message);
      return jsonResponse(
        {
          success: false,
          error: 'Cancelamento agendado no pagamento, mas houve atraso ao atualizar seu perfil.',
        },
        500,
        cors.headers
      );
    }

    return jsonResponse(
      {
        success: true,
        subscription_status: 'canceled_pending',
        current_period_end: subscription.current_period_end,
        protocol: `CANC-${String(subscription.id).slice(-8).toUpperCase()}-${Date.now()}`,
      },
      200,
      cors.headers
    );
  } catch (error) {
    console.error('[cancel-subscription] Unexpected error:', error instanceof Error ? error.message : 'unknown');
    return jsonResponse(
      { success: false, error: 'Erro interno ao processar cancelamento.' },
      500,
      cors.headers
    );
  }
});
