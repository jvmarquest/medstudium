import React from 'react';
import { ModalBase } from './ModalBase';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  planType?: 'monthly' | 'lifetime' | 'free';
}

export const LifetimeSuccessModal: React.FC<Props> = ({ isOpen, onClose, planType = 'lifetime' }) => {
  const isLifetime = planType === 'lifetime';

  return (
    <ModalBase
      isOpen={isOpen}
      onClose={onClose}
      hideHeader
      ariaLabel={isLifetime ? 'Plano vitalício ativado' : 'Assinatura confirmada'}
      maxWidthClass="max-w-sm"
    >
      <div className="bg-gradient-to-br from-primary to-accent-dark p-8 flex flex-col items-center justify-center text-center relative overflow-hidden">
        <div className="w-16 h-16 bg-white/20 backdrop-blur-md rounded-full flex items-center justify-center mb-4 shadow-inner ring-4 ring-white/15">
          <span className="material-symbols-outlined text-3xl text-white" aria-hidden="true">
            {isLifetime ? 'diamond' : 'verified'}
          </span>
        </div>
        <h2 className="font-display text-2xl font-bold text-white">Parabéns!</h2>
        <p className="text-white/90 text-sm font-medium mt-1">
          {isLifetime ? 'Você agora é Membro Vitalício' : 'Assinatura Confirmada'}
        </p>
      </div>

      <div className="p-6 flex flex-col items-center text-center">
        <p className="text-ink-secondary dark:text-text-secondary text-sm leading-relaxed mb-6">
          Seu pagamento foi confirmado com sucesso. Agora você tem acesso{' '}
          <strong className="text-primary-dark dark:text-primary-light">ilimitado</strong>
          {isLifetime ? ' enquanto a plataforma estiver em operação' : ''} a todos os recursos do MedStudium. Bons estudos!
        </p>

        <button
          type="button"
          onClick={onClose}
          className="w-full py-3.5 rounded-xl font-display font-bold text-white bg-primary hover:bg-primary-dark transition-colors shadow-glow-primary"
        >
          Começar a Estudar
        </button>
      </div>
    </ModalBase>
  );
};
