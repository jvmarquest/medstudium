import React from 'react';
import type { AnalyticsPeriod } from '../../lib/analytics';

interface PeriodFilterPillsProps {
  value: AnalyticsPeriod;
  onChange: (period: AnalyticsPeriod) => void;
  startDate: string | null;
  endDate: string;
}

const PERIOD_OPTIONS: { id: AnalyticsPeriod; label: string }[] = [
  { id: '7d', label: '7 dias' },
  { id: '30d', label: '30 dias' },
  { id: '90d', label: '90 dias' },
  { id: 'all', label: 'Tudo' },
];

const formatShortDate = (iso: string) => {
  const [y, m, d] = iso.split('-');
  if (!y || !m || !d) return iso;
  return `${d}/${m}/${y}`;
};

export const PeriodFilterPills: React.FC<PeriodFilterPillsProps> = ({
  value,
  onChange,
  startDate,
  endDate,
}) => {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
      <div
        role="group"
        aria-label="Período de análise"
        className="flex flex-wrap items-center gap-2"
      >
        {PERIOD_OPTIONS.map((opt) => {
          const isActive = value === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              aria-pressed={isActive}
              onClick={() => onChange(opt.id)}
              className={`rounded-full px-4 py-1.5 text-xs font-bold transition-all border ${
                isActive
                  ? 'bg-primary text-white border-primary shadow-glow-primary'
                  : 'bg-surface-subtle dark:bg-surface-highlight text-ink-secondary dark:text-text-secondary border-border-light dark:border-border-dark hover:border-border-dark-strong'
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>

      <p className="text-xs text-ink-secondary dark:text-text-muted-dark tabular-nums">
        {startDate
          ? `Revisões de ${formatShortDate(startDate)} até ${formatShortDate(endDate)}`
          : 'Exibindo todo o histórico de revisões'}
      </p>
    </div>
  );
};
