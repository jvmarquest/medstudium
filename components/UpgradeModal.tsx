import React from 'react';
import { View } from '../types';
import { Check } from 'lucide-react';
import { ModalBase } from './ModalBase';

interface UpgradeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigate: (view: View) => void;
  title?: string;
  description?: string;
}

export const UpgradeModal: React.FC<UpgradeModalProps> = ({
  isOpen,
  onClose,
  onNavigate,
  title = 'Desbloqueie este recurso Premium',
  description = 'Atualize para o plano Premium e tenha acesso ilimitado a todas as funcionalidades.',
}) => {
  return (
    <ModalBase
      isOpen={isOpen}
      onClose={onClose}
      hideHeader
      ariaLabel={title}
      maxWidthClass="max-w-md"
    >
      <div className="relative h-32 bg-gradient-to-br from-primary to-accent-dark flex items-center justify-center">
        <div className="size-16 bg-white/20 backdrop-blur-md rounded-full flex items-center justify-center shadow-lg">
          <span className="material-symbols-outlined text-white text-3xl" aria-hidden="true">
            diamond
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar"
          className="absolute top-4 right-4 text-white/80 hover:text-white p-1 rounded-full transition-colors"
        >
          <span className="material-symbols-outlined" aria-hidden="true">
            close
          </span>
        </button>
      </div>

      <div className="p-8">
        <h3 className="text-2xl font-bold text-center text-slate-900 dark:text-white mb-2">
          {title}
        </h3>
        <p className="text-center text-slate-500 dark:text-slate-400 mb-6 text-sm leading-relaxed">
          {description}
        </p>

        <div className="space-y-3 mb-6">
          {[
            'Temas e revisões ilimitadas',
            'Análises avançadas de desempenho',
            'Suporte prioritário e relatórios',
          ].map((item) => (
            <div key={item} className="flex items-center gap-3 text-slate-700 dark:text-slate-300 text-sm">
              <Check className="h-5 w-5 text-emerald-500 shrink-0" aria-hidden="true" />
              <span>{item}</span>
            </div>
          ))}
        </div>

        <div className="space-y-3">
          <button
            type="button"
            onClick={() => {
              onClose();
              onNavigate(View.PREMIUM);
            }}
            className="w-full py-3.5 px-4 bg-primary hover:bg-primary-dark text-white rounded-xl font-display font-bold transition-colors shadow-glow-primary flex items-center justify-center gap-2"
          >
            <span>Ver Planos Premium</span>
            <span className="material-symbols-outlined text-sm" aria-hidden="true">
              arrow_forward
            </span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="w-full py-3 px-4 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-xl font-medium transition-colors text-sm"
          >
            Talvez depois
          </button>
        </div>
      </div>
    </ModalBase>
  );
};
