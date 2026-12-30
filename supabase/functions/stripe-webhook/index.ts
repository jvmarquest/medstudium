import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import Stripe from "https://esm.sh/stripe@12.0.0?target=deno";

const cryptoProvider = Stripe.createSubtleCryptoProvider();

serve(async (req) => {
  if (req.method !== 'POST') {
    return new Response('Method Not Allowed', { status: 405 });
  }

  const stripeSecretKey = Deno.env.get('STRIPE_SECRET_KEY');
  const webhookSecret = Deno.env.get('STRIPE_WEBHOOK_SECRET');
  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

  if (!stripeSecretKey || !webhookSecret || !supabaseUrl || !serviceRoleKey) {
    console.error('[stripe-webhook] Missing required server environment variables.');
    return new Response('Server misconfiguration', { status: 500 });
  }

  const signature = req.headers.get('Stripe-Signature');
  if (!signature) {
    return new Response('Missing signature', { status: 400 });
  }

  const stripe = new Stripe(stripeSecretKey, {
    apiVersion: '2022-11-15',
    httpClient: Stripe.createFetchHttpClient(),
  });

  const body = await req.text();
  let event;

  try {
    event = await stripe.webhooks.constructEventAsync(
      body,
      signature,
      webhookSecret,
      undefined,
      cryptoProvider
    );
  } catch (err) {
    console.error('[stripe-webhook] Signature verification failed:', err instanceof Error ? err.message : 'unknown');
    return new Response('Invalid signature', { status: 400 });
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey);

  // Idempotência: evita reprocessar o mesmo evento entregue duas vezes pelo Stripe
  const { error: idempotencyInsertError } = await supabase
    .from('stripe_webhook_events')
    .insert({
      event_id: event.id,
      event_type: event.type,
    });

  if (idempotencyInsertError) {
    if (idempotencyInsertError.code === '23505') {
      return new Response(JSON.stringify({ received: true, duplicate: true }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    console.error('[stripe-webhook] Failed to persist idempotency record:', idempotencyInsertError.message);
    return new Response('Idempotency store error', { status: 500 });
  }

  const rollbackIdempotency = async () => {
    await supabase.from('stripe_webhook_events').delete().eq('event_id', event.id);
  };

  const getUserId = async (evtObj: any, customerId?: string | null): Promise<string | null> => {
    if (evtObj?.metadata?.user_id) return String(evtObj.metadata.user_id);
    if (evtObj?.client_reference_id) return String(evtObj.client_reference_id);
    if (!customerId) return null;

    const { data: profile, error } = await supabase
      .from('profiles')
      .select('id')
      .eq('stripe_customer_id', customerId)
      .maybeSingle();

    if (error) {
      throw new Error(`Profile lookup error: ${error.message}`);
    }
    return profile?.id || null;
  };

  try {
    switch (event.type) {
      case 'checkout.session.completed': {
        const session = event.data.object as any;

        // Só libera acesso quando o pagamento estiver efetivamente confirmado
        if (session.payment_status && session.payment_status !== 'paid') {
          console.log(`[stripe-webhook] Checkout ${session.id} awaiting payment (${session.payment_status}).`);
          break;
        }

        const userId = await getUserId(session, session.customer as string | null);
        if (!userId) {
          await rollbackIdempotency();
          console.error('[stripe-webhook] Could not resolve user_id for checkout.session.completed.');
          return new Response('User not found', { status: 400 });
        }

        const mode = session.mode;
        if (mode !== 'subscription' && mode !== 'payment') {
          break;
        }

        const plan = mode === 'payment' ? 'lifetime' : 'monthly';

        const { error: updateError } = await supabase
          .from('profiles')
          .update({
            plan,
            is_premium: true,
            subscription_status: 'active',
            stripe_customer_id: session.customer || null,
            stripe_subscription_id: session.subscription || null,
            current_period_end: mode === 'payment' ? null : undefined,
            updated_at: new Date().toISOString(),
          })
          .eq('id', userId);

        if (updateError) {
          throw new Error(`Profile update failed on checkout.session.completed: ${updateError.message}`);
        }
        break;
      }

      case 'customer.subscription.created':
      case 'customer.subscription.updated':
      case 'customer.subscription.deleted': {
        const subscription = event.data.object as any;
        const customerId = subscription.customer as string | null;
        const userId = await getUserId(subscription, customerId);

        if (!userId) {
          await rollbackIdempotency();
          console.error(`[stripe-webhook] Could not resolve user_id for subscription ${subscription.id}.`);
          return new Response('User not found', { status: 400 });
        }

        // Protege usuários lifetime contra downgrade acidental por assinatura antiga
        const { data: existingProfile, error: existingErr } = await supabase
          .from('profiles')
          .select('plan, subscription_status')
          .eq('id', userId)
          .maybeSingle();

        if (existingErr) {
          throw new Error(`Profile read failed: ${existingErr.message}`);
        }

        if (existingProfile?.plan === 'lifetime' && existingProfile?.subscription_status === 'active') {
          console.log(`[stripe-webhook] Ignoring subscription event for lifetime user ${userId}.`);
          break;
        }

        const status = String(subscription.status || '');
        const cancelAtPeriodEnd = Boolean(subscription.cancel_at_period_end);
        const priceId = subscription.items?.data?.[0]?.price?.id || null;
        const periodEndIso = subscription.current_period_end
          ? new Date(subscription.current_period_end * 1000).toISOString()
          : null;

        let nextPlan: 'free' | 'monthly' = 'free';
        let isPremium = false;
        let internalStatus = 'free';

        if (event.type === 'customer.subscription.deleted' || status === 'canceled' || status === 'unpaid') {
          nextPlan = 'free';
          isPremium = false;
          internalStatus = 'canceled';
        } else if (status === 'active' && cancelAtPeriodEnd) {
          nextPlan = 'monthly';
          isPremium = true;
          internalStatus = 'canceled_pending';
        } else if (status === 'active') {
          nextPlan = 'monthly';
          isPremium = true;
          internalStatus = 'active';
        } else if (status === 'trialing') {
          // Trial não deve ser marcado como plano mensal pago nem is_premium=true indevidamente
          nextPlan = 'free';
          isPremium = false;
          internalStatus = 'trial';
        } else if (status === 'past_due') {
          nextPlan = 'monthly';
          isPremium = false;
          internalStatus = 'expired';
        } else {
          nextPlan = 'free';
          isPremium = false;
          internalStatus = 'expired';
        }

        const { error: subUpdateError } = await supabase
          .from('profiles')
          .update({
            plan: nextPlan,
            is_premium: isPremium,
            subscription_status: internalStatus,
            stripe_customer_id: customerId || null,
            stripe_subscription_id: subscription.id || null,
            stripe_price_id: priceId,
            current_period_end: periodEndIso,
            trial_expires_at: status === 'trialing' ? periodEndIso : undefined,
            updated_at: new Date().toISOString(),
          })
          .eq('id', userId);

        if (subUpdateError) {
          throw new Error(`Profile update failed on ${event.type}: ${subUpdateError.message}`);
        }
        break;
      }

      case 'invoice.paid': {
        const invoice = event.data.object as any;
        const customerId = invoice.customer as string | null;
        if (!customerId || !invoice.subscription) break;

        const userId = await getUserId(invoice, customerId);
        if (!userId) break;

        const { data: existingProfile } = await supabase
          .from('profiles')
          .select('plan')
          .eq('id', userId)
          .maybeSingle();

        if (existingProfile?.plan === 'lifetime') break;

        const periodEnd = invoice.lines?.data?.[0]?.period?.end;
        const periodEndIso = periodEnd ? new Date(periodEnd * 1000).toISOString() : undefined;

        const { error: paidErr } = await supabase
          .from('profiles')
          .update({
            plan: 'monthly',
            is_premium: true,
            subscription_status: 'active',
            ...(periodEndIso ? { current_period_end: periodEndIso } : {}),
            updated_at: new Date().toISOString(),
          })
          .eq('id', userId);

        if (paidErr) {
          throw new Error(`Profile update failed on invoice.paid: ${paidErr.message}`);
        }
        break;
      }

      case 'invoice.payment_failed': {
        const invoice = event.data.object as any;
        const customerId = invoice.customer as string | null;
        if (!customerId) break;

        const userId = await getUserId(invoice, customerId);
        if (!userId) break;

        const { data: existingProfile } = await supabase
          .from('profiles')
          .select('plan')
          .eq('id', userId)
          .maybeSingle();

        if (existingProfile?.plan === 'lifetime') break;

        const { error: failErr } = await supabase
          .from('profiles')
          .update({
            is_premium: false,
            subscription_status: 'expired',
            updated_at: new Date().toISOString(),
          })
          .eq('id', userId);

        if (failErr) {
          throw new Error(`Profile update failed on invoice.payment_failed: ${failErr.message}`);
        }
        break;
      }

      default:
        break;
    }

    return new Response(JSON.stringify({ received: true }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (err) {
    await rollbackIdempotency();
    console.error('[stripe-webhook] Processing failed:', err instanceof Error ? err.message : 'unknown');
    // Retorna 500 para o Stripe realizar retry automático
    return new Response('Webhook processing failed', { status: 500 });
  }
});
