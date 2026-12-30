import React, { useMemo, useState } from 'react';
import type { AreaBreakdownItem } from '../../lib/analytics';

interface AreaBreakdownCardProps {
  items: AreaBreakdownItem[];
  targetAccuracy?: 80 | 90;
}

type SortKey = 'accuracy' | 'effort' | 'alpha';

export const AreaBreakdownCard: React.FC<AreaBreakdownCardProps> = ({
  items,
  targetAccuracy = 90,
}) => {
  const [sortBy, setSortBy] = useState<SortKey>('accuracy');

  const sortedItems = useMemo(() => {
    const copy = [...items];
    copy.sort((a, b) => {
      if (sortBy === 'alpha') {
        return a.area.localeCompare(b.area, 'pt-BR');
      }
      if (sortBy === 'effort') {
        if (b.effortPercentage !== a.effortPercentage) return b.effortPercentage - a.effortPercentage;
        if (b.totalQuestions !== a.totalQuestions) return b.totalQuestions - a.totalQuestions;
        return a.area.localeCompare(b.area, 'pt-BR');
      }
      // accuracy (padrão)
      if (a.totalQuestions === 0 && b.totalQuestions > 0) return 1;
      if (b.totalQuestions === 0 && a.totalQuestions > 0) return -1;
      const diff = (b.accuracy ?? -1) - (a.accuracy ?? -1);
      if (diff !== 0) return diff;
      return b.totalQuestions - a.totalQuestions;
    });
    return copy;
  }, [items, sortBy]);

  return (
    <section className="bg-surface-light dark:bg-card-dark border border-border-light dark:border-border-dark rounded-2xl p-5 sm:p-6 shadow-sm dark:shadow-card-dark">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-5">
        <div>
          <h3 className="font-display text-base font-bold text-ink dark:text-[#F5F5F7]">
            Desempenho &amp; Esforço por Grande Área
          </h3>
          <p className="text-xs text-ink-secondary dark:text-text-muted-dark">
            Precisão ponderada por questões e participação no esforço total (inclui áreas extras)
          </p>
        </div>

        <div
          role="group"
          aria-label="Ordenar grandes áreas"
          className="inline-flex items-center gap-1 p-1 rounded-xl bg-surface-subtle dark:bg-surface-dark border border-border-light dark:border-border-dark self-start"
        >
          {[
            { id: 'accuracy' as const, label: 'Precisão' },
            { id: 'effort' as const, label: 'Esforço' },
            { id: 'alpha' as const, label: 'A–Z' },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              aria-pressed={sortBy === opt.id}
              onClick={() => setSortBy(opt.id)}
              className={`px-3 py-1 rounded-lg text-xs font-bold transition-colors ${
                sortBy === opt.id
                  ? 'bg-primary text-white shadow-sm'
                  : 'text-ink-secondary dark:text-text-secondary hover:text-ink dark:hover:text-white'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {sortedItems.length === 0 ? (
        <p className="text-sm text-ink-secondary dark:text-text-secondary text-center py-6">
          Nenhuma grande área registrada ainda.
        </p>
      ) : (
        <div className="space-y-4">
          {sortedItems.map((item) => {
            const hasQuestions = item.totalQuestions > 0 && item.accuracy !== null;
            const acc = item.accuracy ?? 0;
            const barColor = !hasQuestions
              ? 'bg-border-light dark:bg-surface-highlight'
              : acc >= targetAccuracy
                ? 'bg-[#059669] dark:bg-[#34D399]'
                : acc >= 60
                  ? 'bg-[#D97706] dark:bg-[#FBBF24]'
                  : 'bg-primary';
            const textColor = !hasQuestions
              ? 'text-ink-secondary dark:text-text-muted-dark'
              : acc >= targetAccuracy
                ? 'text-[#047857] dark:text-[#34D399]'
                : acc >= 60
                  ? 'text-[#B45309] dark:text-[#FBBF24]'
                  : 'text-primary-dark dark:text-primary-light';

            return (
              <div key={item.area} className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 min-w-0">
                    <span className="text-sm font-bold text-ink dark:text-[#F5F5F7] truncate">
                      {item.area}
                    </span>
                    {item.isExtra && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-surface-subtle dark:bg-surface-highlight text-ink-secondary dark:text-text-secondary border border-border-light dark:border-border-dark">
                        Extra
                      </span>
                    )}
                    <span className="text-[11px] text-ink-secondary dark:text-text-muted-dark tabular-nums">
                      {item.themeCount} {item.themeCount === 1 ? 'tema' : 'temas'}
                      {hasQuestions ? ` • ${item.totalQuestions} questões` : ' • Sem questões ainda'}
                    </span>
                  </div>

                  <div className="flex items-center gap-2.5 shrink-0">
                    <span
                      title="Participação no total de questões respondidas"
                      className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-surface-subtle dark:bg-surface-highlight text-ink-secondary dark:text-text-secondary tabular-nums"
                    >
                      {item.effortPercentage}% esforço
                    </span>
                    <span className={`font-display text-sm font-extrabold tabular-nums w-12 text-right ${textColor}`}>
                      {hasQuestions ? `${acc}%` : '---'}
                    </span>
                  </div>
                </div>

                {/* Barra de precisão com marcador de meta 80% */}
                <div className="relative h-2.5 w-full rounded-full bg-surface-subtle dark:bg-surface-dark overflow-hidden border border-border-light/60 dark:border-border-dark">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${barColor}`}
                    style={{ width: `${hasQuestions ? acc : 0}%` }}
                  />
                  <span
                    aria-hidden="true"
                    title={`Meta ${targetAccuracy}%`}
                    style={{ left: `${targetAccuracy}%` }}
                    className="absolute top-0 bottom-0 w-0.5 bg-ink/40 dark:bg-white/50"
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
