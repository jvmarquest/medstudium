import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { View } from '../types';
import { Navbar, Header } from '../components/Layout';
import { PageLayout } from '../components/PageLayout';
import { supabase } from '../supabase';
import { useUser } from '../contexts/UserContext';
import {
  loadExamStrategy,
  resolveExamCalendar,
  type EvaluatedLesson,
  type PrevalenceLevel,
  type StudentThemeRow,
} from '../lib/examIntelligence';
import { MEDCOF_TOTAL_BLOCKS } from '../lib/medcofSchedule';
import {
  buildDailyStudyMission,
  computeQuestionsDoneToday,
  getSkippedLessonIdsToday,
  skipLessonForToday,
} from '../lib/guidedStudy';
import { GuidedStudyModal } from '../components/strategy/GuidedStudyModal';
import { PrevalenceBadge } from '../components/strategy/PrevalenceBadge';
import { MockExamModal } from '../components/exams/MockExamModal';
import { useToast } from '../components/Toast';
import {
  computeMockExamStats,
  loadMockExams,
  type AddMockExamInput,
  type MockExamEntry,
} from '../lib/mockExams';
import { subscribeStudyStoreUpdates } from '../lib/studySyncBus';

interface Props {
  onNavigate: (view: View, themeId?: string) => void;
  onHistory: () => void;
}

const EXAM_CHIP_STYLES: Record<PrevalenceLevel, string> = {
  alta: 'bg-[#FFF1F2] dark:bg-[#300809] text-primary-dark dark:text-primary-light border-primary/30',
  media: 'bg-[#FFFBEB] dark:bg-[#2D2008] text-[#B45309] dark:text-[#FBBF24] border-[#D97706]/30',
  baixa: 'bg-surface-subtle dark:bg-surface-highlight text-ink-secondary dark:text-text-secondary border-border-light dark:border-border-dark',
  irrelevante: 'bg-transparent text-ink-secondary/80 dark:text-text-muted-dark border-dashed border-border-light dark:border-border-dark',
};

