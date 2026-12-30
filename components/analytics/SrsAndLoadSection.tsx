import React from 'react';
import type { SrsBucket, SrsBucketKey, UpcomingLoadSummary } from '../../lib/analytics';

interface SrsAndLoadSectionProps {
  srsDistribution: SrsBucket[];
  totalThemes: number;
  upcomingLoad: UpcomingLoadSummary;
}

const BUCKET_STYLE: Record<SrsBucketKey, { bar: string; dot: string; text: string }> = {
  overdue: {
    bar: 'bg-primary',
    dot: 'bg-primary',
    text: 'text-primary-dark dark:text-primary-light',
  },
  learning: {
    bar: 'bg-[#D97706] dark:bg-[#FBBF24]',
    dot: 'bg-[#D97706] dark:bg-[#FBBF24]',
    text: 'text-[#B45309] dark:text-[#FBBF24]',
  },
  consolidated: {
    bar: 'bg-[#8E919E]',
    dot: 'bg-[#8E919E]',
    text: 'text-ink-secondary dark:text-text-secondary',
  },
  mastered: {
    bar: 'bg-[#059669] dark:bg-[#34D399]',
    dot: 'bg-[#059669] dark:bg-[#34D399]',
    text: 'text-[#047857] dark:text-[#34D399]',
  },
};

