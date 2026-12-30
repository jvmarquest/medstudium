import { usePlan } from './planContext';

export enum Feature {
  UNLIMITED_TOPICS = 'unlimited_topics',
  ADVANCED_ANALYTICS = 'advanced_analytics',
  REPORTS = 'reports',
  EXPORT_DATA = 'export_data',
  PRIORITY_SUPPORT = 'priority_support',
}

export const useAccess = () => {
  const { isPremium, isTrial, hasAppAccess } = usePlan();

  const canAccess = (feature: Feature | string): boolean => {
    // LGPD (Lei 13.709/2018, Art. 18, II e V): exportação/portabilidade dos próprios dados
    // é um direito gratuito e garantido a TODOS os planos.
    if (feature === Feature.EXPORT_DATA) {
      return true;
    }

    if (!hasAppAccess) return false;

    // Assinantes pagos ativos têm acesso completo
    if (isPremium && !isTrial) return true;

    // Trial ativo: libera recursos básicos, mantém bloqueado analytics avançado
    if (isTrial) {
      if (feature === Feature.ADVANCED_ANALYTICS) return false;
      return true;
    }

    // Plano gratuito (freemium)
    switch (feature) {
      case Feature.UNLIMITED_TOPICS:
      case Feature.ADVANCED_ANALYTICS:
      case Feature.REPORTS:
      case Feature.PRIORITY_SUPPORT:
        return false;
      default:
        return true;
    }
  };

  return { canAccess, hasAccess: hasAppAccess };
};
