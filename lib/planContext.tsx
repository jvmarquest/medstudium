import React, { createContext, useContext, useMemo } from 'react';
import { useUser } from '../contexts/UserContext';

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
  isPremium: true,
  hasAppAccess: true,
  plan: 'lifetime',
  loading: true,
});

export const PlanProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { loading: userLoading } = useUser();

  const planState = useMemo<PlanContextData>(
    () => ({
      isFree: false,
      isTrial: false,
      isPremium: true,
      hasAppAccess: true,
      plan: 'lifetime',
      loading: userLoading,
    }),
    [userLoading]
  );

  return <PlanContext.Provider value={planState}>{children}</PlanContext.Provider>;
};

export const usePlan = () => useContext(PlanContext);
