import React, { useEffect, useMemo, useState } from 'react';
import { ModalBase } from '../ModalBase';
import { useToast } from '../Toast';
import {
  computeMockExamStats,
  deleteMockExam,
  loadMockExams,
  type AddMockExamInput,
  type MockExamEntry,
  type SuggestedMockExam,
} from '../../lib/mockExams';
import type { ExamId, TargetAccuracy } from '../../lib/examIntelligence';
import type { MedcofArea } from '../../lib/medcofSchedule';
import { MockExamModal } from './MockExamModal';
import { useUser } from '../../contexts/UserContext';
import { subscribeStudyStoreUpdates } from '../../lib/studySyncBus';

interface MockExamsPanelProps {
  selectedExams: ExamId[];
  targetAccuracy: TargetAccuracy;
  initialPreset?: Partial<AddMockExamInput> | null;
  onPresetConsumed?: () => void;
}

const FILTER_OPTIONS = [
  { id: 'Todas', label: 'Todas' },
  { id: 'FELUMA', label: 'FELUMA' },
  { id: 'SCMBH', label: 'SCMBH' },
  { id: 'PSU-MG', label: 'PSU-MG' },
  { id: 'simulados', label: 'Simulados' },
];

const formatDateBR = (iso: string) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });

export const MockExamsPanel: React.FC<MockExamsPanelProps> = ({
  selectedExams,
  targetAccuracy,
  initialPreset = null,
  onPresetConsumed,
}) => {
  const { showToast } = useToast();
  const { dataVersion } = useUser();

  const [exams, setExams] = useState<MockExamEntry[]>(() => loadMockExams());
  const [institutionFilter, setInstitutionFilter] = useState('Todas');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingExam, setEditingExam] = useState<MockExamEntry | null>(null);
  const [modalPreset, setModalPreset] = useState<Partial<AddMockExamInput> | null>(null);
  const [deletingExam, setDeletingExam] = useState<MockExamEntry | null>(null);

  useEffect(() => {
    setExams(loadMockExams());
    return subscribeStudyStoreUpdates(() => {
      setExams(loadMockExams());
    });
  }, [dataVersion]);

  useEffect(() => {
    if (initialPreset) {
      setEditingExam(null);
      setModalPreset(initialPreset);
      setModalOpen(true);
      onPresetConsumed?.();
    }
  }, [initialPreset, onPresetConsumed]);

  const stats = useMemo(
    () =>
      computeMockExamStats({
        exams,
        selectedExams,
        targetAccuracy,
        institutionFilter:
          institutionFilter === 'Todas' || institutionFilter === 'simulados'
            ? undefined
            : institutionFilter,
      }),
    [exams, selectedExams, targetAccuracy, institutionFilter]
  );

  // Filtro adicional quando usuário clica em "Simulados"
  const trendPoints = useMemo(() => {
    if (institutionFilter !== 'simulados') return stats.trendSeries;
    const onlySimulados = exams
      .filter((e) => e.kind === 'simulado')
      .sort((a, b) => a.date.localeCompare(b.date));
    return onlySimulados.map((e) => ({
      id: e.id,
      date: e.date,
      label: new Date(`${e.date}T00:00:00`).toLocaleDateString('pt-BR', {
        day: '2-digit',
        month: '2-digit',
      }),
      title: e.title,
      institution: e.institution,
      accuracy: e.accuracy,
      totalQuestions: e.totalQuestions,
      correctAnswers: e.correctAnswers,
    }));
  }, [institutionFilter, stats.trendSeries, exams]);

  const sortedHistory = useMemo(
    () =>
      [...exams].sort((a, b) => {
        if (a.date !== b.date) return b.date.localeCompare(a.date);
        return b.createdAt.localeCompare(a.createdAt);
      }),
    [exams]
  );

  const openNewModal = (preset?: Partial<AddMockExamInput> | null) => {
    setEditingExam(null);
    setModalPreset(preset ?? null);
    setModalOpen(true);
  };

  const openSuggestionModal = (s: SuggestedMockExam) => {
    openNewModal({
      kind: s.kind,
      institution: s.institution,
      examId: s.examId,
      year: s.year,
      title: s.title,
      totalQuestions: s.suggestedQuestions,
    });
  };

  const openEditModal = (entry: MockExamEntry) => {
    setEditingExam(entry);
    setModalPreset(null);
    setModalOpen(true);
  };

  const handleConfirmDelete = () => {
    if (!deletingExam) return;
    const updated = deleteMockExam(deletingExam.id);
    setExams(updated);
    setDeletingExam(null);
    showToast('Registro removido do histórico.', 'info');
  };

  // Geometria do gráfico SVG responsivo
  const svgW = 640;
  const svgH = 220;
  const padLeft = 40;
  const padRight = 20;
  const padTop = 20;
  const padBottom = 34;
  const plotW = svgW - padLeft - padRight;
  const plotH = svgH - padTop - padBottom;

  const xFor = (idx: number, len: number) =>
    len <= 1 ? padLeft + plotW / 2 : padLeft + (idx / (len - 1)) * plotW;
  const yFor = (val: number) =>
    padTop + plotH - (Math.max(0, Math.min(100, val)) / 100) * plotH;

  const linePath = trendPoints
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${xFor(i, trendPoints.length).toFixed(1)} ${yFor(pt.accuracy).toFixed(1)}`)
    .join(' ');
  const areaPath =
    trendPoints.length > 1
      ? `${linePath} L ${xFor(trendPoints.length - 1, trendPoints.length).toFixed(1)} ${(padTop + plotH).toFixed(1)} L ${xFor(0, trendPoints.length).toFixed(1)} ${(padTop + plotH).toFixed(1)} Z`
      : '';

  const nextSuggestion = stats.nextSuggestions[0] ?? null;
  const weeklyDone = stats.weeklyStatus.isDoneThisWeek;

  return (
    <div className="space-y-6">
      {/* 1. Card de Meta Semanal */}
      <section
        aria-label="Meta semanal de simulado"
        className="relative overflow-hidden rounded-2xl p-5 sm:p-6 bg-gradient-to-br from-[#1C1D21] via-[#2A0A0E] to-[#300809] border border-primary/30 shadow-card-dark text-[#F5F5F7]"
      >
        <div
          aria-hidden="true"
          className="absolute -top-16 -right-16 size-52 rounded-full bg-primary/20 blur-3xl pointer-events-none"
        />
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-2 max-w-xl">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                  weeklyDone
                    ? 'bg-[#059669]/20 text-[#34D399] border border-[#34D399]/35'
                    : 'bg-[#D97706]/20 text-[#FBBF24] border border-[#FBBF24]/35'
                }`}
              >
                <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                  {weeklyDone ? 'check_circle' : 'schedule'}
                </span>
                {weeklyDone
                  ? 'Simulado da semana concluído'
                  : 'Falta 1 simulado esta semana'}
              </span>
              <span className="text-[11px] font-semibold text-[#B4B6C0] tabular-nums">
                {stats.weeklyStatus.activeWeeksLast8}/8 semanas ativas
              </span>
            </div>

            <h2 className="font-display text-xl sm:text-2xl font-extrabold text-white leading-tight">
              Simulados Semanais & Provas Antigas
            </h2>
            <p className="text-xs sm:text-sm text-[#B4B6C0]">
              Meça sua evolução real semanalmente rumo à meta de <strong className="text-white">{targetAccuracy}%</strong> de acerto.
              {stats.totalQuestionsSolved > 0
                ? ` Já são ${stats.totalQuestionsSolved} questões feitas em provas completas.`
                : ''}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row lg:flex-col gap-2 shrink-0">
            <button
              type="button"
              onClick={() => openNewModal()}
              className="px-5 py-3 rounded-xl bg-primary hover:bg-primary-dark text-white font-display font-bold text-xs sm:text-sm shadow-glow-primary flex items-center justify-center gap-1.5 transition-colors"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                add_circle
              </span>
              Registrar Simulado / Prova
            </button>
            {nextSuggestion && (
              <button
                type="button"
                onClick={() => openSuggestionModal(nextSuggestion)}
                className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-colors"
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  assignment
                </span>
                Fazer {nextSuggestion.title}
              </button>
            )}
          </div>
        </div>
      </section>

      {/* 2. Grid KPIs */}
      <section aria-label="Indicadores de simulados e provas" className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="rounded-2xl p-4 sm:p-5 bg-surface-light dark:bg-card-dark border border-border-light dark:border-border-dark shadow-sm dark:shadow-card-dark space-y-2">
          <p className="text-[11px] font-bold uppercase tracking-wider text-ink-secondary dark:text-text-muted-dark">
            Média Geral
          </p>
          <p className="font-display text-2xl sm:text-3xl font-extrabold tabular-nums text-ink dark:text-[#F5F5F7]">
            {stats.averageAccuracy !== null ? `${stats.averageAccuracy}%` : '---'}
          </p>
          <div className="relative h-1.5 w-full rounded-full bg-surface-subtle dark:bg-surface-highlight overflow-hidden">
            <div
              className={`h-full rounded-full ${
                (stats.averageAccuracy ?? 0) >= targetAccuracy
                  ? 'bg-[#059669] dark:bg-[#34D399]'
                  : 'bg-primary'
              }`}
              style={{ width: `${stats.averageAccuracy ?? 0}%` }}
            />
            <span
              aria-hidden="true"
              style={{ left: `${targetAccuracy}%` }}
              className="absolute top-0 bottom-0 w-0.5 bg-ink/50 dark:bg-white/75"
            />
          </div>
          <p className="text-[11px] text-ink-secondary dark:text-text-muted-dark tabular-nums">
            Meta {targetAccuracy}%
          </p>
        </div>

        <div className="rounded-2xl p-4 sm:p-5 bg-surface-light dark:bg-card-dark border border-border-light dark:border-border-dark shadow-sm dark:shadow-card-dark space-y-1.5">
          <p className="text-[11px] font-bold uppercase tracking-wider text-ink-secondary dark:text-text-muted-dark">
            Última Nota
          </p>
          <div className="flex flex-wrap items-baseline gap-2">
            <p className="font-display text-2xl sm:text-3xl font-extrabold tabular-nums text-ink dark:text-[#F5F5F7]">
              {stats.latestExam ? `${stats.latestExam.accuracy}%` : '---'}
            </p>
            {stats.previousDelta !== null && (
              <span
                className={`px-2 py-0.5 rounded-full text-[11px] font-bold tabular-nums ${
                  stats.previousDelta >= 0
                    ? 'bg-[#ECFDF5] dark:bg-[#0B2922] text-[#047857] dark:text-[#34D399]'
                    : 'bg-[#FFF1F2] dark:bg-[#300809] text-primary-dark dark:text-primary-light'
                }`}
              >
                {stats.previousDelta >= 0 ? `+${stats.previousDelta}` : stats.previousDelta} pts
              </span>
            )}
          </div>
          <p className="text-[11px] text-ink-secondary dark:text-text-muted-dark truncate">
            {stats.latestExam ? stats.latestExam.title : 'Nenhuma prova ainda'}
          </p>
        </div>

        <div className="rounded-2xl p-4 sm:p-5 bg-surface-light dark:bg-card-dark border border-border-light dark:border-border-dark shadow-sm dark:shadow-card-dark space-y-1.5">
          <p className="text-[11px] font-bold uppercase tracking-wider text-ink-secondary dark:text-text-muted-dark">
            Melhor Nota
          </p>
          <p className="font-display text-2xl sm:text-3xl font-extrabold tabular-nums text-[#047857] dark:text-[#34D399]">
            {stats.bestExam ? `${stats.bestExam.accuracy}%` : '---'}
          </p>
          <p className="text-[11px] text-ink-secondary dark:text-text-muted-dark truncate">
            {stats.bestExam ? stats.bestExam.title : 'Registre sua primeira'}
          </p>
        </div>

        <div className="rounded-2xl p-4 sm:p-5 bg-surface-light dark:bg-card-dark border border-border-light dark:border-border-dark shadow-sm dark:shadow-card-dark space-y-1.5">
          <p className="text-[11px] font-bold uppercase tracking-wider text-ink-secondary dark:text-text-muted-dark">
            Provas Realizadas
          </p>
          <p className="font-display text-2xl sm:text-3xl font-extrabold tabular-nums text-ink dark:text-[#F5F5F7]">
            {stats.totalCount}
          </p>
          <p className="text-[11px] text-ink-secondary dark:text-text-muted-dark tabular-nums">
            {stats.examsAtOrAboveTarget} na meta ({targetAccuracy}%+)
          </p>
        </div>
      </section>

      {/* 3. Gráfico SVG de Evolução */}
      <section className="rounded-2xl p-5 sm:p-6 bg-surface-light dark:bg-card-dark border border-border-light dark:border-border-dark shadow-sm dark:shadow-card-dark space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h3 className="font-display text-base font-bold text-ink dark:text-[#F5F5F7]">
              Evolução nas Provas e Simulados
            </h3>
            <p className="text-xs text-ink-secondary dark:text-text-muted-dark">
              Linha tracejada marca sua meta pessoal de {targetAccuracy}%
            </p>
          </div>
          <div role="group" aria-label="Filtrar gráfico por instituição" className="flex flex-wrap gap-1.5">
            {FILTER_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                aria-pressed={institutionFilter === opt.id}
                onClick={() => setInstitutionFilter(opt.id)}
                className={`px-3 py-1 rounded-full text-xs font-bold border transition-colors ${
                  institutionFilter === opt.id
                    ? 'bg-primary text-white border-primary'
                    : 'bg-surface-subtle dark:bg-surface-highlight text-ink-secondary dark:text-text-secondary border-border-light dark:border-border-dark'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {trendPoints.length === 0 ? (
          <div className="rounded-xl p-8 text-center bg-surface-subtle/50 dark:bg-surface-dark border border-dashed border-border-light dark:border-border-dark space-y-2">
            <span className="material-symbols-outlined text-3xl text-ink-secondary dark:text-text-muted-dark" aria-hidden="true">
              show_chart
            </span>
            <p className="text-sm font-bold text-ink dark:text-[#F5F5F7]">
              Nenhum resultado para este filtro ainda.
            </p>
            <p className="text-xs text-ink-secondary dark:text-text-muted-dark">
              Cadastre seu primeiro simulado ou prova antiga para visualizar a curva de evolução.
            </p>
          </div>
        ) : (
          <div className="w-full overflow-x-auto">
            <svg
              viewBox={`0 0 ${svgW} ${svgH}`}
              role="img"
              aria-label={`Gráfico de evolução das notas de simulados e provas. ${trendPoints.length} avaliações exibidas. Meta em ${targetAccuracy}%.`}
              className="w-full min-w-[320px] h-auto"
            >
              <defs>
                <linearGradient id="mockExamAreaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#E2273C" stopOpacity="0.28" />
                  <stop offset="100%" stopColor="#E2273C" stopOpacity="0.02" />
                </linearGradient>
              </defs>

              {/* Grades horizontais */}
              {[0, 25, 50, 75, 100].map((tick) => (
                <g key={tick}>
                  <line
                    x1={padLeft}
                    y1={yFor(tick)}
                    x2={svgW - padRight}
                    y2={yFor(tick)}
                    className="stroke-border-light dark:stroke-border-dark"
                    strokeWidth="1"
                  />
                  <text
                    x={padLeft - 8}
                    y={yFor(tick) + 4}
                    textAnchor="end"
                    className="fill-ink-secondary dark:fill-text-muted-dark text-[10px]"
                  >
                    {tick}%
                  </text>
                </g>
              ))}

              {/* Meta tracejada */}
              <line
                x1={padLeft}
                y1={yFor(targetAccuracy)}
                x2={svgW - padRight}
                y2={yFor(targetAccuracy)}
                stroke="#E2273C"
                strokeDasharray="5 5"
                strokeOpacity="0.7"
                strokeWidth="1.5"
              />
              <text
                x={svgW - padRight}
                y={yFor(targetAccuracy) - 6}
                textAnchor="end"
                className="fill-primary-dark dark:fill-primary-light text-[10px] font-bold"
              >
                Meta {targetAccuracy}%
              </text>

              {areaPath && <path d={areaPath} fill="url(#mockExamAreaGrad)" />}
              {trendPoints.length > 1 && (
                <path
                  d={linePath}
                  fill="none"
                  stroke="#E2273C"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}

              {trendPoints.map((pt, idx) => {
                const cx = xFor(idx, trendPoints.length);
                const cy = yFor(pt.accuracy);
                return (
                  <g key={pt.id}>
                    <title>{`${pt.title} (${pt.label}): ${pt.correctAnswers}/${pt.totalQuestions} — ${pt.accuracy}%`}</title>
                    <circle
                      cx={cx}
                      cy={cy}
                      r="5"
                      fill={pt.accuracy >= targetAccuracy ? '#059669' : '#E2273C'}
                      stroke="#FFFFFF"
                      strokeWidth="2"
                    />
                    <text
                      x={cx}
                      y={cy - 10}
                      textAnchor="middle"
                      className="fill-ink dark:fill-[#F5F5F7] text-[10px] font-bold"
                    >
                      {pt.accuracy}%
                    </text>
                    <text
                      x={cx}
                      y={svgH - 12}
                      textAnchor="middle"
                      className="fill-ink-secondary dark:fill-text-muted-dark text-[10px]"
                    >
                      {pt.label}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        )}
      </section>

      {/* 4. Sugestões de Provas + Desempenho por Instituição */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-7 rounded-2xl p-5 bg-surface-light dark:bg-card-dark border border-border-light dark:border-border-dark shadow-sm dark:shadow-card-dark space-y-4">
          <div>
            <h3 className="font-display text-base font-bold text-ink dark:text-[#F5F5F7]">
              Próximas Provas Sugeridas
            </h3>
            <p className="text-xs text-ink-secondary dark:text-text-muted-dark">
              Clique para registrar em 1 passo após concluir a prova
            </p>
          </div>

          {stats.nextSuggestions.length === 0 ? (
            <p className="text-xs text-ink-secondary dark:text-text-muted-dark">
              Você já concluiu todas as provas sugeridas do catálogo! Cadastre novos simulados livremente.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {stats.nextSuggestions.map((s) => (
                <div
                  key={s.key}
                  className="rounded-xl p-4 bg-surface-subtle/50 dark:bg-surface-dark border border-border-light dark:border-border-dark flex flex-col gap-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        s.tagLabel === 'Banca-Alvo'
                          ? 'bg-primary text-white'
                          : s.tagLabel === 'Simulado Semanal'
                            ? 'bg-[#FFF1F2] dark:bg-[#300809] text-primary-dark dark:text-primary-light border border-primary/25'
                            : 'bg-[#FFFBEB] dark:bg-[#2D2008] text-[#B45309] dark:text-[#FBBF24] border border-[#D97706]/30'
                      }`}
                    >
                      {s.tagLabel}
                    </span>
                    <span className="text-[11px] font-semibold text-ink-secondary dark:text-text-muted-dark tabular-nums">
                      {s.suggestedQuestions} q
                    </span>
                  </div>
                  <div className="flex-1">
                    <h4 className="font-display text-sm font-bold text-ink dark:text-[#F5F5F7]">
                      {s.title}
                    </h4>
                    <p className="text-[11px] text-ink-secondary dark:text-text-muted-dark leading-snug mt-0.5">
                      {s.description}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => openSuggestionModal(s)}
                    className="w-full py-2 px-3 rounded-xl bg-surface-light dark:bg-card-dark hover:bg-primary hover:text-white border border-border-light dark:border-border-dark-strong hover:border-primary text-xs font-bold text-ink dark:text-[#F5F5F7] transition-colors"
                  >
                    Registrar resultado
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="lg:col-span-5 rounded-2xl p-5 bg-surface-light dark:bg-card-dark border border-border-light dark:border-border-dark shadow-sm dark:shadow-card-dark space-y-4">
          <div>
            <h3 className="font-display text-base font-bold text-ink dark:text-[#F5F5F7]">
              Desempenho por Instituição
            </h3>
            <p className="text-xs text-ink-secondary dark:text-text-muted-dark">
              Sua média pessoal em cada banca praticada
            </p>
          </div>

          {stats.byInstitution.length === 0 ? (
            <p className="text-xs text-ink-secondary dark:text-text-muted-dark py-4">
              As médias por banca aparecem assim que você registrar sua primeira prova.
            </p>
          ) : (
            <div className="space-y-3">
              {stats.byInstitution.map((item) => (
                <div
                  key={item.institution}
                  className="rounded-xl p-3.5 bg-surface-subtle/50 dark:bg-surface-dark border border-border-light dark:border-border-dark space-y-2"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-display font-bold text-ink dark:text-[#F5F5F7]">
                      {item.institution}
                    </span>
                    <span className="font-extrabold tabular-nums text-primary-dark dark:text-primary-light">
                      {item.averageAccuracy}%
                    </span>
                  </div>
                  <div className="relative h-1.5 w-full rounded-full bg-surface-light dark:bg-surface-highlight overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        item.averageAccuracy >= targetAccuracy
                          ? 'bg-[#059669] dark:bg-[#34D399]'
                          : 'bg-primary'
                      }`}
                      style={{ width: `${item.averageAccuracy}%` }}
                    />
                    <span
                      aria-hidden="true"
                      style={{ left: `${targetAccuracy}%` }}
                      className="absolute top-0 bottom-0 w-0.5 bg-ink/40 dark:bg-white/60"
                    />
                  </div>
                  <p className="text-[11px] text-ink-secondary dark:text-text-muted-dark tabular-nums">
                    {item.count} {item.count === 1 ? 'prova' : 'provas'} • Melhor: {item.bestAccuracy}%
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* 5. Histórico Completo */}
      <section className="rounded-2xl p-5 sm:p-6 bg-surface-light dark:bg-card-dark border border-border-light dark:border-border-dark shadow-sm dark:shadow-card-dark space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-base font-bold text-ink dark:text-[#F5F5F7]">
              Histórico de Simulados e Provas
            </h3>
            <p className="text-xs text-ink-secondary dark:text-text-muted-dark tabular-nums">
              {sortedHistory.length} {sortedHistory.length === 1 ? 'avaliação registrada' : 'avaliações registradas'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => openNewModal()}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#FFF1F2] dark:bg-[#300809] border border-primary/25 text-xs font-bold text-primary-dark dark:text-primary-light hover:brightness-95"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">add</span>
            Nova
          </button>
        </div>

        {sortedHistory.length === 0 ? (
          <div className="rounded-xl p-8 text-center bg-surface-subtle/40 dark:bg-surface-dark border border-dashed border-border-light dark:border-border-dark">
            <p className="text-sm font-bold text-ink dark:text-[#F5F5F7]">
              Seu histórico está pronto para começar
            </p>
            <p className="text-xs text-ink-secondary dark:text-text-muted-dark mt-1">
              Registre sua primeira prova antiga ou simulado semanal para acompanhar sua evolução.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {sortedHistory.map((entry) => {
              const areaKeys = entry.areaBreakdown
                ? (Object.keys(entry.areaBreakdown) as MedcofArea[])
                : [];
              const reached = entry.accuracy >= targetAccuracy;
              return (
                <article
                  key={entry.id}
                  className="rounded-xl p-4 bg-surface-subtle/40 dark:bg-surface-dark border border-border-light dark:border-border-dark space-y-3"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider ${
                            entry.kind === 'simulado'
                              ? 'bg-[#FFF1F2] dark:bg-[#300809] text-primary-dark dark:text-primary-light'
                              : 'bg-surface-light dark:bg-card-dark border border-border-light dark:border-border-dark text-ink-secondary dark:text-text-secondary'
                          }`}
                        >
                          {entry.kind === 'simulado' ? 'Simulado' : 'Prova Antiga'}
                        </span>
                        <span className="text-[11px] font-semibold text-ink-secondary dark:text-text-muted-dark tabular-nums">
                          {formatDateBR(entry.date)}
                        </span>
                        {entry.durationMinutes && (
                          <span className="text-[11px] text-ink-secondary dark:text-text-muted-dark tabular-nums">
                            • {entry.durationMinutes} min
                          </span>
                        )}
                      </div>
                      <h4 className="font-display text-sm sm:text-base font-bold text-ink dark:text-[#F5F5F7] truncate">
                        {entry.title}
                      </h4>
                      <p className="text-xs text-ink-secondary dark:text-text-muted-dark">
                        {entry.institution}
                        {entry.year ? ` • ${entry.year}` : ''}
                      </p>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <div className="text-right tabular-nums">
                        <p
                          className={`font-display text-xl font-extrabold leading-none ${
                            reached
                              ? 'text-[#047857] dark:text-[#34D399]'
                              : 'text-primary-dark dark:text-primary-light'
                          }`}
                        >
                          {entry.accuracy}%
                        </p>
                        <p className="text-[11px] font-semibold text-ink-secondary dark:text-text-muted-dark mt-0.5">
                          {entry.correctAnswers}/{entry.totalQuestions} acertos
                        </p>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEditModal(entry)}
                          aria-label={`Editar ${entry.title}`}
                          className="p-2 rounded-lg text-ink-secondary dark:text-text-secondary hover:bg-surface-light dark:hover:bg-card-dark hover:text-ink dark:hover:text-white transition-colors"
                        >
                          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingExam(entry)}
                          aria-label={`Excluir ${entry.title}`}
                          className="p-2 rounded-lg text-ink-secondary dark:text-text-secondary hover:bg-[#FFF1F2] dark:hover:bg-[#300809] hover:text-primary-dark dark:hover:text-primary-light transition-colors"
                        >
                          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">delete</span>
                        </button>
                      </div>
                    </div>
                  </div>

                  {areaKeys.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-2 border-t border-border-light/70 dark:border-border-dark text-[11px] tabular-nums">
                      {areaKeys.map((area) => {
                        const score = entry.areaBreakdown![area]!;
                        const pct = Math.round((score.correct / score.total) * 100);
                        return (
                          <span
                            key={area}
                            className="px-2 py-0.5 rounded-md bg-surface-light dark:bg-card-dark border border-border-light dark:border-border-dark text-ink-secondary dark:text-text-secondary font-medium"
                          >
                            {area}: <strong className="text-ink dark:text-[#F5F5F7]">{score.correct}/{score.total}</strong> ({pct}%)
                          </span>
                        );
                      })}
                    </div>
                  )}

                  {entry.notes && (
                    <p className="text-xs italic text-ink-secondary dark:text-text-muted-dark">
                      “{entry.notes}”
                    </p>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      <MockExamModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        editingExam={editingExam}
        preset={modalPreset}
        targetAccuracy={targetAccuracy}
        onSaved={() => setExams(loadMockExams())}
      />

      <ModalBase
        isOpen={Boolean(deletingExam)}
        onClose={() => setDeletingExam(null)}
        title="Excluir registro?"
        maxWidthClass="max-w-sm"
      >
        <div className="p-6 space-y-4 text-center">
          <p className="text-sm text-ink-secondary dark:text-text-secondary">
            Deseja excluir <strong className="text-ink dark:text-[#F5F5F7]">{deletingExam?.title}</strong> do seu histórico de simulados?
          </p>
          <div className="flex gap-2 justify-end">
            <button
              type="button"
              onClick={() => setDeletingExam(null)}
              className="px-4 py-2 rounded-xl text-xs font-bold text-ink-secondary dark:text-text-secondary hover:bg-surface-subtle dark:hover:bg-surface-highlight"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={handleConfirmDelete}
              className="px-4 py-2 rounded-xl bg-primary hover:bg-primary-dark text-white text-xs font-bold"
            >
              Excluir
            </button>
          </div>
        </div>
      </ModalBase>
    </div>
  );
};
