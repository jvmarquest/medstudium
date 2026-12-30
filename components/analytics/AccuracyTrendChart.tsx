import React from 'react';
import type { AccuracySeriesPoint } from '../../lib/analytics';

interface AccuracyTrendChartProps {
  points: AccuracySeriesPoint[];
  granularity: 'day' | 'week' | 'month';
  targetAccuracy?: 80 | 90;
}

const GRANULARITY_LABEL: Record<'day' | 'week' | 'month', string> = {
  day: 'por dia',
  week: 'por semana',
  month: 'por mês',
};

export const AccuracyTrendChart: React.FC<AccuracyTrendChartProps> = ({
  points,
  granularity,
  targetAccuracy = 90,
}) => {
  const width = 640;
  const height = 220;
  const padLeft = 42;
  const padRight = 18;
  const padTop = 20;
  const padBottom = 34;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const yForValue = (val: number) => padTop + plotH * (1 - val / 100);
  const xForIndex = (idx: number, total: number) =>
    total <= 1 ? padLeft + plotW / 2 : padLeft + (plotW * idx) / (total - 1);

  const linePath = points
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${xForIndex(i, points.length).toFixed(1)} ${yForValue(pt.accuracy).toFixed(1)}`)
    .join(' ');

  const areaPath =
    points.length > 0
      ? `${linePath} L ${xForIndex(points.length - 1, points.length).toFixed(1)} ${(padTop + plotH).toFixed(1)} L ${xForIndex(0, points.length).toFixed(1)} ${(padTop + plotH).toFixed(1)} Z`
      : '';

  const firstAcc = points[0]?.accuracy;
  const lastAcc = points[points.length - 1]?.accuracy;

  const yTicks = targetAccuracy === 90 ? [0, 50, 90, 100] : [0, 50, 80, 100];

  const ariaSummary =
    points.length === 0
      ? 'Sem revisões registradas neste período para exibir a curva de evolução.'
      : points.length === 1
        ? `Evolução de acertos: 1 ponto (${points[0].label}) com ${points[0].accuracy}% de acerto.`
        : `Evolução de acertos ${GRANULARITY_LABEL[granularity]}: de ${firstAcc}% em ${points[0].label} para ${lastAcc}% em ${points[points.length - 1].label} (${points.length} pontos).`;

  // Reduz quantidade de rótulos no eixo X para evitar sobreposição em séries longas
  const maxLabels = 7;
  const labelStep = points.length <= maxLabels ? 1 : Math.ceil(points.length / maxLabels);

  return (
    <section className="bg-surface-light dark:bg-card-dark border border-border-light dark:border-border-dark rounded-2xl p-5 sm:p-6 shadow-sm dark:shadow-card-dark">
      <div className="flex flex-wrap items-start justify-between gap-2 mb-4">
        <div>
          <h3 className="font-display text-base font-bold text-ink dark:text-[#F5F5F7]">
            Evolução de Acertos
          </h3>
          <p className="text-xs text-ink-secondary dark:text-text-muted-dark">
            Média de precisão das revisões concluídas {GRANULARITY_LABEL[granularity]}
          </p>
        </div>
        <div className="flex items-center gap-3 text-[11px] font-semibold">
          <span className="inline-flex items-center gap-1.5 text-ink-secondary dark:text-text-secondary">
            <span className="w-2.5 h-2.5 rounded-full bg-primary" aria-hidden="true" />
            Precisão
          </span>
          <span className="inline-flex items-center gap-1.5 text-[#047857] dark:text-[#34D399]">
            <span className="w-3.5 border-t-2 border-dashed border-[#059669] dark:border-[#34D399]" aria-hidden="true" />
            Meta {targetAccuracy}%
          </span>
        </div>
      </div>

      {points.length === 0 ? (
        <div className="h-[190px] flex flex-col items-center justify-center rounded-xl border border-dashed border-border-light dark:border-border-dark bg-surface-subtle/50 dark:bg-surface-dark/50 text-center px-4">
          <span className="material-symbols-outlined text-3xl text-ink-secondary dark:text-text-muted-dark mb-1.5" aria-hidden="true">
            show_chart
          </span>
          <p className="text-sm font-medium text-ink-secondary dark:text-text-secondary">
            Nenhuma revisão com nota neste período.
          </p>
          <p className="text-xs text-ink-secondary dark:text-text-muted-dark mt-0.5">
            Conclua revisões para visualizar sua curva de evolução.
          </p>
        </div>
      ) : (
        <div className="w-full overflow-x-auto no-scrollbar">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            role="img"
            aria-label={ariaSummary}
            className="w-full h-auto min-w-[300px]"
          >
            <defs>
              <linearGradient id="medstudium-accuracy-area" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#E2273C" stopOpacity="0.24" />
                <stop offset="100%" stopColor="#E2273C" stopOpacity="0.01" />
              </linearGradient>
            </defs>

            {/* Grades horizontais e eixo Y */}
            {yTicks.map((tick) => {
              const y = yForValue(tick);
              const isGoal = tick === targetAccuracy;
              return (
                <g key={tick}>
                  <line
                    x1={padLeft}
                    y1={y}
                    x2={width - padRight}
                    y2={y}
                    className={
                      isGoal
                        ? 'stroke-[#059669] dark:stroke-[#34D399]'
                        : 'stroke-border-light dark:stroke-border-dark'
                    }
                    strokeWidth={isGoal ? 1.5 : 1}
                    strokeDasharray={isGoal ? '4 4' : undefined}
                  />
                  <text
                    x={padLeft - 8}
                    y={y + 4}
                    textAnchor="end"
                    className={`text-[10px] font-semibold tabular-nums fill-current ${
                      isGoal
                        ? 'text-[#047857] dark:text-[#34D399]'
                        : 'text-ink-secondary dark:text-text-muted-dark'
                    }`}
                  >
                    {tick}%
                  </text>
                </g>
              );
            })}

            {/* Área preenchida e linha principal */}
            {points.length > 1 && (
              <>
                <path d={areaPath} fill="url(#medstudium-accuracy-area)" />
                <path
                  d={linePath}
                  fill="none"
                  stroke="#E2273C"
                  strokeWidth="2.5"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
              </>
            )}

            {/* Pontos de revisão */}
            {points.map((pt, i) => {
              const cx = xForIndex(i, points.length);
              const cy = yForValue(pt.accuracy);
              return (
                <g key={pt.key}>
                  <circle
                    cx={cx}
                    cy={cy}
                    r={points.length === 1 ? 5 : 4}
                    fill="#E2273C"
                    className="stroke-surface-light dark:stroke-card-dark"
                    strokeWidth="2"
                  >
                    <title>
                      {pt.label}: {pt.accuracy}% ({pt.count} {pt.count === 1 ? 'revisão' : 'revisões'})
                    </title>
                  </circle>
                  {(i % labelStep === 0 || i === points.length - 1) && (
                    <text
                      x={cx}
                      y={height - 10}
                      textAnchor="middle"
                      className="text-[10px] font-medium fill-current text-ink-secondary dark:text-text-muted-dark tabular-nums"
                    >
                      {pt.label}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
        </div>
      )}

      {points.length > 0 && (
        <p className="sr-only">{ariaSummary}</p>
      )}
    </section>
  );
};