export const SrsAndLoadSection: React.FC<SrsAndLoadSectionProps> = ({
  srsDistribution,
  totalThemes,
  upcomingLoad,
}) => {
  const maxDayTotal = Math.max(
    1,
    upcomingLoad.suggestedDailyCap,
    ...upcomingLoad.days.map((d) => d.total)
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* Distribuição de Domínio SRS */}
      <section className="bg-surface-light dark:bg-card-dark border border-border-light dark:border-border-dark rounded-2xl p-5 sm:p-6 shadow-sm dark:shadow-card-dark flex flex-col gap-5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="font-display text-base font-bold text-ink dark:text-[#F5F5F7]">
              Distribuição de Domínio (SRS)
            </h3>
            <p className="text-xs text-ink-secondary dark:text-text-muted-dark">
              {totalThemes} {totalThemes === 1 ? 'tema distribuído' : 'temas distribuídos'} por estágio de retenção
            </p>
          </div>
          <span className="material-symbols-outlined text-primary-dark dark:text-primary-light text-xl" aria-hidden="true">
            layers
          </span>
        </div>

        {/* Barra empilhada */}
        <div
          className="h-4 w-full rounded-full overflow-hidden flex bg-surface-subtle dark:bg-surface-dark border border-border-light/60 dark:border-border-dark"
          role="img"
          aria-label={`Distribuição SRS: ${srsDistribution.map((b) => `${b.label} ${b.count} (${b.percentage}%)`).join(', ')}.`}
        >
          {totalThemes > 0 &&
            srsDistribution.map((bucket) =>
              bucket.count > 0 ? (
                <div
                  key={bucket.key}
                  style={{ width: `${(bucket.count / totalThemes) * 100}%` }}
                  className={`${BUCKET_STYLE[bucket.key].bar} h-full transition-all duration-500`}
                  title={`${bucket.label}: ${bucket.count} (${bucket.percentage}%)`}
                />
              ) : null
            )}
        </div>

        {/* Legenda 2x2 */}
        <div className="grid grid-cols-2 gap-3">
          {srsDistribution.map((bucket) => (
            <div
              key={bucket.key}
              className="rounded-xl p-3 bg-surface-subtle/70 dark:bg-surface-dark border border-border-light/70 dark:border-border-dark flex items-center justify-between gap-2"
            >
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className={`size-2.5 rounded-full shrink-0 ${BUCKET_STYLE[bucket.key].dot}`}
                  aria-hidden="true"
                />
                <span className="text-xs font-semibold text-ink dark:text-[#F5F5F7] truncate">
                  {bucket.label}
                </span>
              </div>
              <div className="text-right shrink-0 tabular-nums">
                <span className={`font-display text-sm font-extrabold ${BUCKET_STYLE[bucket.key].text}`}>
                  {bucket.count}
                </span>
                <span className="text-[11px] text-ink-secondary dark:text-text-muted-dark ml-1">
                  ({bucket.percentage}%)
                </span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Previsão de Carga (Próximos 7 dias) */}
      <section className="bg-surface-light dark:bg-card-dark border border-border-light dark:border-border-dark rounded-2xl p-5 sm:p-6 shadow-sm dark:shadow-card-dark flex flex-col gap-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h3 className="font-display text-base font-bold text-ink dark:text-[#F5F5F7]">
              Previsão de Carga (7 dias)
            </h3>
            <p className="text-xs text-ink-secondary dark:text-text-muted-dark">
              {upcomingLoad.totalNext7} {upcomingLoad.totalNext7 === 1 ? 'revisão prevista' : 'revisões previstas'}
              {upcomingLoad.overdueCount > 0 ? ` • ${upcomingLoad.overdueCount} atrasadas acumuladas` : ''}
            </p>
          </div>
          {upcomingLoad.isHeavy && (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#FFF1F2] dark:bg-[#300809] text-primary-dark dark:text-primary-light border border-primary/25">
              <span className="material-symbols-outlined text-[13px]" aria-hidden="true">balance</span>
              Ritmo intenso
            </span>
          )}
        </div>

        {/* Barras verticais puras em Tailwind */}
        <div className="flex items-end justify-between gap-2 h-36 pt-4">
          {upcomingLoad.days.map((day) => {
            const totalHeightPct = day.total > 0 ? Math.max(8, Math.round((day.total / maxDayTotal) * 100)) : 0;
            const overduePct =
              day.total > 0 && day.overdueCount > 0
                ? Math.round((day.overdueCount / day.total) * 100)
                : 0;
            const duePct = Math.max(0, 100 - overduePct);
            const overCap = day.dueCount > upcomingLoad.suggestedDailyCap;
            const dayAria = `${day.isToday ? 'Hoje' : `${day.weekdayLabel} ${day.label}`}: ${day.dueCount} previstas${day.overdueCount > 0 ? ` + ${day.overdueCount} atrasadas` : ''}`;

            return (
              <div
                key={day.date}
                role="img"
                aria-label={dayAria}
                title={dayAria}
                className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end"
              >
                <span className="text-[11px] font-bold tabular-nums text-ink dark:text-[#F5F5F7]">
                  {day.total}
                </span>
                <div className="w-full max-w-[38px] flex-1 bg-surface-subtle dark:bg-surface-dark rounded-t-lg overflow-hidden flex flex-col justify-end border border-border-light/60 dark:border-border-dark">
                  {day.total > 0 && (
                    <div
                      style={{ height: `${totalHeightPct}%` }}
                      className="w-full flex flex-col justify-end overflow-hidden rounded-t-md transition-all duration-500"
                    >
                      {overduePct > 0 && (
                        <div
                          style={{ height: `${overduePct}%` }}
                          className="w-full bg-primary-dark"
                        />
                      )}
                      {duePct > 0 && (
                        <div
                          style={{ height: `${duePct}%` }}
                          className={`w-full ${
                            overCap
                              ? 'bg-primary'
                              : day.isToday
                                ? 'bg-accent'
                                : 'bg-[#8E919E]/75 dark:bg-[#8E919E]/65'
                          }`}
                        />
                      )}
                    </div>
                  )}
                </div>
                <span
                  className={`text-[11px] tabular-nums leading-tight ${
                    day.isToday
                      ? 'font-bold text-primary-dark dark:text-primary-light'
                      : 'font-medium text-ink-secondary dark:text-text-muted-dark'
                  }`}
                >
                  {day.weekdayLabel}
                </span>
              </div>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-ink-secondary dark:text-text-muted-dark border-t border-border-light dark:border-border-dark pt-3">
          <span>Teto sugerido: <strong className="text-ink dark:text-[#F5F5F7] tabular-nums">{upcomingLoad.suggestedDailyCap}/dia</strong></span>
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1">
              <span className="size-2 rounded-full bg-accent" aria-hidden="true" />
              Hoje
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="size-2 rounded-full bg-primary-dark" aria-hidden="true" />
              Atrasadas
            </span>
          </div>
        </div>
      </section>
    </div>
  );
};
