import { View } from '../types';

export const usePremiumGuard = (
  _currentView: View,
  _setCurrentView: (view: View) => void,
  _isOnboardingCompleted: boolean
) => {
  return {
    isLocked: false,
    canAccess: true,
  };
};
