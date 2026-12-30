import type { UserProfile } from '../types';

type ProfileLike = Partial<Omit<UserProfile, 'subscription_status' | 'plan'>> & {
  plan?: string | null;
  subscription_status?: string | null;
};

function isFutureDate(value?: string | null): boolean {
  if (!value) return false;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return false;
  return parsed.getTime() > Date.now();
}

export const isTrialActive = (profile: ProfileLike | null): boolean => {
  if (!profile) return false;
  if (profile.subscription_status !== 'trial') return false;
  // Se não houver data de expiração definida, falha fechado (trial precisa de validade)
  return isFutureDate(profile.trial_expires_at);
};

export const isCanceledPendingActive = (profile: ProfileLike | null): boolean => {
  if (!profile) return false;
  if (profile.subscription_status !== 'canceled_pending') return false;
  if (!profile.current_period_end) return false;
  return isFutureDate(profile.current_period_end);
};

/**
 * Verificação centralizada de acesso Premium (excluindo trial expirado e cancelamento vencido).
 * Usuário é considerado com acesso pago ativo quando:
 * - plano lifetime ativo (sem cancelamento/expiração)
 * - subscription_status === 'active'
 * - subscription_status === 'canceled_pending' com current_period_end no futuro
 * - is_premium === true desde que não esteja cancelado/expirado
 *
 * Observação: trial ativo é verificado separadamente via `isTrialActive()` (ou incluído
 * apenas quando explicitamente desejado).
 */
export const isUserPremium = (profile: ProfileLike | null): boolean => {
  if (!profile) return false;

  const status = (profile.subscription_status || '').toLowerCase().trim();
  const plan = (profile.plan || '').toLowerCase().trim();

  // Lifetime nunca expira por ciclo mensal
  if (plan === 'lifetime' && status !== 'canceled' && status !== 'expired') {
    return true;
  }

  // Cancelamento agendado só mantém acesso até current_period_end
  if (status === 'canceled_pending') {
    return isCanceledPendingActive(profile);
  }

  // Estados explicitamente encerrados ou trial (tratado em isTrialActive)
  if (status === 'canceled' || status === 'expired' || status === 'trial') {
    return false;
  }

  if (status === 'active') {
    if (profile.current_period_end) {
      return isFutureDate(profile.current_period_end);
    }
    return true;
  }

  if (profile.is_premium === true) {
    if (profile.current_period_end) {
      return isFutureDate(profile.current_period_end);
    }
    return true;
  }

  if (plan === 'monthly') {
    if (profile.current_period_end) {
      return isFutureDate(profile.current_period_end);
    }
    return status !== 'free' && status !== '';
  }

  return false;
};
