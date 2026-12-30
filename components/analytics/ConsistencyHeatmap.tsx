import React from 'react';
import type { HeatmapLevel, HeatmapSummary } from '../../lib/analytics';

interface ConsistencyHeatmapProps {
  heatmap: HeatmapSummary;
}

const WEEKDAY_LABELS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];

const LEVEL_CLASSES: Record<HeatmapLevel, string> = {
  0: 'bg-surface-subtle dark:bg-surface-dark border border-border-light/70 dark:border-border-dark',
  1: 'bg-[#E2273C]/25 dark:bg-[#E2273C]/30 border border-[#E2273C]/20',
  2: 'bg-[#E2273C]/60 dark:bg-[#E2273C]/65 border border-[#E2273C]/40',
  3: 'bg-[#E2273C] border border-[#C41C30]',
};

export const ConsistencyHeatmap: React.FC<ConsistencyHeatmapProps> = ({ heatmap }) => {
  return (
    <section className="bg-surface-light dark:bg-card-dark border border-border-light dark:border-border-dark rounded-2xl p-5 sm:p-6 shadow-sm dark:shadow-card-dark flex flex-col justify-between gap-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="font-display text-base font-bold text-ink dark:text-[#F5F5F7]">
            Mapa de Constância
          </h3>
          <p className="text-xs text-ink-secondary dark:text-text-muted-dark">
            Últimas 12 semanas (revisões concluídas por dia)
          </p>
        </div>
        <div className="flex items-center gap-1.5 text-[11px] font-medium text-ink-secondary dark:text-text-muted-dark">
          <span>Menos</span>
          {([0, 1, 2, 3] as HeatmapLevel[]).map((lvl) => (
            <span
              key={lvl}
              className={`size-3 rounded-[3px] ${LEVEL_CLASSES[lvl]}`}
              aria-hidden="true"
            />
          ))}
          <span>Mais</span>
        </div>
      </div>

      {/* Grade Seg–Dom x 12 semanas */}
      <div className="overflow-x-auto no-scrollbar">
        <div
          role="img"
          aria-label={`Mapa de constância das últimas 12 semanas: ${heatmap.activeDaysIn12Weeks} dias ativos e ${heatmap.totalReviewsIn12Weeks} revisões concluídas. Melhor dia: ${heatmap.bestDayCount} revisões.`}
          className="inline-flex gap-2 min-w-full justify-between"
        >
          <div className="grid grid-rows-7 gap-1.5 pr-1 shrink-0" aria-hidden="true">
            {WEEKDAY_LABELS.map((day, idx) => (
              <span
                key={day}
                className={`text-[10px] font-semibold leading-none flex items-center text-ink-secondary dark:text-text-muted-dark ${
                  idx % 2 === 0 ? 'opacity-100' : 'opacity-0'
                }`}
              >
                {day}
              </span>
            ))}
          </div>

          <div className="flex gap-1.5 flex-1 justify-between">
            {heatmap.weeks.map((week, wIdx) => (
              <div key={wIdx} className="grid grid-rows-7 gap-1.5 flex-1 min-w-[14px]">
                {week.map((cell) => {
                  const titleText = cell.isFuture
                    ? `${cell.label}: dia futuro`
                    : `${cell.label}: ${cell.count} ${cell.count === 1 ? 'revisão' : 'revisões'}`;
                  return (
                    <span
                      key={cell.date}
                      title={titleText}
                      aria-label={titleText}
                      className={`aspect-square w-full max-w-[22px] rounded-[4px] transition-colors ${
                        cell.isFuture
                          ? 'bg-transparent border border-dashed border-border-light/60 dark:border-border-dark/60'
                          : LEVEL_CLASSES[cell.level]
                      }`}
                    />
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Resumo de constância */}
      <div className="grid grid-cols-3 gap-2 pt-3 border-t border-border-light dark:border-border-dark text-center">
        <div>
          <p className="font-display text-lg font-extrabold tabular-nums text-ink dark:text-[#F5F5F7]">
            {heatmap.activeDaysIn12Weeks}
          </p>
          <p className="text-[11px] font-medium text-ink-secondary dark:text-text-muted-dark">
            Dias ativos
          </p>
        </div>
        <div>
          <p className="font-display text-lg font-extrabold tabular-nums text-ink dark:text-[#F5F5F7]">
            {heatmap.totalReviewsIn12Weeks}
          </p>
          <p className="text-[11px] font-medium text-ink-secondary dark:text-text-muted-dark">
            Revisões
          </p>
        </div>
        <div>
          <p className="font-display text-lg font-extrabold tabular-nums text-primary-dark dark:text-primary-light">
            {heatmap.bestDayCount}
          </p>
          <p className="text-[11px] font-medium text-ink-secondary dark:text-text-muted-dark">
            Recorde/dia
          </p>
        </div>
      </div>
    </section>
  );
};
