import React from 'react';
import type { ExamId, ExamStrategySummary } from '../../lib/examIntelligence';

interface ExamReadinessHeroProps {
  summary: ExamStrategySummary;
  onResetProgress?: () => void;
}

export const ExamReadinessHero: React.FC<ExamReadinessHeroProps> = ({
  summary,
  onResetProgress,
}) => {
  const pct = summary.readinessPercent;
  const target = summary.targetAccuracy;

  const badgeStyle =
    pct >= target
      ? 'bg-[#059669]/20 text-[#34D399] border border-[#34D399]/30'
      : pct >= 70
        ? 'bg-[#D97706]/20 text-[#FBBF24] border border-[#FBBF24]/30'
        : 'bg-primary/25 text-[#FF5C6C] border border-primary/40';

  const barColor =
    pct >= target
      ? 'bg-[#34D399]'
      : pct >= 70
        ? 'bg-[#FBBF24]'
        : 'bg-primary';

  const examsLabel = summary.selectedExams.join(' • ');

  return (
    <section
      aria-label="Índice de prontidão para 90%"
      className="relative overflow-hidden rounded-2xl p-5 sm:p-6 bg-gradient-to-br from-[#1C1D21] via-[#2A0A0E] to-[#300809] border border-primary/30 shadow-card-dark text-[#F5F5F7]"
    >
      <div
        aria-hidden="true"
        className="absolute -top-16 -right-16 size-52 rounded-full bg-primary/15 blur-3xl pointer-events-none"
      />

      <div className="relative z-10 flex flex-col gap-5">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
          <div className="space-y-1.5">
            <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#B4B6C0]">
              Prontidão Rota {target}% • {examsLabel}
            </p>
            <div className="flex flex-wrap items-baseline gap-3">
              <span className="font-display text-4xl sm:text-5xl font-extrabold tabular-nums">
                {pct}%
              </span>
              <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${badgeStyle}`}>
                {summary.readinessLabel}
              </span>
            </div>
            <p className="text-xs text-[#B4B6C0]">
              {summary.topicsAt90Plus.count} de {summary.topicsAt90Plus.total} temas de Alta e Média Prevalência com questões atingiram {target}%+ de acerto
            </p>
          </div>

          {onResetProgress && (
            <button
              type="button"
              onClick={onResetProgress}
              className="self-start inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-semibold bg-white/10 hover:bg-white/15 border border-white/15 text-[#F5F5F7] transition-colors"
            >
              <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                restart_alt
              </span>
              Zerar progresso
            </button>
          )}
        </div>

        {/* Barra de prontidão com marcador da meta */}
        <div className="space-y-1.5">
          <div className="relative h-2.5 w-full rounded-full bg-white/15 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-700 ${barColor}`}
              style={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
            />
            <span
              aria-hidden="true"
              title={`Meta ${target}%`}
              className="absolute top-0 bottom-0 w-0.5 bg-white/85"
              style={{ left: `${target}%` }}
            />
          </div>
          <div className="flex justify-between text-[11px] text-[#B4B6C0] tabular-nums">
            <span>0%</span>
            <span>Meta {target}%</span>
            <span>100%</span>
          </div>
        </div>

        {/* 3 mini-KPIs */}
        <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
          <div className="rounded-xl p-3 bg-white/5 border border-white/10">
            <p className="text-[11px] font-semibold text-[#B4B6C0]">Alta Prevalência</p>
            <p className="font-display text-lg sm:text-xl font-extrabold tabular-nums mt-0.5">
              {summary.sTierCovered}/{summary.sTierTotal}
            </p>
          </div>
          <div className="rounded-xl p-3 bg-white/5 border border-white/10">
            <p className="text-[11px] font-semibold text-[#B4B6C0]">Aulas concluídas</p>
            <p className="font-display text-lg sm:text-xl font-extrabold tabular-nums mt-0.5">
              {summary.completedLessonsCount}/{summary.totalLessonsCount}
            </p>
          </div>
          <div className="rounded-xl p-3 bg-white/5 border border-white/10">
            <p className="text-[11px] font-semibold text-[#B4B6C0]">Gap p/ {target}%</p>
            <p className="font-display text-lg sm:text-xl font-extrabold tabular-nums text-[#FF5C6C] mt-0.5">
              {summary.gapCount}
            </p>
          </div>
        </div>

        {/* Prontidão individual rápida por banca */}
        <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px]">
          {(['SCMBH', 'FELUMA', 'PSU-MG'] as ExamId[]).map((examId) => {
            const selected = summary.selectedExams.includes(examId);
            return (
              <span
                key={examId}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full tabular-nums border ${
                  selected
                    ? 'bg-white/10 border-white/20 text-[#F5F5F7] font-bold'
                    : 'bg-transparent border-white/10 text-[#8E919E]'
                }`}
              >
                <span>{examId}</span>
                <span>{summary.readinessByExam[examId]}%</span>
              </span>
            );
          })}
          <span className="text-[#8E919E] sm:ml-auto">
            Calculado pelo seu acerto e progresso nos temas prioritários.
          </span>
        </div>
      </div>
    </section>
  );
};
