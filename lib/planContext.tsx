import React, { createContext, useContext, useMemo } from 'react';
import { useUser } from '../contexts/UserContext';
import { isCanceledPendingActive, isTrialActive, isUserPremium } from './premiumUtils';

interface PlanContextData {
  isFree: boolean;
  isTrial: boolean;
  isPremium: boolean;
  hasAppAccess: boolean;
  plan: 'free' | 'monthly' | 'lifetime';
  loading: boolean;
}

const PlanContext = createContext<PlanContextData>({
  isFree: false,
  isTrial: false,
  isPremium: false,
  hasAppAccess: false,
  plan: 'free',
  loading: true,
});

export const PlanProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { profile, loading: userLoading } = useUser();

  const planState = useMemo<PlanContextData>(() => {
    if (userLoading) {
      return {
        isFree: false,
        isTrial: false,
        isPremium: false,
        hasAppAccess: false,
        plan: 'free',
        loading: true,
      };
    }

    const status = (profile?.subscription_status || 'free').toLowerCase().trim();
    const userPlan = (profile?.plan || 'free').toLowerCase().trim();

    const isTrial = isTrialActive(profile);
    const isCanceledPending = isCanceledPendingActive(profile);
    const isPremium = isUserPremium(profile);
    const isFree = !isPremium && !isTrial;

    let plan: 'free' | 'monthly' | 'lifetime' = 'free';
    if (userPlan === 'lifetime' && isPremium) {
      plan = 'lifetime';
    } else if (userPlan === 'monthly' && (isPremium || isCanceledPending)) {
      plan = 'monthly';
    } else if (isTrial) {
      plan = 'free';
    }

    const hasAppAccess =
      isPremium ||
      isTrial ||
      isCanceledPending ||
      status === 'free' ||
      status === 'canceled' ||
      status === 'expired';

    return {
      isFree,
      isTrial,
      isPremium,
      hasAppAccess,
      plan,
      loading: false,
    };
  }, [profile, userLoading]);

  return <PlanContext.Provider value={planState}>{children}</PlanContext.Provider>;
};

export const usePlan = () => useContext(PlanContext);
