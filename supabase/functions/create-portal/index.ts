import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import Stripe from "https://esm.sh/stripe@12.0.0?target=deno";
import {
  buildCorsHeaders,
  getBearerToken,
  getRequiredSiteUrl,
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
    const stripeSecretKey = Deno.env.get('STRIPE_SECRET_KEY');
    const siteUrl = getRequiredSiteUrl();

    if (!supabaseUrl || !supabaseAnonKey || !stripeSecretKey || !siteUrl) {
      console.error('[create-portal] Missing required server environment variables.');
      return jsonResponse({ error: 'Configuração do portal indisponível.' }, 500, cors.headers);
    }

    const supabaseClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: `Bearer ${token}` } },
    });

    const { data: { user }, error: authError } = await supabaseClient.auth.getUser();
    if (authError || !user) {
      return jsonResponse({ error: 'Sessão inválida ou expirada.' }, 401, cors.headers);
    }

    const { data: profile, error: profileError } = await supabaseClient
      .from('profiles')
      .select('stripe_customer_id')
      .eq('id', user.id)
      .maybeSingle();

    if (profileError || !profile?.stripe_customer_id) {
      return jsonResponse({ error: 'Nenhum cadastro de cobrança encontrado para esta conta.' }, 404, cors.headers);
    }

    const stripe = new Stripe(stripeSecretKey, {
      apiVersion: '2022-11-15',
      httpClient: Stripe.createFetchHttpClient(),
    });

    const session = await stripe.billingPortal.sessions.create({
      customer: profile.stripe_customer_id,
      return_url: `${siteUrl}/configuracoes`,
    });

    return jsonResponse({ url: session.url }, 200, cors.headers);
  } catch (error) {
    console.error('[create-portal] Unexpected error:', error instanceof Error ? error.message : 'unknown');
    return jsonResponse({ error: 'Não foi possível abrir o portal de cobrança.' }, 500, cors.headers);
  }
});
