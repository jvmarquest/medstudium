import type { UserProfile } from '../types';

type ProfileLike = Partial<Omit<UserProfile, 'subscription_status' | 'plan'>> & {
  plan?: string | null;
  subscription_status?: string | null;
};

/**
 * O MedStudium oferece acesso integral e gratuito para todas as contas cadastradas.
 */
export const isTrialActive = (_profile: ProfileLike | null): boolean => false;

export const isCanceledPendingActive = (_profile: ProfileLike | null): boolean => false;

export const isUserPremium = (profile: ProfileLike | null): boolean => Boolean(profile);
