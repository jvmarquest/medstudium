import React from 'react';
import { usePlan } from '../lib/planContext';
import { useUser } from '../contexts/UserContext';
import { View } from '../types';

interface FreePlanBannerProps {
  onNavigate: (view: View) => void;
}

export const FreePlanBanner: React.FC<FreePlanBannerProps> = ({ onNavigate }) => {
  const { isFree, loading } = usePlan();
  const { session, loading: userLoading } = useUser();

  if (loading || userLoading || !session || !isFree) return null;

  return (
    <div
      role="region"
      aria-label="Aviso do plano gratuito"
      className="flex-none sticky top-0 left-0 right-0 z-[900] bg-[#1C1D21] dark:bg-card-dark text-[#F5F5F7] px-4 py-2 flex items-center justify-between gap-3 text-xs sm:text-sm border-b border-border-dark"
    >
      <div className="flex items-center gap-2 min-w-0">
        <span className="material-symbols-outlined text-[18px] text-accent shrink-0" aria-hidden="true">
          info
        </span>
        <span className="font-medium truncate">
          Plano Gratuito — até 10 temas ativos
        </span>
      </div>
      <button
        type="button"
        onClick={() => onNavigate(View.PREMIUM)}
        className="shrink-0 bg-primary hover:bg-primary-dark text-white px-3.5 py-1.5 rounded-lg font-display font-bold text-xs transition-colors flex items-center gap-1"
      >
        <span>Ver Premium</span>
        <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
          arrow_forward
        </span>
      </button>
    </div>
  );
};
