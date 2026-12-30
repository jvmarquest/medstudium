import React from 'react';
import type { FocusPriority, FocusThemeItem } from '../../lib/analytics';

interface FocusThemesCardProps {
  themes: FocusThemeItem[];
  onSelectTheme: (themeId: string) => void;
  onViewPlan: () => void;
}

const PRIORITY_BADGE: Record<FocusPriority, string> = {
  Crítico: 'bg-[#FFF1F2] dark:bg-[#300809] text-primary-dark dark:text-primary-light border border-primary/30',
  Alto: 'bg-[#FFFBEB] dark:bg-[#2D2008] text-[#B45309] dark:text-[#FBBF24] border border-[#D97706]/30',
  Atenção: 'bg-surface-subtle dark:bg-surface-highlight text-ink-secondary dark:text-text-secondary border border-border-light dark:border-border-dark',
};

export const FocusThemesCard: React.FC<FocusThemesCardProps> = ({
  themes,
  onSelectTheme,
  onViewPlan,
}) => {
  return (
    <section className="bg-surface-light dark:bg-card-dark border border-border-light dark:border-border-dark rounded-2xl p-5 sm:p-6 shadow-sm dark:shadow-card-dark">
      <div className="flex flex-wrap items-start justify-between gap-2 mb-4">
        <div>
          <h3 className="font-display text-base font-bold text-ink dark:text-[#F5F5F7] flex items-center gap-2">
            <span className="material-symbols-outlined text-primary-dark dark:text-primary-light text-xl" aria-hidden="true">
              target
            </span>
            Temas de Foco
          </h3>
          <p className="text-xs text-ink-secondary dark:text-text-muted-dark">
            Priorizados por atraso, dificuldade, acurácia abaixo da média e volume
          </p>
        </div>
        {themes.length > 0 && (
          <button
            type="button"
            onClick={onViewPlan}
            className="text-xs font-bold text-primary-dark dark:text-primary-light hover:underline"
          >
            Ver plano completo
          </button>
        )}
      </div>

      {themes.length === 0 ? (
        <div className="text-center py-8 px-4 rounded-xl bg-surface-subtle/60 dark:bg-surface-dark border border-dashed border-border-light dark:border-border-dark">
          <span className="material-symbols-outlined text-4xl text-[#059669] dark:text-[#34D399] mb-2" aria-hidden="true">
            verified
          </span>
          <p className="font-bold text-ink dark:text-[#F5F5F7] text-sm">
            Nenhum tema crítico no momento!
          </p>
          <p className="text-xs text-ink-secondary dark:text-text-muted-dark mt-1 mb-4">
            Suas revisões e taxas de acerto estão sob controle.
          </p>
          <button
            type="button"
            onClick={onViewPlan}
            className="px-4 py-2 rounded-xl bg-surface-light dark:bg-surface-highlight border border-border-light dark:border-border-dark-strong text-xs font-bold text-ink dark:text-[#F5F5F7] hover:border-primary/50 transition-colors"
          >
            Ver Plano de Estudo
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          {themes.map((theme) => {
            const accColor =
              theme.accuracy === null
                ? 'text-ink-secondary dark:text-text-muted-dark'
                : theme.accuracy >= 80
                  ? 'text-[#047857] dark:text-[#34D399]'
                  : theme.accuracy >= 60
                    ? 'text-[#B45309] dark:text-[#FBBF24]'
                    : 'text-primary-dark dark:text-primary-light';

            return (
              <button
                key={theme.id}
                type="button"
                onClick={() => onSelectTheme(theme.id)}
                className="w-full text-left bg-surface-subtle/50 dark:bg-surface-dark rounded-xl p-4 border border-border-light dark:border-border-dark hover:border-primary/50 dark:hover:border-primary-light/50 transition-colors flex items-center justify-between gap-3 group"
              >
                <div className="flex-1 min-w-0 space-y-2">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${PRIORITY_BADGE[theme.priority]}`}>
                        {theme.priority}
                      </span>
                      <span className="text-[11px] text-ink-secondary dark:text-text-muted-dark truncate">
                        {theme.specialty} • {theme.area}
                      </span>
                    </div>
                    <h4 className="font-display text-sm font-bold text-ink dark:text-[#F5F5F7] truncate group-hover:text-primary-dark dark:group-hover:text-primary-light transition-colors">
                      {theme.name}
                    </h4>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {theme.reasons.slice(0, 3).map((reason) => (
                      <span
                        key={reason}
                        className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-surface-light dark:bg-card-dark border border-border-light dark:border-border-dark text-ink-secondary dark:text-text-secondary"
                      >
                        {reason}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <div className="text-right tabular-nums">
                    <span className={`font-display text-xl font-extrabold block leading-none ${accColor}`}>
                      {theme.accuracy !== null ? `${theme.accuracy}%` : '—'}
                    </span>
                    <span className="text-[11px] text-ink-secondary dark:text-text-muted-dark">
                      {theme.totalQuestions > 0 ? `${theme.totalQuestions} q` : 'livre'}
                    </span>
                  </div>
                  <span
                    className="material-symbols-outlined text-ink-secondary dark:text-text-muted-dark group-hover:text-primary-dark dark:group-hover:text-primary-light transition-colors"
                    aria-hidden="true"
                  >
                    chevron_right
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
};
