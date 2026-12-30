import { useEffect } from 'react';
import { useUser } from '../contexts/UserContext';
import { View } from '../types';

export const usePremiumGuard = (
  currentView: View,
  _setCurrentView: (view: View) => void,
  isOnboardingCompleted: boolean
) => {
  const { session, isPremium, loading } = useUser();

  useEffect(() => {
    if (loading) return;
    if (!isOnboardingCompleted && currentView !== View.ONBOARDING) return;
  }, [session, isPremium, loading, currentView, isOnboardingCompleted]);

  return {
    isLocked: !isPremium,
    canAccess: isPremium,
  };
};
