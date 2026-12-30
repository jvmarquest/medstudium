export enum Feature {
  UNLIMITED_TOPICS = 'unlimited_topics',
  ADVANCED_ANALYTICS = 'advanced_analytics',
  REPORTS = 'reports',
  EXPORT_DATA = 'export_data',
  PRIORITY_SUPPORT = 'priority_support',
}

/**
 * Todos os usuários têm acesso integral e gratuito a todos os recursos do MedStudium.
 */
export const useAccess = () => {
  const canAccess = (_feature: Feature | string): boolean => true;

  return { canAccess, hasAccess: true };
};
