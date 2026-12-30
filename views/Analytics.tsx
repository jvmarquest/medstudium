import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { View } from '../types';
import { Navbar, Header } from '../components/Layout';
import { PageLayout } from '../components/PageLayout';
import { ModalBase } from '../components/ModalBase';
import { supabase } from '../supabase';
import { useUser } from '../contexts/UserContext';
import { useAccess, Feature } from '../lib/planAccess';
import {
  computeAnalytics,
  type AnalyticsPeriod,
  type AnalyticsReviewRow,
  type AnalyticsThemeRow,
} from '../lib/analytics';
import {
  computeExamStrategy,
  loadExamStrategy,
  saveExamStrategy,
  type ExamId,
  type StudentThemeRow,
  type TargetAccuracy,
} from '../lib/examIntelligence';
import { PeriodFilterPills } from '../components/analytics/PeriodFilterPills';
import { AccuracyTrendChart } from '../components/analytics/AccuracyTrendChart';
import { ConsistencyHeatmap } from '../components/analytics/ConsistencyHeatmap';
import { SrsAndLoadSection } from '../components/analytics/SrsAndLoadSection';
import { AreaBreakdownCard } from '../components/analytics/AreaBreakdownCard';
import { FocusThemesCard } from '../components/analytics/FocusThemesCard';
import { MockExamsPanel } from '../components/exams/MockExamsPanel';
import type { AddMockExamInput } from '../lib/mockExams';
import { subscribeStudyStoreUpdates } from '../lib/studySyncBus';

type AnalyticsTab = 'temas' | 'simulados';

const parseAnalyticsTab = (search: string): AnalyticsTab => {
  const raw = new URLSearchParams(search).get('tab');
  return raw === 'simulados' ? 'simulados' : 'temas';
};

interface Props {
  onNavigate: (view: View, themeId?: string) => void;
  onHistory: () => void;
}

