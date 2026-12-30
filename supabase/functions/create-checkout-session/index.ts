import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import Stripe from "https://esm.sh/stripe@12.0.0?target=deno";
import {
  buildCorsHeaders,
  getBearerToken,
  getRequiredSiteUrl,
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
      return jsonResponse({ error: 'Não autorizado.' }, 401, cors.headers);
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY');
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    const stripeSecretKey = Deno.env.get('STRIPE_SECRET_KEY');
    const siteUrl = getRequiredSiteUrl();

    if (!supabaseUrl || !supabaseAnonKey || !serviceRoleKey || !stripeSecretKey || !siteUrl) {
      console.error('[create-checkout-session] Missing required server environment variables.');
      return jsonResponse({ error: 'Configuração de pagamentos indisponível.' }, 500, cors.headers);
    }

    const supabaseClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: `Bearer ${token}` } },
    });
    const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey);

    const { data: { user }, error: authError } = await supabaseClient.auth.getUser();
    if (authError || !user) {
      return jsonResponse({ error: 'Sessão inválida ou expirada.' }, 401, cors.headers);
    }

    const body = await parseJsonBody(req);
    const plan = body?.plan;
    if (plan !== 'monthly' && plan !== 'lifetime') {
      return jsonResponse({ error: "Plano inválido. Use 'monthly' ou 'lifetime'." }, 400, cors.headers);
    }

    // Compatibilidade com nomes já usados no ambiente/Supabase
    const priceId =
      plan === 'monthly'
        ? Deno.env.get('STRIPE_PRICE_MONTHLY') || Deno.env.get('STRIPE_PRICE_MONTHLY_ID')
        : Deno.env.get('STRIPE_PRICE_LIFETIME') || Deno.env.get('STRIPE_PRICE_LIFETIME_ID');

    if (!priceId) {
      console.error(`[create-checkout-session] Missing price ID for plan=${plan}`);
      return jsonResponse({ error: 'Preço do plano não configurado no servidor.' }, 500, cors.headers);
    }

    const stripe = new Stripe(stripeSecretKey, {
      apiVersion: '2022-11-15',
      httpClient: Stripe.createFetchHttpClient(),
    });

    const { data: profile, error: profileError } = await supabaseAdmin
      .from('profiles')
      .select('stripe_customer_id, plan, subscription_status')
      .eq('id', user.id)
      .maybeSingle();

    if (profileError) {
      console.error('[create-checkout-session] Profile lookup failed:', profileError.message);
      return jsonResponse({ error: 'Não foi possível validar o perfil do usuário.' }, 500, cors.headers);
    }

    if (profile?.plan === 'lifetime' && profile?.subscription_status === 'active') {
      return jsonResponse({ error: 'Sua conta já possui acesso vitalício ativo.' }, 409, cors.headers);
    }

    let customerId = profile?.stripe_customer_id || null;

    if (!customerId) {
      // Idempotência para evitar criação de clientes duplicados em cliques simultâneos
      const customer = await stripe.customers.create(
        {
          email: user.email,
          metadata: {
            user_id: user.id,
            supabase_uid: user.id,
          },
        },
        { idempotencyKey: `medstudium-customer-${user.id}` }
      );
      customerId = customer.id;

      const { error: updateError } = await supabaseAdmin
        .from('profiles')
        .update({
          stripe_customer_id: customerId,
          updated_at: new Date().toISOString(),
        })
        .eq('id', user.id);

      if (updateError) {
        console.error('[create-checkout-session] Failed to persist stripe_customer_id:', updateError.message);
        return jsonResponse({ error: 'Não foi possível preparar sua cobrança.' }, 500, cors.headers);
      }
    }

    const mode = plan === 'monthly' ? 'subscription' : 'payment';

    const sessionConfig: Record<string, unknown> = {
      customer: customerId,
      client_reference_id: user.id,
      line_items: [{ price: priceId, quantity: 1 }],
      mode,
      success_url: `${siteUrl}/billing/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${siteUrl}/billing/cancel`,
      metadata: {
        user_id: user.id,
        plan,
      },
    };

    if (mode === 'subscription') {
      sessionConfig.subscription_data = {
        metadata: { user_id: user.id, plan },
      };
    } else {
      sessionConfig.payment_intent_data = {
        metadata: { user_id: user.id, plan },
      };
    }

    const session = await stripe.checkout.sessions.create(sessionConfig as any);

    return jsonResponse({ url: session.url }, 200, cors.headers);
  } catch (error) {
    console.error('[create-checkout-session] Unexpected error:', error instanceof Error ? error.message : 'unknown');
    return jsonResponse({ error: 'Erro ao iniciar sessão de pagamento.' }, 500, cors.headers);
  }
});
