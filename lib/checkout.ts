import { isLocalMode, supabase } from '../supabase';

const ALLOWED_STRIPE_HOSTS = new Set([
  'checkout.stripe.com',
  'billing.stripe.com',
]);

function assertSafeStripeUrl(rawUrl: unknown): string {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) {
    throw new Error('Link de pagamento inválido retornado pelo servidor.');
  }

  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error('Link de pagamento malformado.');
  }

  if (parsed.protocol !== 'https:' || !ALLOWED_STRIPE_HOSTS.has(parsed.hostname)) {
    throw new Error('Redirecionamento bloqueado por segurança (domínio não permitido).');
  }

  return parsed.toString();
}

function extractInvokeError(error: unknown, fallback: string): string {
  if (!error) return fallback;
  if (typeof error === 'string') return error;
  if (error instanceof Error && error.message) return error.message;
  if (typeof error === 'object' && 'message' in error && typeof (error as any).message === 'string') {
    return (error as any).message;
  }
  return fallback;
}

export async function startCheckout(plan: 'monthly' | 'lifetime'): Promise<void> {
  if (isLocalMode) {
    throw new Error('Pagamentos exigem conexão online com o servidor (desativado no Modo Local).');
  }

  if (plan !== 'monthly' && plan !== 'lifetime') {
    throw new Error('Plano inválido selecionado.');
  }

  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (!session) {
    throw new Error('Você precisa estar logado para assinar.');
  }

  const { data, error } = await supabase.functions.invoke('create-checkout-session', {
    body: { plan },
  });

  if (error) {
    throw new Error(extractInvokeError(error, 'Erro ao se comunicar com o servidor de pagamentos.'));
  }

  if (!data) {
    throw new Error('Resposta vazia do servidor de pagamentos.');
  }

  if (data.error) {
    throw new Error(String(data.error));
  }

  const safeUrl = assertSafeStripeUrl(data.url);
  window.location.href = safeUrl;
}

/** Alias retrocompatível para `startCheckout`. */
export const createCheckoutSession = startCheckout;

export async function openCustomerPortal(): Promise<void> {
  if (isLocalMode) {
    throw new Error('O portal de cobrança exige conexão online (desativado no Modo Local).');
  }

  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (!session) {
    throw new Error('Você precisa estar logado para gerenciar sua assinatura.');
  }

  const { data, error } = await supabase.functions.invoke('create-portal', {
    body: {},
  });

  if (error) {
    throw new Error(extractInvokeError(error, 'Não foi possível abrir o portal de cobrança.'));
  }

  if (!data) {
    throw new Error('Resposta vazia do servidor.');
  }

  if (data.error) {
    throw new Error(String(data.error));
  }

  const safeUrl = assertSafeStripeUrl(data.url);
  window.location.href = safeUrl;
}

export async function activateFreePlan(): Promise<{ success: boolean; error?: string }> {
  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (!session?.user) {
    return { success: false, error: 'Você precisa estar logado para ativar o plano.' };
  }

  const { data, error } = await supabase.rpc('activate_free_plan');

  if (error) {
    return {
      success: false,
      error: extractInvokeError(error, 'Não foi possível ativar o plano gratuito.'),
    };
  }

  if (data && typeof data === 'object' && 'success' in data && !data.success) {
    return {
      success: false,
      error: typeof data.error === 'string' ? data.error : 'Não foi possível ativar o plano gratuito.',
    };
  }

  return { success: true };
}