const Analytics: React.FC<Props> = ({ onNavigate, onHistory }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { session, profile, dataVersion } = useUser();
  const { canAccess } = useAccess();

  const [activeTab, setActiveTab] = useState<AnalyticsTab>(() => parseAnalyticsTab(location.search));
  const [incomingPreset, setIncomingPreset] = useState<Partial<AddMockExamInput> | null>(null);
  const [period, setPeriod] = useState<AnalyticsPeriod>('30d');
  const [strategyState, setStrategyState] = useState(() => loadExamStrategy());
  const targetAccuracy: TargetAccuracy = strategyState.targetAccuracy;
  const [rawThemes, setRawThemes] = useState<AnalyticsThemeRow[]>([]);
  const [rawReviews, setRawReviews] = useState<AnalyticsReviewRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showInfoModal, setShowInfoModal] = useState(false);

  useEffect(() => {
    setActiveTab(parseAnalyticsTab(location.search));
  }, [location.search]);

  useEffect(() => {
    const statePreset = (location.state as { mockExamPreset?: Partial<AddMockExamInput> } | null)
      ?.mockExamPreset;
    if (statePreset) {
      setIncomingPreset(statePreset);
      setActiveTab('simulados');
      navigate(`${location.pathname}?tab=simulados`, { replace: true, state: null });
      return;
    }

    const params = new URLSearchParams(location.search);
    const inst = params.get('institution');
    if (inst) {
      setIncomingPreset({
        kind: params.get('kind') === 'simulado' ? 'simulado' : 'prova_antiga',
        institution: inst,
        title: params.get('title') || undefined,
      });
      setActiveTab('simulados');
    }
  }, [location.state, location.search, location.pathname, navigate]);

  const handleTabChange = (nextTab: AnalyticsTab) => {
    setActiveTab(nextTab);
    navigate(`/desempenho?tab=${nextTab}`, { replace: true });
  };

  const handleChangeTarget = (nextTarget: TargetAccuracy) => {
    const saved = saveExamStrategy({ ...strategyState, targetAccuracy: nextTarget });
    setStrategyState(saved);
  };

  const fetchAnalytics = useCallback(async (userId: string) => {
    try {
      setLoading(true);
      setError(null);

      // Query simples sem join inner (seguro para Supabase online e Modo Local Admin)
      const { data: themesData, error: themesError } = await supabase
        .from('themes')
        .select(
          'id, nome, especialidade, grande_area, taxa_acerto, dificuldade, total_questoes, acertos, srs_level, proxima_revisao, ultima_revisao, created_at'
        )
        .eq('user_id', userId);

      if (themesError) throw themesError;

      const themesList: AnalyticsThemeRow[] = themesData || [];
      setRawThemes(themesList);

      const { data: reviewsData, error: reviewsError } = await supabase
        .from('reviews')
        .select('id, theme_id, data_prevista, data_realizada, taxa_acerto, dificuldade_resultante')
        .eq('user_id', userId)
        .not('data_realizada', 'is', null);

      if (reviewsError) throw reviewsError;
      setRawReviews((reviewsData || []) as AnalyticsReviewRow[]);
    } catch {
      setError('Não foi possível carregar suas estatísticas.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    setStrategyState(loadExamStrategy());
    return subscribeStudyStoreUpdates(() => {
      setStrategyState(loadExamStrategy());
    });
  }, [dataVersion]);

  useEffect(() => {
    const userId = session?.user?.id;
    if (userId) {
      fetchAnalytics(userId);
      return;
    }

    supabase.auth.getSession().then(({ data: { session: currentSession } }) => {
      if (currentSession?.user?.id) {
        fetchAnalytics(currentSession.user.id);
      } else {
        setLoading(false);
      }
    });
  }, [session?.user?.id, dataVersion, fetchAnalytics]);

  const summary = useMemo(
    () =>
      computeAnalytics({
        themes: rawThemes,
        reviews: rawReviews,
        preferredAreas: profile?.especialidades || [],
        targetDaysPerWeek: profile?.dias_disponiveis_semana || 5,
        period,
        targetAccuracy,
      }),
    [rawThemes, rawReviews, profile?.especialidades, profile?.dias_disponiveis_semana, period, targetAccuracy]
  );

  const examSummary = useMemo(
    () =>
      computeExamStrategy({
        themes: rawThemes as StudentThemeRow[],
        selectedExams: strategyState.selectedExams,
        currentBlock: strategyState.currentBlock,
        completedLessonIds: strategyState.completedLessonIds,
        lessonThemeLinks: strategyState.lessonThemeLinks,
        targetAccuracy,
      }),
    [rawThemes, strategyState, targetAccuracy]
  );

  // Gate de recurso Premium (preservado)
  if (!loading && !canAccess(Feature.ADVANCED_ANALYTICS)) {
    return (
      <PageLayout
        activeView={View.ANALYTICS}
        onNavigate={onNavigate}
        header={
          <Header
            title="Estatísticas"
            subtitle="Recurso Premium"
            onCalendar={() => onNavigate(View.PLAN)}
            onHistory={onHistory}
          />
        }
        bottomNav={<Navbar currentView={View.ANALYTICS} onNavigate={onNavigate} />}
      >
        <div className="flex flex-col items-center justify-center p-8 text-center bg-surface-light dark:bg-card-dark m-4 sm:mx-auto sm:max-w-lg rounded-3xl shadow-xl dark:shadow-card-dark border border-border-light dark:border-border-dark">
          <div className="size-20 bg-[#FFF1F2] dark:bg-[#300809] rounded-full flex items-center justify-center mb-6 border border-primary/20">
            <span className="material-symbols-outlined text-4xl text-primary-dark dark:text-primary-light" aria-hidden="true">
              lock
            </span>
          </div>
          <h2 className="font-display text-2xl font-bold text-ink dark:text-[#F5F5F7] mb-2">
            Estatísticas Avançadas
          </h2>
          <p className="text-ink-secondary dark:text-text-secondary mb-8 max-w-sm text-sm leading-relaxed">
            Desbloqueie evolução temporal, mapa de constância, distribuição SRS e priorização de temas com o plano Premium.
          </p>
          <button
            type="button"
            onClick={() => onNavigate(View.PREMIUM)}
            className="bg-primary hover:bg-primary-dark text-white font-display font-bold py-3 px-8 rounded-full transition-all shadow-glow-primary"
          >
            Desbloquear Premium
          </button>
        </div>
      </PageLayout>
    );
  }

  const { kpis } = summary;
  const heroAcc = kpis.generalAccuracy;
  const heroBadgeColor =
    heroAcc === null
      ? 'bg-white/10 text-[#B4B6C0]'
      : heroAcc >= targetAccuracy
        ? 'bg-[#059669]/20 text-[#34D399]'
        : heroAcc >= 60
          ? 'bg-[#D97706]/20 text-[#FBBF24]'
          : 'bg-primary/25 text-[#FF5C6C]';
  const heroBarColor =
    heroAcc === null
      ? 'bg-white/25'
      : heroAcc >= targetAccuracy
        ? 'bg-[#34D399]'
        : heroAcc >= 60
          ? 'bg-[#FBBF24]'
          : 'bg-primary';

  return (
    <PageLayout
      activeView={View.ANALYTICS}
      onNavigate={onNavigate}
      header={
        <div className="flex flex-col">
          <Header
            title="Desempenho"
            subtitle="Seu progresso"
            onHistory={onHistory}
            onCalendar={() => onNavigate(View.PLAN)}
            onInfo={() => setShowInfoModal(true)}
          />
          <div
            role="tablist"
            aria-label="Seções de desempenho"
            className="border-b border-border-light dark:border-border-dark bg-surface-light/90 dark:bg-background-dark/90"
          >
            <div className="flex items-center justify-between gap-3 px-4 sm:px-6 lg:px-8 py-3 overflow-x-auto no-scrollbar max-w-[1440px] mx-auto w-full">
            <div className="flex gap-2">
              {[
                { id: 'temas' as const, label: 'Temas & Revisões' },
                { id: 'simulados' as const, label: 'Simulados & Provas' },
              ].map((tab) => {
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => handleTabChange(tab.id)}
                    className={`rounded-full px-4 py-2 text-xs font-bold whitespace-nowrap border transition-all shrink-0 ${
                      isActive
                        ? 'bg-primary text-white border-primary shadow-glow-primary'
                        : 'bg-surface-subtle dark:bg-surface-highlight text-ink-secondary dark:text-text-secondary border-border-light dark:border-border-dark hover:border-border-dark-strong'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
            <div
              role="group"
              aria-label="Meta de acerto"
              className="hidden sm:inline-flex items-center gap-1 p-1 rounded-full bg-surface-subtle dark:bg-surface-highlight border border-border-light dark:border-border-dark shrink-0"
            >
              <span className="text-[11px] font-bold text-ink-secondary dark:text-text-muted-dark px-2">
                Meta:
              </span>
              {([80, 90] as TargetAccuracy[]).map((goal) => (
                <button
                  key={goal}
                  type="button"
                  aria-pressed={targetAccuracy === goal}
                  onClick={() => handleChangeTarget(goal)}
                  className={`px-3 py-1 rounded-full text-xs font-bold tabular-nums transition-colors ${
                    targetAccuracy === goal
                      ? 'bg-primary text-white shadow-sm'
                      : 'text-ink-secondary dark:text-text-secondary hover:text-ink dark:hover:text-white'
                  }`}
                >
                  {goal}%
                </button>
              ))}
            </div>
            </div>
          </div>
        </div>
      }
      bottomNav={<Navbar currentView={View.ANALYTICS} onNavigate={onNavigate} />}
    >
      <main className="flex flex-col gap-6 px-4 sm:px-6 lg:px-8 py-6 pb-10 w-full max-w-[1440px] mx-auto">
        {activeTab === 'simulados' ? (
          <MockExamsPanel
            selectedExams={strategyState.selectedExams}
            targetAccuracy={targetAccuracy}
            initialPreset={incomingPreset}
            onPresetConsumed={() => setIncomingPreset(null)}
          />
        ) : loading ? (
          <div className="flex flex-col gap-6 animate-pulse" aria-label="Carregando estatísticas">
            <div className="flex gap-2">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-8 w-20 rounded-full bg-surface-subtle dark:bg-surface-highlight" />
              ))}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-32 rounded-2xl bg-surface-subtle dark:bg-card-dark border border-border-light dark:border-border-dark" />
              ))}
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-7 h-72 rounded-2xl bg-surface-subtle dark:bg-card-dark border border-border-light dark:border-border-dark" />
              <div className="lg:col-span-5 h-72 rounded-2xl bg-surface-subtle dark:bg-card-dark border border-border-light dark:border-border-dark" />
            </div>
          </div>
        ) : error ? (
          <div
            role="alert"
            className="rounded-2xl bg-[#FFF1F2] dark:bg-[#300809]/60 p-6 border border-primary/30 text-center space-y-3"
          >
            <span className="material-symbols-outlined text-primary-dark dark:text-primary-light text-4xl" aria-hidden="true">
              error
            </span>
            <p className="text-ink dark:text-[#F5F5F7] font-bold text-sm">{error}</p>
            <button
              type="button"
              onClick={() => session?.user?.id && fetchAnalytics(session.user.id)}
              className="px-5 py-2.5 rounded-full bg-primary hover:bg-primary-dark text-white text-xs font-bold transition-colors shadow-glow-primary"
            >
              Tentar novamente
            </button>
          </div>
        ) : !summary.hasAnyData ? (
          <div className="bg-surface-light dark:bg-card-dark border border-dashed border-border-light dark:border-border-dark rounded-3xl p-8 sm:p-12 text-center max-w-xl mx-auto my-6">
            <div className="size-16 mx-auto mb-5 rounded-2xl bg-[#FFF1F2] dark:bg-[#300809] border border-primary/20 flex items-center justify-center text-primary-dark dark:text-primary-light">
              <span className="material-symbols-outlined text-3xl" aria-hidden="true">
                analytics
              </span>
            </div>
            <h2 className="font-display text-xl sm:text-2xl font-extrabold text-ink dark:text-[#F5F5F7] mb-2">
              Suas estatísticas começam aqui
            </h2>
            <p className="text-sm text-ink-secondary dark:text-text-secondary mb-6 leading-relaxed">
              Cadastre seu primeiro tema para acompanhar curva de evolução, constância semanal, domínio SRS e previsão de revisões.
            </p>
            <button
              type="button"
              onClick={() => onNavigate(View.ADD_THEME)}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-primary hover:bg-primary-dark text-white font-display font-bold text-sm shadow-glow-primary transition-all"
            >
              <span className="material-symbols-outlined text-lg" aria-hidden="true">add</span>
              Adicionar primeiro tema
            </button>
          </div>
        ) : (
          <>
            {/* Filtro de Período + Meta de Acerto (80% / 90%) */}
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
              <div className="flex-1">
                <PeriodFilterPills
                  value={period}
                  onChange={setPeriod}
                  startDate={summary.periodStartDate}
                  endDate={summary.periodEndDate}
                />
              </div>
              <div
                role="group"
                aria-label="Meta de acerto"
                className="inline-flex sm:hidden items-center gap-1 p-1 rounded-full bg-surface-subtle dark:bg-surface-highlight border border-border-light dark:border-border-dark self-start"
              >
                <span className="text-[11px] font-bold text-ink-secondary dark:text-text-muted-dark px-2">
                  Meta:
                </span>
                {([80, 90] as TargetAccuracy[]).map((goal) => (
                  <button
                    key={goal}
                    type="button"
                    aria-pressed={targetAccuracy === goal}
                    onClick={() => handleChangeTarget(goal)}
                    className={`px-3 py-1 rounded-full text-xs font-bold tabular-nums transition-colors ${
                      targetAccuracy === goal
                        ? 'bg-primary text-white shadow-sm'
                        : 'text-ink-secondary dark:text-text-secondary hover:text-ink dark:hover:text-white'
                    }`}
                  >
                    {goal}%
                  </button>
                ))}
              </div>
            </div>

            {/* Grid de KPIs */}
            <section
              aria-label="Indicadores principais"
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
            >
              {/* Hero Card: Precisão Geral (Obsidian + Vinho MedCof) */}
              <div className="relative overflow-hidden rounded-2xl p-5 bg-gradient-to-br from-[#1C1D21] via-[#2A0A0E] to-[#300809] border border-primary/30 shadow-card-dark text-[#F5F5F7] flex flex-col justify-between gap-4">
                <div
                  aria-hidden="true"
                  className="absolute -top-12 -right-12 size-36 rounded-full bg-primary/20 blur-2xl pointer-events-none"
                />
                <div className="relative z-10">
                  <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#B4B6C0] mb-1.5">
                    Precisão Geral
                  </p>
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-display text-4xl font-extrabold tabular-nums">
                      {heroAcc !== null ? `${heroAcc}%` : '---'}
                    </span>
                    <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold tabular-nums ${heroBadgeColor}`}>
                      {heroAcc === null
                        ? 'Sem questões'
                        : kpis.accuracyDelta !== null
                          ? `${kpis.accuracyDelta >= 0 ? '+' : ''}${kpis.accuracyDelta} pts`
                          : heroAcc >= targetAccuracy
                            ? 'Na meta'
                            : heroAcc >= 60
                              ? 'Evoluindo'
                              : 'Atenção'}
                    </span>
                  </div>
                </div>
                <div className="relative z-10 space-y-1.5">
                  <div className="relative h-1.5 w-full rounded-full bg-white/15 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-700 ${heroBarColor}`}
                      style={{ width: `${heroAcc ?? 0}%` }}
                    />
                    <span
                      aria-hidden="true"
                      title={`Meta ${targetAccuracy}%`}
                      style={{ left: `${targetAccuracy}%` }}
                      className="absolute top-0 bottom-0 w-0.5 bg-white/75"
                    />
                  </div>
                  <p className="text-[11px] text-[#B4B6C0] tabular-nums">
                    {kpis.totalQuestions > 0
                      ? `${kpis.totalCorrect}/${kpis.totalQuestions} acertos acumulados • Meta ${targetAccuracy}%`
                      : 'Registre questões para medir precisão'}
                  </p>
                </div>
              </div>

              {/* Questões Resolvidas */}
              <div className="rounded-2xl p-5 bg-surface-light dark:bg-card-dark border border-border-light dark:border-border-dark shadow-sm dark:shadow-card-dark flex flex-col justify-between gap-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-ink-secondary dark:text-text-muted-dark">
                    Questões
                  </p>
                  <span className="material-symbols-outlined text-primary-dark dark:text-primary-light text-xl" aria-hidden="true">
                    format_list_numbered
                  </span>
                </div>
                <div>
                  <p className="font-display text-3xl font-extrabold tabular-nums text-ink dark:text-[#F5F5F7]">
                    {kpis.totalQuestions}
                  </p>
                  <p className="text-xs text-ink-secondary dark:text-text-muted-dark mt-1">
                    Acumulado em {kpis.totalThemes} {kpis.totalThemes === 1 ? 'tema' : 'temas'}
                  </p>
                </div>
              </div>

              {/* Revisões no Período */}
              <div className="rounded-2xl p-5 bg-surface-light dark:bg-card-dark border border-border-light dark:border-border-dark shadow-sm dark:shadow-card-dark flex flex-col justify-between gap-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-ink-secondary dark:text-text-muted-dark">
                    Revisões
                  </p>
                  <span className="material-symbols-outlined text-primary-dark dark:text-primary-light text-xl" aria-hidden="true">
                    task_alt
                  </span>
                </div>
                <div>
                  <p className="font-display text-3xl font-extrabold tabular-nums text-ink dark:text-[#F5F5F7]">
                    {kpis.reviewsCompleted}
                  </p>
                  <p className="text-xs text-ink-secondary dark:text-text-muted-dark mt-1 tabular-nums">
                    {kpis.onTimeRate !== null
                      ? `${kpis.onTimeRate}% no prazo`
                      : kpis.averageReviewAccuracy !== null
                        ? `Média ${kpis.averageReviewAccuracy}% nas revisões`
                        : 'No período selecionado'}
                  </p>
                </div>
              </div>

              {/* Constância & Domínio (sem punição) */}
              <div className="rounded-2xl p-5 bg-surface-light dark:bg-card-dark border border-border-light dark:border-border-dark shadow-sm dark:shadow-card-dark flex flex-col justify-between gap-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-ink-secondary dark:text-text-muted-dark">
                    Constância
                  </p>
                  <span className="material-symbols-outlined text-primary-dark dark:text-primary-light text-xl" aria-hidden="true">
                    calendar_check
                  </span>
                </div>
                <div>
                  <p className="font-display text-3xl font-extrabold tabular-nums text-ink dark:text-[#F5F5F7]">
                    {kpis.activeDaysLast7}/{kpis.weeklyTarget}
                    <span className="text-sm font-semibold text-ink-secondary dark:text-text-muted-dark ml-1">
                      dias
                    </span>
                  </p>
                  <div className="flex flex-wrap items-center gap-1.5 mt-1.5 text-[11px] font-semibold tabular-nums">
                    <span className="px-2 py-0.5 rounded-full bg-[#ECFDF5] dark:bg-[#0B2922] text-[#047857] dark:text-[#34D399]">
                      {kpis.masteredCount} dominados
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-[#FFF1F2] dark:bg-[#300809] text-primary-dark dark:text-primary-light">
                      {kpis.overdueCount} atrasados
                    </span>
                  </div>
                </div>
              </div>
            </section>

            {/* Resumo compacto Prontidão Bancas MG */}
            <section className="rounded-2xl p-5 bg-surface-light dark:bg-card-dark border border-border-light dark:border-border-dark shadow-sm dark:shadow-card-dark space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-base font-bold text-ink dark:text-[#F5F5F7]">
                    Prontidão Bancas MG (SCMBH • FELUMA • PSU-MG)
                  </h3>
                  <p className="text-xs text-ink-secondary dark:text-text-muted-dark tabular-nums">
                    {examSummary.sTierTotal - examSummary.sTierCovered} temas de Alta Prevalência pendentes de cobertura
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('/plano?tab=raiox')}
                  className="text-xs font-bold text-primary-dark dark:text-primary-light hover:underline inline-flex items-center gap-1"
                >
                  <span>Ver Bancas MG</span>
                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">arrow_forward</span>
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {(['SCMBH', 'FELUMA', 'PSU-MG'] as ExamId[]).map((examId) => {
                  const pct = examSummary.readinessByExam[examId] ?? 0;
                  return (
                    <div
                      key={examId}
                      className="rounded-xl p-3 bg-surface-subtle/60 dark:bg-surface-dark border border-border-light/70 dark:border-border-dark space-y-2"
                    >
                      <div className="flex items-center justify-between text-xs font-bold tabular-nums">
                        <span className="text-ink dark:text-[#F5F5F7]">{examId}</span>
                        <span className="text-primary-dark dark:text-primary-light">{pct}%</span>
                      </div>
                      <div className="relative h-2 w-full rounded-full bg-surface-light dark:bg-card-dark overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${
                            pct >= targetAccuracy ? 'bg-[#059669] dark:bg-[#34D399]' : 'bg-primary'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                        <span
                          aria-hidden="true"
                          style={{ left: `${targetAccuracy}%` }}
                          className="absolute top-0 bottom-0 w-0.5 bg-ink/40 dark:bg-white/60"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Evolução de Acertos + Heatmap 12 semanas */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-7">
                <AccuracyTrendChart
                  points={summary.accuracySeries}
                  granularity={summary.accuracySeriesGranularity}
                  targetAccuracy={targetAccuracy}
                />
              </div>
              <div className="lg:col-span-5">
                <ConsistencyHeatmap heatmap={summary.heatmap} />
              </div>
            </div>

            {/* Distribuição SRS + Previsão de Carga 7 dias */}
            <SrsAndLoadSection
              srsDistribution={summary.srsDistribution}
              totalThemes={kpis.totalThemes}
              upcomingLoad={summary.upcomingLoad}
            />

            {/* Desempenho & Esforço Unificado por Grande Área */}
            <AreaBreakdownCard
              items={summary.areaBreakdown}
              targetAccuracy={targetAccuracy}
            />

            {/* Temas de Foco clicáveis */}
            <FocusThemesCard
              themes={summary.focusThemes}
              onSelectTheme={(themeId) => onNavigate(View.THEME_DETAILS, themeId)}
              onViewPlan={() => onNavigate(View.PLAN)}
            />
          </>
        )}
      </main>

      {/* Modal Sobre as Estatísticas (ModalBase acessível) */}
      <ModalBase
        isOpen={showInfoModal}
        onClose={() => setShowInfoModal(false)}
        title="Sobre as Estatísticas"
        maxWidthClass="max-w-md"
      >
        <div className="p-6 space-y-5 text-sm text-ink-secondary dark:text-text-secondary leading-relaxed">
          <p>
            Esta área consolida seu histórico real de temas e revisões para apoiar decisões de estudo mais eficientes até a prova.
          </p>

          <div className="space-y-4">
            <div>
              <h4 className="font-bold text-ink dark:text-[#F5F5F7] mb-1">Precisão Geral e Meta 80%</h4>
              <p className="text-xs">
                Total de acertos dividido pelo total acumulado de questões nos seus temas. O marcador de 80% serve como referência prática de alta retenção.
              </p>
            </div>
            <div>
              <h4 className="font-bold text-ink dark:text-[#F5F5F7] mb-1">Período vs. Acumulado</h4>
              <p className="text-xs">
                Os filtros (7d, 30d, 90d, Tudo) ajustam a curva de evolução, o total de revisões e a taxa no prazo. Totais de questões e distribuição SRS representam o estado atual acumulado dos temas.
              </p>
            </div>
            <div>
              <h4 className="font-bold text-ink dark:text-[#F5F5F7] mb-1">Mapa de Constância (12 semanas)</h4>
              <p className="text-xs">
                Mostra a frequência diária de revisões concluídas (escala: 0, 1–2, 3–5 e 6+ revisões/dia). A constância semanal usa sua meta sem punição por dias de folga ou plantão.
              </p>
            </div>
            <div>
              <h4 className="font-bold text-ink dark:text-[#F5F5F7] mb-1">Domínio SRS &amp; Previsão 7 dias</h4>
              <p className="text-xs">
                Cada tema entra em exatamente um estágio (Atrasados, Aprendizado, Consolidados ou Dominados). A previsão de carga soma o que vence nos próximos 7 dias e destaca o volume acumulado atrasado.
              </p>
            </div>
            <div>
              <h4 className="font-bold text-ink dark:text-[#F5F5F7] mb-1">Temas de Foco</h4>
              <p className="text-xs">
                Ordenados de forma determinística por atraso, dificuldade, acerto abaixo da média e volume. Clique em qualquer card para abrir o tema e revisar.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowInfoModal(false)}
            className="w-full py-3 rounded-xl font-display font-bold text-white bg-primary hover:bg-primary-dark transition-colors shadow-glow-primary"
          >
            Entendi
          </button>
        </div>
      </ModalBase>
    </PageLayout>
  );
};

export default Analytics;