const Dashboard: React.FC<Props> = ({ onNavigate, onHistory }) => {
  const navigate = useNavigate();
  const { profile, session, dataVersion, refreshUserData } = useUser();
  const { showToast } = useToast();

  const [allStudentThemes, setAllStudentThemes] = useState<StudentThemeRow[]>([]);
  const [questionsDoneToday, setQuestionsDoneToday] = useState(0);
  const [weeklyDays, setWeeklyDays] = useState(5);
  const [loadingThemes, setLoadingThemes] = useState(true);

  const [loadStatus, setLoadStatus] = useState({ label: 'Nenhuma', percentage: 0 });
  const [userName, setUserName] = useState('Doutor(a)');
  const [greeting, setGreeting] = useState('Olá,');

  const [strategyState, setStrategyState] = useState(() => loadExamStrategy());
  const [skippedIds, setSkippedIds] = useState<string[]>(() => getSkippedLessonIdsToday());
  const [guidedLesson, setGuidedLesson] = useState<EvaluatedLesson | null>(null);
  const [mockExams, setMockExams] = useState<MockExamEntry[]>(() => loadMockExams());
  const [mockModalOpen, setMockModalOpen] = useState(false);
  const [mockPreset, setMockPreset] = useState<Partial<AddMockExamInput> | null>(null);

  const updateGreeting = () => {
    const hour = new Date().getHours();
    if (hour >= 5 && hour < 12) setGreeting('Bom dia,');
    else if (hour >= 12 && hour < 18) setGreeting('Boa tarde,');
    else setGreeting('Boa noite,');
  };

  useEffect(() => {
    const syncStores = () => {
      setStrategyState(loadExamStrategy());
      setSkippedIds(getSkippedLessonIdsToday());
      setMockExams(loadMockExams());
    };
    syncStores();
    return subscribeStudyStoreUpdates(syncStores);
  }, [dataVersion]);

  useEffect(() => {
    const fetchData = async () => {
      setLoadingThemes(true);
      try {
        const formatName = (fullName: string, gender: string | null) => {
          const cleanName = fullName.replace(/^(Dr\.|Dra\.|Mr\.|Mrs\.|Ms\.)\s+/i, '').trim();
          const parts = cleanName.split(/\s+/);
          const prefix = gender === 'F' ? 'Dra.' : 'Dr.';
          if (parts.length === 0 || (parts.length === 1 && parts[0] === '')) return prefix;
          if (parts.length >= 2) return `${prefix} ${parts[0]} ${parts[1]}`;
          return `${prefix} ${parts[0]}`;
        };

        let finalName = 'Dr.(a)';
        const gender = profile?.sexo || null;
        if (profile?.nome) finalName = formatName(profile.nome, gender);
        else if (session?.user?.user_metadata?.full_name) {
          finalName = formatName(session.user.user_metadata.full_name, gender);
        } else if (session?.user?.user_metadata?.name) {
          finalName = formatName(session.user.user_metadata.name, gender);
        }
        setUserName(finalName);

        if (!session?.user) return;

        const daysPerWeek = profile?.dias_disponiveis_semana || 5;
        setWeeklyDays(daysPerWeek);

        const localStartOfDay = new Date();
        localStartOfDay.setHours(0, 0, 0, 0);
        const startOfDayISO = localStartOfDay.toISOString();
        const localDate = new Date();
        localDate.setMinutes(localDate.getMinutes() - localDate.getTimezoneOffset());
        const todayStr = localDate.toISOString().split('T')[0];

        const [{ data, error: themesError }, { data: todayReviewsData }] = await Promise.all([
          supabase.from('themes').select('*').eq('user_id', session.user.id),
          supabase
            .from('theme_reviews')
            .select('theme_id, total_questions, created_at')
            .eq('user_id', session.user.id)
            .gte('created_at', startOfDayISO),
        ]);

        if (themesError) {
          showToast('Não foi possível carregar seus temas agora. Tente novamente.', 'error');
          return;
        }

        const rows = (data || []) as StudentThemeRow[];
        setAllStudentThemes(rows);
        setQuestionsDoneToday(
          computeQuestionsDoneToday(rows, (todayReviewsData || []) as any[], todayStr)
        );

        const dueTodayData = rows.filter(
          (t) => t.proxima_revisao && t.proxima_revisao <= todayStr
        );

        let totalWeight = 0;
        dueTodayData.forEach((t) => {
          if (t.dificuldade === 'Fácil') totalWeight += 1;
          else if (t.dificuldade === 'Médio') totalWeight += 2;
          else totalWeight += 3;
        });

        const dailyCapacity = Math.max(1, daysPerWeek * 3);
        const percentage = Math.round((totalWeight / dailyCapacity) * 100);
        let label = 'Baixa';
        if (totalWeight === 0) label = 'Nenhuma';
        else if (totalWeight >= 7) label = 'Alta';
        else if (totalWeight >= 4) label = 'Média';
        setLoadStatus({ label, percentage: Math.min(percentage, 100) });
      } finally {
        setLoadingThemes(false);
      }
    };

    setStrategyState(loadExamStrategy());
    setSkippedIds(getSkippedLessonIdsToday());
    setMockExams(loadMockExams());
    fetchData();
    updateGreeting();
  }, [profile, session, dataVersion]);

  const resolvedCalendar = useMemo(
    () => resolveExamCalendar(strategyState.selectedExams),
    [strategyState.selectedExams]
  );
  const primaryExam = resolvedCalendar.primaryExam;
  const effectiveExamDate = resolvedCalendar.primaryExamDate;

  const mission = useMemo(
    () =>
      buildDailyStudyMission({
        themes: allStudentThemes,
        strategyState,
        weeklyDays,
        skippedLessonIds: skippedIds,
        dailyQuestionGoal: strategyState.dailyQuestionGoal,
        questionsDoneToday,
      }),
    [allStudentThemes, strategyState, weeklyDays, skippedIds, questionsDoneToday]
  );

  const primary = mission.primaryAction;
  const targetAccuracy = mission.progress.targetAccuracy;
  const summary = mission.strategySummary;
  const mockStats = useMemo(
    () =>
      computeMockExamStats({
        exams: mockExams,
        selectedExams: strategyState.selectedExams,
        targetAccuracy,
      }),
    [mockExams, strategyState.selectedExams, targetAccuracy]
  );
  const nextMockSuggestion = mockStats.nextSuggestions[0] ?? null;
  const schedulePercent =
    summary.totalLessonsCount > 0
      ? Math.round((summary.completedLessonsCount / summary.totalLessonsCount) * 100)
      : 0;
  const newLessonsToday = mission.recommendedNewLessons;
  const reviewsToday = mission.dueReviews;
  const dailyQuestionGoal = mission.progress.dailyQuestionGoal;
  const plannedReviewQuestions = mission.progress.plannedReviewQuestions;
  const plannedNewQuestions = mission.progress.plannedNewQuestions;
  const remainingQuestionsToGoal = mission.progress.remainingQuestionsToGoal;
  const dailyGoalPercent = mission.progress.dailyGoalPercent;
  const dailyGoalReached = mission.progress.dailyGoalReached;

  const handlePrimaryAction = () => {
    if (!primary) {
      navigate('/plano?tab=rota');
      return;
    }
    if (primary.kind === 'new_lesson') {
      setGuidedLesson(primary.lesson);
    } else {
      onNavigate(View.THEME_DETAILS, primary.review.themeId);
    }
  };

  const handleSkipSuggestion = (lessonId: string) => {
    const nextSkipped = skipLessonForToday(lessonId);
    setSkippedIds(nextSkipped);
    showToast('Sugestão trocada por outra aula prioritária.', 'info');
  };

  const handleOpenWeekMockModal = () => {
    setMockPreset(
      nextMockSuggestion
        ? {
            kind: nextMockSuggestion.kind,
            institution: nextMockSuggestion.institution,
            examId: nextMockSuggestion.examId,
            year: nextMockSuggestion.year,
            title: nextMockSuggestion.title,
            totalQuestions: nextMockSuggestion.suggestedQuestions,
          }
        : null
    );
    setMockModalOpen(true);
  };

  const header = (
    <Header
      title={`${greeting} ${userName}`}
      subtitle={`Rota ${targetAccuracy}% • ${strategyState.selectedExams.join(' / ')}`}
      onHistory={onHistory}
      onCalendar={() => navigate('/plano?tab=rota')}
      actions={
        <div className="hidden sm:flex items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate(View.FOCUS)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-border-light dark:border-border-dark bg-surface-subtle/60 dark:bg-surface-highlight/60 hover:border-primary/40 text-xs font-bold text-ink dark:text-[#F5F5F7] transition-colors"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              timer
            </span>
            <span>Modo Foco</span>
          </button>
          <button
            type="button"
            onClick={handleOpenWeekMockModal}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-primary hover:bg-primary-dark text-white text-xs font-bold shadow-glow-primary transition-colors"
          >
            <span className="material-symbols-outlined text-[17px]" aria-hidden="true">
              add
            </span>
            <span>Simulado</span>
          </button>
        </div>
      }
    />
  );

  return (
    <PageLayout
      header={header}
      activeView={View.DASHBOARD}
      onNavigate={onNavigate}
      bottomNav={<Navbar currentView={View.DASHBOARD} onNavigate={onNavigate} />}
    >
      <div className="flex flex-col gap-6 p-4 sm:p-6 lg:p-8 max-w-[1440px] mx-auto w-full pb-10">
        {/* LINHA 1: Faixa de 4 KPIs Desktop */}
        <section
          aria-label="Resumo rápido das provas e do dia"
          className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4"
        >
          {/* KPI 1: Próxima Prova */}
          <button
            type="button"
            onClick={() => onNavigate(View.SETTINGS)}
            className="text-left rounded-2xl p-4 sm:p-5 bg-surface-light dark:bg-card-dark border border-border-light dark:border-border-dark hover:border-primary/40 shadow-sm dark:shadow-card-dark transition-colors space-y-2"
            title="Alterar provas-alvo em Ajustes"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-ink-secondary dark:text-text-muted-dark uppercase tracking-wider">
                Próxima Prova
              </span>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                  primaryExam.status === 'projected'
                    ? 'bg-[#FFFBEB] dark:bg-[#2D2008] text-[#B45309] dark:text-[#FBBF24]'
                    : 'bg-[#ECFDF5] dark:bg-[#0B2922] text-[#047857] dark:text-[#34D399]'
                }`}
              >
                {primaryExam.status === 'projected' ? 'Previsão' : 'Oficial'}
              </span>
            </div>
            <p className="font-display text-2xl font-extrabold text-ink dark:text-[#F5F5F7] tabular-nums leading-none">
              Faltam {primaryExam.daysRemaining}d
            </p>
            <p className="text-xs font-semibold text-primary-dark dark:text-primary-light tabular-nums">
              {primaryExam.examId} •{' '}
              {new Date(`${effectiveExamDate}T00:00:00`).toLocaleDateString('pt-BR')}
            </p>
            {resolvedCalendar.exams.filter((e) => e.examId !== primaryExam.examId).length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-0.5">
                {resolvedCalendar.exams
                  .filter((e) => e.examId !== primaryExam.examId)
                  .map((entry) => (
                    <span
                      key={entry.examId}
                      className="inline-flex items-center px-2 py-0.5 rounded-md bg-surface-subtle dark:bg-surface-highlight border border-border-light/70 dark:border-border-dark text-[10px] font-semibold text-ink-secondary dark:text-text-secondary tabular-nums"
                    >
                      {entry.examId}{' '}
                      {new Date(`${entry.effectiveDate}T00:00:00`).toLocaleDateString('pt-BR', {
                        day: '2-digit',
                        month: '2-digit',
                        year: '2-digit',
                      })}
                    </span>
                  ))}
              </div>
            )}
          </button>

          {/* KPI 2: Cronograma MedCof */}
          <button
            type="button"
            onClick={() => navigate('/plano?tab=cronograma')}
            className="text-left rounded-2xl p-4 sm:p-5 bg-surface-light dark:bg-card-dark border border-border-light dark:border-border-dark hover:border-primary/40 shadow-sm dark:shadow-card-dark transition-colors space-y-2.5"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-ink-secondary dark:text-text-muted-dark uppercase tracking-wider">
                Cronograma MedCof
              </span>
              <span className="text-xs font-bold text-ink-secondary dark:text-text-secondary tabular-nums">
                Bloco {summary.currentBlock}/{MEDCOF_TOTAL_BLOCKS}
              </span>
            </div>
            <p className="font-display text-2xl font-extrabold text-ink dark:text-[#F5F5F7] tabular-nums leading-none">
              {schedulePercent}%
            </p>
            <div className="h-2 w-full rounded-full bg-surface-subtle dark:bg-surface-highlight overflow-hidden">
              <div
                className="h-full rounded-full bg-primary transition-all duration-500"
                style={{ width: `${schedulePercent}%` }}
              />
            </div>
            <p className="text-xs text-ink-secondary dark:text-text-muted-dark tabular-nums">
              {summary.completedLessonsCount}/{summary.totalLessonsCount} aulas concluídas
            </p>
          </button>

          {/* KPI 3: Prontidão Meta 90% */}
          <div className="rounded-2xl p-4 sm:p-5 bg-surface-light dark:bg-card-dark border border-border-light dark:border-border-dark shadow-sm dark:shadow-card-dark flex flex-col justify-between gap-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-ink-secondary dark:text-text-muted-dark uppercase tracking-wider">
                Prontidão Meta {targetAccuracy}%
              </span>
              <span className="material-symbols-outlined text-[18px] text-primary-dark dark:text-primary-light" aria-hidden="true">
                target
              </span>
            </div>
            <p className="font-display text-2xl font-extrabold text-primary-dark dark:text-primary-light tabular-nums leading-none">
              {mission.progress.readinessPercent}%
            </p>
            <div className="relative h-2 w-full rounded-full bg-surface-subtle dark:bg-surface-highlight overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  mission.progress.readinessPercent >= targetAccuracy
                    ? 'bg-[#059669] dark:bg-[#34D399]'
                    : 'bg-primary'
                }`}
                style={{ width: `${mission.progress.readinessPercent}%` }}
              />
              <span
                aria-hidden="true"
                style={{ left: `${targetAccuracy}%` }}
                className="absolute top-0 bottom-0 w-0.5 bg-ink/50 dark:bg-white/75"
              />
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-ink-secondary dark:text-text-muted-dark truncate">
                {mission.progress.readinessLabel}
              </span>
              <button
                type="button"
                onClick={() => onNavigate(View.ANALYTICS)}
                className="font-bold text-primary-dark dark:text-primary-light hover:underline inline-flex items-center gap-0.5 shrink-0 ml-2"
              >
                Ver Desempenho
                <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                  arrow_forward
                </span>
              </button>
            </div>
          </div>

          {/* KPI 4: Meta Diária de Questões */}
          <div className="rounded-2xl p-4 sm:p-5 bg-surface-light dark:bg-card-dark border border-border-light dark:border-border-dark shadow-sm dark:shadow-card-dark flex flex-col justify-between gap-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-ink-secondary dark:text-text-muted-dark uppercase tracking-wider">
                Meta Diária
              </span>
              <span
                className={`text-[11px] font-bold px-2 py-0.5 rounded-full tabular-nums ${
                  dailyGoalReached
                    ? 'bg-[#ECFDF5] text-[#047857] dark:bg-[#0B2922] dark:text-[#34D399]'
                    : loadStatus.label === 'Alta'
                      ? 'bg-[#FEF2F2] text-[#B91C1C] dark:bg-[#2D1216] dark:text-[#F87171]'
                      : 'bg-[#FFFBEB] text-[#B45309] dark:bg-[#2D2008] dark:text-[#FBBF24]'
                }`}
              >
                {dailyGoalReached ? 'Meta batida ✓' : `Faltam ${remainingQuestionsToGoal} q`}
              </span>
            </div>
            <p className="font-display text-2xl font-extrabold text-ink dark:text-[#F5F5F7] tabular-nums leading-none">
              {questionsDoneToday}/{dailyQuestionGoal}{' '}
              <span className="text-xs font-semibold text-ink-secondary dark:text-text-muted-dark">
                questões
              </span>
            </p>
            <div className="h-2 w-full rounded-full bg-surface-subtle dark:bg-surface-highlight overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  dailyGoalReached ? 'bg-[#059669] dark:bg-[#34D399]' : 'bg-primary'
                }`}
                style={{ width: `${dailyGoalPercent}%` }}
              />
            </div>
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold tabular-nums text-ink dark:text-[#F5F5F7]">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-surface-subtle dark:bg-surface-highlight border border-border-light dark:border-border-dark">
                <span className="size-1.5 rounded-full bg-primary" aria-hidden="true" />
                {newLessonsToday.length} {newLessonsToday.length === 1 ? 'novo' : 'novos'} ({plannedNewQuestions}q)
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-surface-subtle dark:bg-surface-highlight border border-border-light dark:border-border-dark">
                <span className="size-1.5 rounded-full bg-[#D97706] dark:bg-[#FBBF24]" aria-hidden="true" />
                {reviewsToday.length} {reviewsToday.length === 1 ? 'revisão' : 'revisões'} ({plannedReviewQuestions}q)
              </span>
            </div>
          </div>
        </section>

        {/* LINHA 2: Hero ("Comece por Aqui Agora") + Simulado da Semana lado a lado */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
          <section
            aria-label="Próximo passo recomendado"
            className="xl:col-span-8 bg-gradient-to-br from-[#1C1D21] via-[#2A0A0E] to-[#300809] rounded-2xl p-6 sm:p-7 shadow-card-dark border border-primary/30 relative overflow-hidden text-[#F5F5F7] flex flex-col justify-between"
          >
            <div
              className="absolute -top-20 -right-20 size-56 rounded-full bg-primary/20 blur-3xl pointer-events-none"
              aria-hidden="true"
            />
            <div className="relative z-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6 h-full">
              <div className="space-y-3 max-w-2xl">
                <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.08em] text-[#FF5C6C]">
                  <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                    auto_awesome
                  </span>
                  Comece por Aqui Agora
                </p>

                {loadingThemes ? (
                  <div className="space-y-2 animate-pulse">
                    <div className="h-5 w-44 bg-white/10 rounded" />
                    <div className="h-8 w-72 sm:w-96 bg-white/15 rounded" />
                    <div className="h-4 w-64 bg-white/10 rounded" />
                  </div>
                ) : primary?.kind === 'review' ? (
                  <>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {primary.review.prevalenceLevel && (
                        <PrevalenceBadge
                          level={primary.review.prevalenceLevel}
                          label={primary.review.prevalenceLabel}
                          onDark
                        />
                      )}
                      <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-white/15 text-white border border-white/20 tabular-nums">
                        {primary.review.isOverdue
                          ? `Atrasada ${primary.review.daysOverdue}d`
                          : 'Revisão para hoje'}
                      </span>
                      <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-white/10 text-[#F5F5F7]">
                        {primary.review.specialty || primary.review.area}
                      </span>
                    </div>
                    <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-white leading-tight">
                      {primary.review.title}
                    </h2>
                    <p className="text-sm text-[#B4B6C0] leading-relaxed tabular-nums">
                      {primary.reason}
                      {primary.review.accuracy !== null
                        ? ` • Seu acerto atual: ${primary.review.accuracy}% (meta ${targetAccuracy}%)`
                        : ''}
                      {' • '}Meta:{' '}
                      <strong className="text-white">
                        {primary.review.suggestedQuestions} questões ({primary.review.dosageLabel})
                      </strong>
                    </p>
                  </>
                ) : primary?.kind === 'new_lesson' ? (
                  <>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <PrevalenceBadge
                        level={primary.lesson.prevalenceLevel}
                        label={primary.lesson.prevalenceLabel}
                        onDark
                      />
                      <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-white/15 text-white border border-white/20 tabular-nums">
                        Bloco {primary.lesson.block}
                      </span>
                      <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-white/10 text-[#F5F5F7]">
                        {primary.lesson.area}
                      </span>
                    </div>
                    <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-white leading-tight">
                      {primary.lesson.title}
                    </h2>
                    <p className="text-sm text-[#B4B6C0] leading-relaxed">
                      {primary.lesson.primaryReason} • Meta:{' '}
                      <strong className="text-white tabular-nums">
                        {primary.lesson.suggestedQuestions} questões
                      </strong>{' '}
                      (objetivo {targetAccuracy}%)
                    </p>
                  </>
                ) : (
                  <>
                    <h2 className="font-display text-2xl font-extrabold text-white">
                      Missão concluída por hoje!
                    </h2>
                    <p className="text-sm text-[#B4B6C0]">
                      Você está em dia. Explore o cronograma completo para adiantar temas prioritários.
                    </p>
                  </>
                )}
              </div>

              <div className="flex flex-col sm:flex-row lg:flex-col gap-2.5 shrink-0 lg:min-w-[220px]">
                <button
                  type="button"
                  onClick={handlePrimaryAction}
                  className="px-5 py-3.5 rounded-xl font-display font-bold text-sm flex items-center justify-center gap-2 bg-primary hover:bg-primary-dark text-white shadow-glow-primary transition-all"
                >
                  <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                    play_circle
                  </span>
                  {primary?.kind === 'review' ? 'Revisar Agora' : 'Estudar e Registrar Agora'}
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate(View.FOCUS)}
                  className="px-5 py-3 rounded-xl font-display font-bold text-xs bg-white/10 hover:bg-white/15 text-white border border-white/15 flex items-center justify-center gap-1.5 transition-colors"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    timer
                  </span>
                  Modo Foco
                </button>
              </div>
            </div>
          </section>

          <section
            aria-label="Simulado da semana"
            className="xl:col-span-4 rounded-2xl p-6 bg-surface-light dark:bg-card-dark border border-border-light dark:border-border-dark shadow-sm dark:shadow-card-dark flex flex-col justify-between gap-5"
          >
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-3">
                <span
                  className={`size-11 rounded-xl flex items-center justify-center shrink-0 ${
                    mockStats.weeklyStatus.isDoneThisWeek
                      ? 'bg-[#ECFDF5] dark:bg-[#0B2922] text-[#047857] dark:text-[#34D399]'
                      : 'bg-[#FFF1F2] dark:bg-[#300809] text-primary-dark dark:text-primary-light'
                  }`}
                >
                  <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
                    {mockStats.weeklyStatus.isDoneThisWeek ? 'check_circle' : 'assignment'}
                  </span>
                </span>
                <span
                  className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
                    mockStats.weeklyStatus.isDoneThisWeek
                      ? 'bg-[#ECFDF5] dark:bg-[#0B2922] text-[#047857] dark:text-[#34D399]'
                      : 'bg-[#FFFBEB] dark:bg-[#2D2008] text-[#B45309] dark:text-[#FBBF24]'
                  }`}
                >
                  {mockStats.weeklyStatus.isDoneThisWeek ? 'Feito ✓' : 'Pendente'}
                </span>
              </div>

              <div className="space-y-1.5">
                <h3 className="font-display text-lg font-extrabold text-ink dark:text-[#F5F5F7]">
                  Simulado da Semana
                </h3>
                <p className="text-sm text-ink-secondary dark:text-text-muted-dark leading-relaxed tabular-nums">
                  {mockStats.latestExam
                    ? `Última nota: ${mockStats.latestExam.accuracy}% (${mockStats.latestExam.title})`
                    : nextMockSuggestion
                      ? `Sugestão: ${nextMockSuggestion.title} (${nextMockSuggestion.suggestedQuestions} questões)`
                      : 'Faça um simulado semanal ou prova antiga para medir sua evolução rumo aos ' +
                        `${targetAccuracy}%.`}
                </p>
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={handleOpenWeekMockModal}
                className="w-full px-4 py-3 rounded-xl bg-primary hover:bg-primary-dark text-white font-display font-bold text-xs shadow-glow-primary transition-colors inline-flex items-center justify-center gap-1.5"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  add_circle
                </span>
                Registrar Simulado
              </button>
              <button
                type="button"
                onClick={() => navigate('/desempenho?tab=simulados')}
                className="w-full px-4 py-2.5 rounded-xl bg-surface-subtle dark:bg-surface-highlight border border-border-light dark:border-border-dark text-xs font-bold text-ink dark:text-[#F5F5F7] hover:border-primary/50 transition-colors inline-flex items-center justify-center gap-1"
              >
                Ver Simulados
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  arrow_forward
                </span>
              </button>
            </div>
          </section>
        </div>

        {/* LINHA 3: Workspace de Ação — Novos Temas | Temas para Revisar */}
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-start">
          {/* ESQUERDA: Novos Temas para Ver Hoje */}
          <section
            aria-label="Novos temas para ver hoje"
            className="rounded-2xl p-5 bg-surface-light dark:bg-card-dark border border-border-light dark:border-border-dark shadow-sm dark:shadow-card-dark space-y-4"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="size-9 rounded-xl bg-[#FFF1F2] dark:bg-[#300809] text-primary-dark dark:text-primary-light flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                    auto_stories
                  </span>
                </span>
                <div>
                  <h3 className="font-display text-base font-extrabold text-ink dark:text-[#F5F5F7]">
                    Novos Temas para Ver Hoje
                  </h3>
                  <p className="text-xs text-ink-secondary dark:text-text-muted-dark">
                    Prioridades do cronograma para estudar hoje
                  </p>
                </div>
              </div>
              <span className="px-2.5 py-0.5 rounded-full bg-[#FFF1F2] dark:bg-[#300809] text-primary-dark dark:text-primary-light text-xs font-extrabold tabular-nums">
                {newLessonsToday.length} • {plannedNewQuestions} q
              </span>
            </div>

            {loadingThemes ? (
              <div className="space-y-3">
                {[1, 2, 3].map((n) => (
                  <div
                    key={n}
                    className="h-24 rounded-xl bg-surface-subtle dark:bg-surface-dark border border-border-light dark:border-border-dark animate-pulse"
                  />
                ))}
              </div>
            ) : newLessonsToday.length === 0 ? (
              <div className="rounded-xl p-6 text-center bg-surface-subtle/60 dark:bg-surface-dark border border-dashed border-border-light dark:border-border-dark space-y-1">
                <span
                  className="material-symbols-outlined text-3xl text-[#047857] dark:text-[#34D399]"
                  aria-hidden="true"
                >
                  verified
                </span>
                <p className="text-sm font-bold text-ink dark:text-[#F5F5F7]">
                  {dailyGoalReached
                    ? `Meta de ${dailyQuestionGoal} questões batida hoje!`
                    : reviewsToday.length > 0
                      ? 'Revisões completam sua meta de hoje!'
                      : 'Nenhuma aula nova pendente hoje!'}
                </p>
                <p className="text-xs text-ink-secondary dark:text-text-muted-dark">
                  {dailyGoalReached
                    ? 'Excelente ritmo! Você pode descansar ou revisar temas atrasados se quiser.'
                    : reviewsToday.length > 0
                      ? `Suas revisões ao lado já somam o restante da meta de ${dailyQuestionGoal} questões de hoje.`
                      : 'Aproveite para revisar os temas ao lado ou explorar o cronograma.'}
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {newLessonsToday.map((lesson) => {
                  const highlightTags = lesson.examPrevalenceTags.filter(
                    (t) => t.level === 'alta' || t.level === 'media'
                  );
                  const visibleTags = highlightTags.length > 0 ? highlightTags : lesson.examPrevalenceTags.slice(0, 2);

                  return (
                    <article
                      key={lesson.id}
                      className="rounded-xl p-4 bg-surface-subtle/50 dark:bg-surface-dark border border-border-light dark:border-border-dark space-y-3"
                    >
                      {/* Máx. 3 badges essenciais */}
                      <div className="flex flex-wrap items-center gap-1.5">
                        <PrevalenceBadge
                          level={lesson.prevalenceLevel}
                          label={lesson.prevalenceLabel}
                        />
                        <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-surface-light dark:bg-card-dark border border-border-light dark:border-border-dark text-ink-secondary dark:text-text-secondary tabular-nums">
                          Bloco {lesson.block}
                        </span>
                        {visibleTags.slice(0, 2).map((tag) => (
                          <span
                            key={tag.examId}
                            className={`px-2 py-0.5 rounded-md text-[11px] font-semibold border ${EXAM_CHIP_STYLES[tag.level]}`}
                          >
                            {tag.examId}
                          </span>
                        ))}
                      </div>

                      <div>
                        <h4 className="font-display text-sm sm:text-base font-bold text-ink dark:text-[#F5F5F7] leading-snug">
                          {lesson.title}
                        </h4>
                        <p className="text-xs text-ink-secondary dark:text-text-muted-dark mt-0.5">
                          {lesson.area} •{' '}
                          <strong className="text-primary-dark dark:text-primary-light tabular-nums">
                            Meta: {lesson.suggestedQuestions} questões
                          </strong>
                        </p>
                      </div>

                      <div className="flex items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => setGuidedLesson(lesson)}
                          className="flex-1 py-2 px-3 rounded-xl bg-primary hover:bg-primary-dark text-white font-display font-bold text-xs shadow-glow-primary flex items-center justify-center gap-1.5 transition-colors"
                        >
                          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                            play_circle
                          </span>
                          Registrar Estudo
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSkipSuggestion(lesson.id)}
                          aria-label={`Trocar tema sugerido: ${lesson.title}`}
                          className="px-3 py-2 rounded-xl text-xs font-bold text-ink-secondary dark:text-text-secondary bg-surface-light dark:bg-card-dark border border-border-light dark:border-border-dark hover:text-ink dark:hover:text-white transition-colors"
                        >
                          Trocar
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}

            <div className="pt-1 flex justify-end">
              <button
                type="button"
                onClick={() => navigate('/plano?tab=rota')}
                className="inline-flex items-center gap-1 text-xs font-bold text-primary-dark dark:text-primary-light hover:underline"
              >
                <span>Ver todas as prioridades</span>
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  arrow_forward
                </span>
              </button>
            </div>
          </section>

          {/* DIREITA: Temas para Revisar Hoje */}
          <section
            aria-label="Temas para revisar hoje"
            className="rounded-2xl p-5 bg-surface-light dark:bg-card-dark border border-border-light dark:border-border-dark shadow-sm dark:shadow-card-dark space-y-4"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="size-9 rounded-xl bg-[#FFFBEB] dark:bg-[#2D2008] text-[#B45309] dark:text-[#FBBF24] flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                    replay
                  </span>
                </span>
                <div>
                  <h3 className="font-display text-base font-extrabold text-ink dark:text-[#F5F5F7]">
                    Temas para Revisar Hoje
                  </h3>
                  <p className="text-xs text-ink-secondary dark:text-text-muted-dark">
                    Revisões agendadas e atrasadas para fixar o conteúdo
                  </p>
                </div>
              </div>
              <span className="px-2.5 py-0.5 rounded-full bg-[#FFFBEB] dark:bg-[#2D2008] text-[#B45309] dark:text-[#FBBF24] text-xs font-extrabold tabular-nums">
                {reviewsToday.length} • {plannedReviewQuestions} q
              </span>
            </div>

            {loadingThemes ? (
              <div className="space-y-3">
                {[1, 2].map((n) => (
                  <div
                    key={n}
                    className="h-24 rounded-xl bg-surface-subtle dark:bg-surface-dark border border-border-light dark:border-border-dark animate-pulse"
                  />
                ))}
              </div>
            ) : reviewsToday.length === 0 ? (
              <div className="rounded-xl p-8 text-center bg-[#ECFDF5]/60 dark:bg-[#0B2922]/50 border border-dashed border-[#059669]/35 space-y-2">
                <span
                  className="material-symbols-outlined text-4xl text-[#047857] dark:text-[#34D399]"
                  aria-hidden="true"
                >
                  task_alt
                </span>
                <p className="font-display text-sm sm:text-base font-bold text-ink dark:text-[#F5F5F7]">
                  Nenhuma revisão pendente hoje!
                </p>
                <p className="text-xs text-ink-secondary dark:text-text-secondary">
                  Foque nos novos temas ao lado para seguir avançando rumo a {targetAccuracy}%.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {reviewsToday.slice(0, 4).map((rev) => (
                  <article
                    key={rev.themeId}
                    className="rounded-xl p-4 bg-surface-subtle/50 dark:bg-surface-dark border border-border-light dark:border-border-dark space-y-3"
                  >
                    {/* Máx. 3 badges essenciais */}
                    <div className="flex flex-wrap items-center gap-1.5">
                      {rev.prevalenceLevel && (
                        <PrevalenceBadge
                          level={rev.prevalenceLevel}
                          label={rev.prevalenceLabel}
                        />
                      )}
                      <span
                        className={`px-2 py-0.5 rounded-md text-[11px] font-bold tabular-nums ${
                          rev.isOverdue
                            ? 'bg-[#FFF1F2] dark:bg-[#300809] text-primary-dark dark:text-primary-light border border-primary/25'
                            : 'bg-surface-light dark:bg-card-dark text-ink-secondary dark:text-text-secondary border border-border-light dark:border-border-dark'
                        }`}
                      >
                        {rev.isOverdue ? `Atrasada ${rev.daysOverdue}d` : 'Para hoje'}
                      </span>
                      <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-surface-light dark:bg-card-dark border border-border-light dark:border-border-dark text-ink-secondary dark:text-text-secondary">
                        {rev.specialty || rev.area}
                      </span>
                    </div>

                    <div>
                      <h4 className="font-display text-sm sm:text-base font-bold text-ink dark:text-[#F5F5F7] leading-snug">
                        {rev.title}
                      </h4>
                      <p className="text-xs font-bold text-primary-dark dark:text-primary-light tabular-nums mt-0.5">
                        Meta: {rev.suggestedQuestions} questões • {rev.dosageLabel}
                      </p>
                      {rev.accuracy !== null && (
                        <p className="text-xs text-ink-secondary dark:text-text-muted-dark tabular-nums mt-0.5">
                          <strong
                            className={
                              rev.gapToTarget !== null && rev.gapToTarget <= 0
                                ? 'text-[#047857] dark:text-[#34D399]'
                                : 'text-[#B45309] dark:text-[#FBBF24]'
                            }
                          >
                            {rev.accuracy}% de acerto
                          </strong>
                          {rev.gapToTarget !== null && rev.gapToTarget > 0
                            ? ` • faltam +${rev.gapToTarget} pts para ${targetAccuracy}%`
                            : ` • na meta ${targetAccuracy}%`}
                        </p>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => onNavigate(View.THEME_DETAILS, rev.themeId)}
                      className="w-full py-2 px-3 rounded-xl bg-surface-light dark:bg-card-dark hover:bg-primary hover:text-white hover:border-primary border border-border-light dark:border-border-dark-strong font-display font-bold text-xs text-ink dark:text-[#F5F5F7] flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                        menu_book
                      </span>
                      Revisar Agora
                    </button>
                  </article>
                ))}
              </div>
            )}

            <div className="pt-1 flex justify-end">
              <button
                type="button"
                onClick={() => onNavigate(View.REVIEWS)}
                className="inline-flex items-center gap-1 text-xs font-bold text-primary-dark dark:text-primary-light hover:underline"
              >
                <span>Ver fila completa de estudo</span>
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  arrow_forward
                </span>
              </button>
            </div>
          </section>
        </div>

      </div>

      <GuidedStudyModal
        isOpen={Boolean(guidedLesson)}
        onClose={() => setGuidedLesson(null)}
        lesson={guidedLesson}
        targetAccuracy={targetAccuracy}
        examDate={effectiveExamDate || profile?.data_prova || null}
        onCompleted={async (res) => {
          if (res.strategyState) setStrategyState(res.strategyState);
          await refreshUserData();
        }}
      />

      <MockExamModal
        isOpen={mockModalOpen}
        onClose={() => setMockModalOpen(false)}
        preset={mockPreset}
        targetAccuracy={targetAccuracy}
        onSaved={() => setMockExams(loadMockExams())}
      />
    </PageLayout>
  );
};

export default Dashboard;
