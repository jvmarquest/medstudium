import React, { useEffect, useMemo, useState } from 'react';
import { View, Theme } from '../types';
import { Navbar, Header } from '../components/Layout';
import { PageLayout } from '../components/PageLayout';
import { supabase } from '../supabase';
import { useUser } from '../contexts/UserContext';
import {
  calculateNextReview,
  computeAdaptiveQuestionDosage,
  previewNextIntervals,
  type AdaptiveDosageResult,
} from '../lib/srs';
import {
  getThemeExamBadge,
  loadExamStrategy,
  resolveExamCalendar,
  type EvaluatedLesson,
  type StudentThemeRow,
} from '../lib/examIntelligence';
import {
  buildDailyStudyMission,
  computeQuestionsDoneToday,
  getSkippedLessonIdsToday,
  skipLessonForToday,
} from '../lib/guidedStudy';
import { ModalBase } from '../components/ModalBase';
import { useToast } from '../components/Toast';
import { GuidedStudyModal } from '../components/strategy/GuidedStudyModal';
import { PrevalenceBadge } from '../components/strategy/PrevalenceBadge';
import { subscribeStudyStoreUpdates } from '../lib/studySyncBus';

interface Props {
  onNavigate: (view: View, themeId?: string) => void;
  onHistory: () => void;
}

const getLocalDateISO = (offsetDays = 0): string => {
  const dt = new Date();
  dt.setHours(0, 0, 0, 0);
  dt.setDate(dt.getDate() + offsetDays);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const parseLocalISO = (iso: string): Date | null => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const parsed = new Date(`${iso}T00:00:00`);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

const formatShortDateBR = (iso: string): string => {
  const parts = iso.split('-');
  if (parts.length !== 3) return iso;
  return `${parts[2]}/${parts[1]}`;
};

const ReviewList: React.FC<Props> = ({ onNavigate, onHistory }) => {
  const { profile, session, dataVersion, refreshUserData } = useUser();
  const { showToast } = useToast();

  const [reviewThemes, setReviewThemes] = useState<Theme[]>([]);
  const [tomorrowThemes, setTomorrowThemes] = useState<Theme[]>([]);
  const [allStudentThemes, setAllStudentThemes] = useState<StudentThemeRow[]>([]);
  const [questionsDoneToday, setQuestionsDoneToday] = useState(0);
  const [stats, setStats] = useState({ total: 0, completed: 0, remaining: 0 });
  const [userName, setUserName] = useState('Dr.(a)');
  const [greeting, setGreeting] = useState('Bom dia');
  const [weeklyDays, setWeeklyDays] = useState(5);

  const [strategyState, setStrategyState] = useState(() => loadExamStrategy());
  const [skippedIds, setSkippedIds] = useState<string[]>(() => getSkippedLessonIdsToday());
  const [guidedLesson, setGuidedLesson] = useState<EvaluatedLesson | null>(null);

  // Review Modal State (for existing SRS themes)
  const [reviewModalOpen, setReviewModalOpen] = useState(false);
  const [activeTheme, setActiveTheme] = useState<Theme | null>(null);
  const [activeThemeDosage, setActiveThemeDosage] = useState<AdaptiveDosageResult | null>(null);
  const [activeThemePrevalence, setActiveThemePrevalence] = useState<'alta' | 'media' | 'baixa' | 'irrelevante'>('media');
  const [reviewDate, setReviewDate] = useState<string>(() => getLocalDateISO(0));
  const [reviewForm, setReviewForm] = useState({ questions: '', correct: '' });
  const [selfEvaluation, setSelfEvaluation] = useState<'confiante' | 'razoavel' | 'revisar' | ''>('');
  const [reviewMode, setReviewMode] = useState<'questions' | 'free'>('questions');
  const [saving, setSaving] = useState(false);

  const targetAccuracy = strategyState.targetAccuracy;
  const effectiveExamDate = useMemo(
    () => resolveExamCalendar(strategyState.selectedExams).primaryExamDate || profile?.data_prova || null,
    [strategyState.selectedExams, profile?.data_prova]
  );
  const todayISO = useMemo(() => getLocalDateISO(0), [reviewModalOpen]);
  const yesterdayISO = useMemo(() => getLocalDateISO(-1), [reviewModalOpen]);
  const tomorrowISO = useMemo(() => getLocalDateISO(1), [reviewModalOpen]);

  const updateGreeting = () => {
    const hour = new Date().getHours();
    if (hour >= 5 && hour < 12) setGreeting('Bom dia');
    else if (hour >= 12 && hour < 18) setGreeting('Boa tarde');
    else setGreeting('Boa noite');
  };

  const fetchDailyData = async () => {
    const { data: { session: activeSession } } = await supabase.auth.getSession();
    if (!activeSession) return;

    const localStartOfDay = new Date();
    localStartOfDay.setHours(0, 0, 0, 0);
    const startOfDayISO = localStartOfDay.toISOString();
    const todayStr = getLocalDateISO(0);
    const tomorrowStr = getLocalDateISO(1);

    const [{ data: allThemesData, error: themesError }, { data: todayThemeReviewsData }] =
      await Promise.all([
        supabase.from('themes').select('*').eq('user_id', activeSession.user.id),
        supabase
          .from('theme_reviews')
          .select('theme_id, total_questions, created_at')
          .eq('user_id', activeSession.user.id)
          .gte('created_at', startOfDayISO),
      ]);

    if (themesError) {
      showToast('Erro ao carregar temas para revisão.', 'error');
      return;
    }

    const safeAllThemes = (allThemesData || []) as any[];
    setAllStudentThemes(safeAllThemes as StudentThemeRow[]);
    setQuestionsDoneToday(
      computeQuestionsDoneToday(
        safeAllThemes as StudentThemeRow[],
        (todayThemeReviewsData || []) as any[],
        todayStr
      )
    );

    const { data: reviewsToday, error: reviewsTodayError } = await supabase
      .from('reviews')
      .select('theme_id')
      .eq('user_id', activeSession.user.id)
      .eq('data_realizada', todayStr);

    if (reviewsTodayError) {
      showToast('Erro ao carregar revisões de hoje.', 'error');
    }

    const reviewedThemeIds = (reviewsToday || []).map((r: any) => r.theme_id);

    const mapTheme = (t: any): Theme => ({
      id: t.id,
      name: t.nome,
      specialty: t.especialidade,
      area: t.grande_area,
      accuracy: t.taxa_acerto,
      lastReview: t.ultima_revisao || null,
      nextReview: t.proxima_revisao,
      srsLevel: t.srs_level || 0,
      srsStability: t.srs_stability ?? null,
      srsDifficulty: t.srs_difficulty ?? null,
      srsLapses: t.srs_lapses ?? 0,
      difficulty: t.dificuldade as 'Fácil' | 'Médio' | 'Difícil',
      retentionRate: t.taxa_acerto,
      questionsTotal: t.total_questoes,
      questionsCorrect: t.acertos,
      imageUrl: t.image_url,
      studyMode: t.study_mode,
      selfEvaluation: t.self_evaluation,
    });

    const remainingThemes = safeAllThemes
      .filter((t) => t.proxima_revisao && t.proxima_revisao <= todayStr && !reviewedThemeIds.includes(t.id))
      .map(mapTheme);

    const reviewedThemesList = safeAllThemes
      .filter((t) => reviewedThemeIds.includes(t.id))
      .map(mapTheme)
      .map((t) => ({ ...t, isReviewed: true }));

    const tomorrowList = safeAllThemes
      .filter((t) => t.proxima_revisao === tomorrowStr)
      .map(mapTheme);

    setStats({
      total: reviewedThemesList.length + remainingThemes.length,
      completed: reviewedThemesList.length,
      remaining: remainingThemes.length,
    });
    setReviewThemes([...remainingThemes, ...reviewedThemesList]);
    setTomorrowThemes(tomorrowList);

    const formatName = (fullName: string, gender: string | null) => {
      const cleanName = fullName.replace(/^(Dr\.|Dra\.|Mr\.|Mrs\.|Ms\.)\s+/i, '').trim();
      const parts = cleanName.split(/\s+/);
      const prefix = gender === 'F' ? 'Dra.' : 'Dr.';
      if (parts.length === 0 || (parts.length === 1 && parts[0] === '')) return prefix;
      if (parts.length >= 2) return `${prefix} ${parts[0]} ${parts[1]}`;
      return `${prefix} ${parts[0]}`;
    };

    const gender = profile?.sexo || null;
    let finalName = gender === 'F' ? 'Dra.' : 'Dr.';
    if (profile?.nome) finalName = formatName(profile.nome, gender);
    else if (activeSession.user.user_metadata?.full_name) finalName = formatName(activeSession.user.user_metadata.full_name, gender);
    else if (activeSession.user.user_metadata?.name) finalName = formatName(activeSession.user.user_metadata.name, gender);
    setUserName(finalName);

    if (profile?.dias_disponiveis_semana) {
      setWeeklyDays(profile.dias_disponiveis_semana);
    }
  };

  useEffect(() => {
    const syncStores = () => {
      setStrategyState(loadExamStrategy());
      setSkippedIds(getSkippedLessonIdsToday());
    };
    syncStores();
    return subscribeStudyStoreUpdates(syncStores);
  }, [dataVersion]);

  useEffect(() => {
    setStrategyState(loadExamStrategy());
    setSkippedIds(getSkippedLessonIdsToday());
    fetchDailyData();
    updateGreeting();
  }, [profile, session, dataVersion]);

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

  const handleSkipSuggestion = (lessonId: string) => {
    const nextSkipped = skipLessonForToday(lessonId);
    setSkippedIds(nextSkipped);
    showToast('Trocada por outra aula prioritária hoje.', 'info');
  };

  const openReviewModal = (
    theme: Theme,
    dosage?: AdaptiveDosageResult,
    prevalenceLevel?: 'alta' | 'media' | 'baixa' | 'irrelevante'
  ) => {
    setActiveTheme(theme);
    setActiveThemeDosage(dosage ?? null);
    setActiveThemePrevalence(prevalenceLevel ?? 'media');
    setReviewDate(getLocalDateISO(0));
    setReviewForm({ questions: '', correct: '' });
    setSelfEvaluation('');
    setReviewMode(theme.studyMode || 'questions');
    setReviewModalOpen(true);
  };

  const parsedReviewDate = useMemo(() => parseLocalISO(reviewDate), [reviewDate]);
  const reviewDateError = useMemo(() => {
    if (!reviewDate || !parsedReviewDate) return 'Selecione uma data válida para a revisão.';
    if (reviewDate > todayISO) return 'A data da revisão não pode ser futura.';
    return null;
  }, [reviewDate, parsedReviewDate, todayISO]);

  const intervalPreviews = useMemo(() => {
    if (!activeTheme) return null;
    return previewNextIntervals({
      currentLevel: activeTheme.srsLevel || 0,
      examDate: effectiveExamDate,
      targetAccuracy,
      prevalenceLevel: activeThemePrevalence,
      srsStability: activeTheme.srsStability ?? null,
      srsDifficulty: activeTheme.srsDifficulty ?? null,
      srsLapses: activeTheme.srsLapses ?? 0,
      lastReviewDate: activeTheme.lastReview || null,
      today: !reviewDateError && parsedReviewDate ? parsedReviewDate : new Date(),
    });
  }, [activeTheme, effectiveExamDate, targetAccuracy, activeThemePrevalence, reviewDateError, parsedReviewDate]);

  const parsedQuestions = parseInt(reviewForm.questions, 10);
  const parsedCorrect = parseInt(reviewForm.correct, 10);
  const questionsError =
    reviewMode === 'questions' && (reviewForm.questions !== '' || reviewForm.correct !== '')
      ? isNaN(parsedQuestions) || parsedQuestions <= 0
        ? 'Informe ao menos 1 questão realizada.'
        : isNaN(parsedCorrect) || parsedCorrect < 0
          ? 'Acertos não podem ser negativos.'
          : parsedCorrect > parsedQuestions
            ? 'Os acertos não podem ser maiores que o total de questões.'
            : null
      : null;

  const livePreview = useMemo(() => {
    if (
      !activeTheme ||
      reviewMode !== 'questions' ||
      reviewDateError ||
      !parsedReviewDate ||
      questionsError ||
      reviewForm.questions === '' ||
      reviewForm.correct === '' ||
      isNaN(parsedQuestions) ||
      isNaN(parsedCorrect) ||
      parsedQuestions <= 0
    ) {
      return null;
    }
    const accuracy = Math.round((parsedCorrect / parsedQuestions) * 100);
    const srs = calculateNextReview({
      currentLevel: activeTheme.srsLevel || 0,
      accuracy,
      examDate: effectiveExamDate,
      targetAccuracy,
      prevalenceLevel: activeThemePrevalence,
      srsStability: activeTheme.srsStability ?? null,
      srsDifficulty: activeTheme.srsDifficulty ?? null,
      srsLapses: activeTheme.srsLapses ?? 0,
      lastReviewDate: activeTheme.lastReview || null,
      totalQuestions: parsedQuestions,
      today: parsedReviewDate,
    });
    const nextLabel =
      srs.nextReviewDate === todayISO
        ? 'Hoje'
        : srs.nextReviewDate === tomorrowISO
          ? 'Amanhã'
          : formatShortDateBR(srs.nextReviewDate);
    return { accuracy, srs, nextLabel };
  }, [
    activeTheme,
    reviewMode,
    reviewDateError,
    parsedReviewDate,
    questionsError,
    reviewForm.questions,
    reviewForm.correct,
    parsedQuestions,
    parsedCorrect,
    effectiveExamDate,
    targetAccuracy,
    activeThemePrevalence,
    todayISO,
    tomorrowISO,
  ]);

  const handleSaveReview = async () => {
    if (!activeTheme) return;

    const userId = session?.user?.id;
    if (!userId) {
      showToast('Sessão expirada. Faça login novamente.', 'error');
      return;
    }

    if (reviewDateError || !parsedReviewDate) {
      showToast(reviewDateError || 'Data de revisão inválida.', 'warning');
      return;
    }

    if (reviewMode === 'free' && !selfEvaluation) {
      showToast('Selecione como você se sentiu nesta revisão.', 'warning');
      return;
    }

    if (
      reviewMode === 'questions' &&
      (isNaN(parsedQuestions) || isNaN(parsedCorrect) || parsedQuestions <= 0 || parsedCorrect < 0 || parsedCorrect > parsedQuestions)
    ) {
      showToast('Insira valores válidos de questões e acertos.', 'warning');
      return;
    }

    setSaving(true);
    try {
      const q = reviewMode === 'free' ? 0 : parsedQuestions;
      const c = reviewMode === 'free' ? 0 : parsedCorrect;
      const accuracy =
        reviewMode === 'free'
          ? selfEvaluation === 'confiante'
            ? 100
            : selfEvaluation === 'razoavel'
              ? 70
              : 30
          : (c / q) * 100;

      const srsResult = calculateNextReview({
        currentLevel: activeTheme.srsLevel || 0,
        evaluation: reviewMode === 'free' ? (selfEvaluation as 'confiante' | 'razoavel' | 'revisar') : undefined,
        accuracy: reviewMode === 'questions' ? accuracy : undefined,
        examDate: effectiveExamDate,
        targetAccuracy,
        prevalenceLevel: activeThemePrevalence,
        srsStability: activeTheme.srsStability ?? null,
        srsDifficulty: activeTheme.srsDifficulty ?? null,
        srsLapses: activeTheme.srsLapses ?? 0,
        lastReviewDate: activeTheme.lastReview || null,
        totalQuestions: reviewMode === 'questions' ? q : undefined,
        today: parsedReviewDate,
      });

      const effectiveReviewDateStr = reviewDate;

      const { data: pendingReviews, error: pendingError } = await supabase
        .from('reviews')
        .select('id')
        .eq('theme_id', activeTheme.id)
        .eq('user_id', userId)
        .is('data_realizada', null)
        .lte('data_prevista', todayISO)
        .order('data_prevista', { ascending: true })
        .limit(1);

      if (pendingError) throw pendingError;

      if (pendingReviews && pendingReviews.length > 0) {
        const { error: revUpdateError } = await supabase
          .from('reviews')
          .update({
            data_realizada: effectiveReviewDateStr,
            taxa_acerto: accuracy,
            dificuldade_resultante: srsResult.difficulty,
          })
          .eq('id', pendingReviews[0].id)
          .eq('user_id', userId);
        if (revUpdateError) throw revUpdateError;
      } else {
        const { error: revInsertError } = await supabase.from('reviews').insert({
          theme_id: activeTheme.id,
          user_id: userId,
          data_prevista: activeTheme.nextReview || effectiveReviewDateStr,
          data_realizada: effectiveReviewDateStr,
          taxa_acerto: accuracy,
          dificuldade_resultante: srsResult.difficulty,
        });
        if (revInsertError) throw revInsertError;
      }

      const { error: historyInsertError } = await supabase.from('theme_reviews').insert({
        user_id: userId,
        theme_id: activeTheme.id,
        total_questions: q,
        correct_answers: c,
        accuracy_percent: accuracy,
        difficulty: srsResult.difficulty,
      });
      if (historyInsertError) throw historyInsertError;

      const newTotal = (activeTheme.questionsTotal || 0) + q;
      const newCorrect = (activeTheme.questionsCorrect || 0) + c;
      const newAccuracy =
        reviewMode === 'free'
          ? accuracy
          : newTotal > 0
            ? Math.round((newCorrect / newTotal) * 100)
            : 0;

      const updatePayload: any = {
        ultima_revisao: effectiveReviewDateStr,
        proxima_revisao: srsResult.nextReviewDate,
        srs_level: srsResult.nextLevel,
        srs_stability: srsResult.stability,
        srs_difficulty: srsResult.fsrsDifficulty,
        srs_lapses: srsResult.lapses,
        taxa_acerto: newAccuracy,
        total_questoes: newTotal,
        acertos: newCorrect,
        dificuldade: srsResult.difficulty,
        study_mode: reviewMode,
      };
      if (reviewMode === 'free') updatePayload.self_evaluation = selfEvaluation;

      const { error: updateError } = await supabase
        .from('themes')
        .update(updatePayload)
        .eq('id', activeTheme.id)
        .eq('user_id', userId);
      if (updateError) {
        const fallbackPayload = { ...updatePayload };
        delete fallbackPayload.study_mode;
        delete fallbackPayload.self_evaluation;
        if (
          typeof updateError.message === 'string' &&
          (updateError.message.includes('srs_stability') ||
            updateError.message.includes('srs_difficulty') ||
            updateError.message.includes('srs_lapses'))
        ) {
          delete fallbackPayload.srs_stability;
          delete fallbackPayload.srs_difficulty;
          delete fallbackPayload.srs_lapses;
        }
        const { error: fallbackError } = await supabase
          .from('themes')
          .update(fallbackPayload)
          .eq('id', activeTheme.id)
          .eq('user_id', userId);
        if (fallbackError) throw fallbackError;
      }

      const { error: prefsSyncError } = await supabase
        .from('user_preferences')
        .update({ last_sync_at: new Date().toISOString() })
        .eq('user_id', userId);
      if (prefsSyncError && import.meta.env.DEV) {
        console.warn('[ReviewList] Falha ao atualizar last_sync_at:', prefsSyncError.message);
      }

      setReviewModalOpen(false);
      showToast(
        srsResult.isLapse
          ? `Revisão salva! Reforço rápido agendado para ${srsResult.intervalDays}d.`
          : `Revisão registrada! Próxima em ${srsResult.intervalDays}d${srsResult.cappedByExam ? ' (ajustada à prova)' : ''}.`,
        'success'
      );
      await refreshUserData();
    } catch {
      showToast('Erro ao salvar revisão. Tente novamente.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const {
    dailyQuestionGoal,
    plannedReviewQuestions,
    plannedNewQuestions,
    plannedTotalQuestions,
    remainingQuestionsToGoal,
    dailyGoalPercent,
    dailyGoalReached,
  } = mission.progress;
  const minsRemaining = Math.round(plannedTotalQuestions * 1.5);
  const finishObj = new Date();
  finishObj.setMinutes(finishObj.getMinutes() + minsRemaining);
  const finishTime = finishObj.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

  const header = (
    <Header
      title="Guia de Estudo de Hoje"
      subtitle={`${greeting}, ${userName}`}
      onCalendar={() => onNavigate(View.PLAN)}
      onHistory={onHistory}
    />
  );

  const hasAnythingToday = reviewThemes.length > 0 || mission.recommendedNewLessons.length > 0;

  return (
    <PageLayout
      header={header}
      activeView={View.REVIEWS}
      onNavigate={onNavigate}
      bottomNav={<Navbar currentView={View.REVIEWS} onNavigate={onNavigate} />}
    >
      <div className="flex flex-col gap-6 p-4 sm:p-6 lg:p-8 w-full max-w-[1440px] mx-auto pb-10">
        {/* Progresso do dia + link discreto + Tema manual */}
        <div className="flex flex-col gap-3 rounded-2xl p-5 bg-surface-light dark:bg-card-dark border border-border-light dark:border-border-dark shadow-sm dark:shadow-card-dark">
          <div className="flex flex-wrap justify-between items-end gap-2">
            <div>
              <p className="font-display text-base font-bold text-ink dark:text-[#F5F5F7]">
                Missão de Hoje (Rota {targetAccuracy}%)
              </p>
              <p className="text-xs text-ink-secondary dark:text-text-muted-dark tabular-nums">
                {dailyGoalReached
                  ? `Meta de ${dailyQuestionGoal} questões batida hoje! ✓`
                  : `Restam ${remainingQuestionsToGoal} q • ${plannedReviewQuestions} q em revisões + ${plannedNewQuestions} q em novos temas${minsRemaining > 0 ? ` (~${minsRemaining} min, até ${finishTime})` : ''}`}
              </p>
            </div>
            <div className="flex items-center gap-3">
              <span className={`text-xs font-bold tabular-nums ${dailyGoalReached ? 'text-[#047857] dark:text-[#34D399]' : 'text-ink-secondary dark:text-text-secondary'}`}>
                {questionsDoneToday}/{dailyQuestionGoal} questões hoje ({dailyGoalPercent}%)
              </span>
              <button
                type="button"
                onClick={() => onNavigate(View.ADD_THEME)}
                className="text-xs font-bold text-primary-dark dark:text-primary-light hover:underline inline-flex items-center gap-0.5 whitespace-nowrap"
              >
                <span className="material-symbols-outlined text-[15px]" aria-hidden="true">add</span>
                Tema manual
              </button>
            </div>
          </div>
          <div className="rounded-full bg-surface-subtle dark:bg-surface-highlight overflow-hidden h-2.5 border border-border-light/60 dark:border-border-dark">
            <div
              className={`h-full rounded-full transition-all duration-500 ${dailyGoalReached ? 'bg-[#059669] dark:bg-[#34D399]' : 'bg-primary'}`}
              style={{ width: `${dailyGoalPercent}%` }}
            />
          </div>
        </div>

        {/* Estado vazio honesto apenas se não há revisões nem sugestões */}
        {!hasAnythingToday && (
          <div className="text-center py-12 px-6 bg-surface-light dark:bg-card-dark rounded-3xl border border-dashed border-border-light dark:border-border-dark">
            <span className="material-symbols-outlined text-5xl text-[#059669] dark:text-[#34D399] mb-2" aria-hidden="true">celebration</span>
            <h2 className="font-display text-lg font-extrabold text-ink dark:text-[#F5F5F7] mb-1">
              Tudo concluído por hoje!
            </h2>
            <p className="text-sm text-ink-secondary dark:text-text-secondary mb-5">
              Você cumpriu todas as revisões e sugestões do dia. Descanse ou explore o cronograma.
            </p>
            <button
              type="button"
              onClick={() => onNavigate(View.PLAN)}
              className="px-5 py-2.5 rounded-full bg-primary hover:bg-primary-dark text-white font-bold text-xs shadow-glow-primary"
            >
              Ver Cronograma MedCof
            </button>
          </div>
        )}

        {/* BLOCO B: Novos Temas Recomendados Hoje (sempre populado automaticamente!) */}
        {mission.recommendedNewLessons.length > 0 && (
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-2 px-1">
              <div className="flex items-center gap-2">
                <span className="w-1 h-5 bg-primary rounded-full" aria-hidden="true" />
                <h2 className="text-xs sm:text-sm font-bold text-ink-secondary dark:text-text-muted-dark uppercase tracking-widest">
                  Novos Temas Recomendados Hoje
                </h2>
              </div>
              <span className="text-[11px] font-semibold text-ink-secondary dark:text-text-muted-dark">
                MedCof • {strategyState.selectedExams.join(' / ')}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {mission.recommendedNewLessons.map((lesson) => (
                <article
                  key={lesson.id}
                  className="rounded-2xl p-5 bg-surface-light dark:bg-card-dark border border-primary/25 shadow-sm dark:shadow-card-dark flex flex-col gap-3"
                >
                  <div className="flex flex-wrap items-center gap-1.5">
                    <PrevalenceBadge
                      level={lesson.prevalenceLevel}
                      label={lesson.prevalenceLabel}
                    />
                    <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-surface-subtle dark:bg-surface-highlight text-ink-secondary dark:text-text-secondary tabular-nums">
                      Bloco {lesson.block}
                    </span>
                    {lesson.divergenceAlert && (
                      <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-[#FFFBEB] dark:bg-[#2D2008] text-[#B45309] dark:text-[#FBBF24]">
                        Divergência
                      </span>
                    )}
                  </div>

                  <div className="flex-1 space-y-1">
                    <h3 className="font-display text-base font-extrabold text-ink dark:text-[#F5F5F7] leading-snug">
                      {lesson.title}
                    </h3>
                    <p className="text-xs text-ink-secondary dark:text-text-muted-dark">
                      {lesson.area} • {lesson.primaryReason}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                    {lesson.examPrevalenceTags.map((tag) => (
                      <span
                        key={tag.examId}
                        className="px-2 py-0.5 rounded-full bg-surface-subtle dark:bg-surface-dark border border-border-light dark:border-border-dark text-ink-secondary dark:text-text-secondary font-semibold"
                      >
                        {tag.examId}: {tag.shortLabel}
                      </span>
                    ))}
                    <span className="px-2 py-0.5 rounded-full bg-[#FFF1F2] dark:bg-[#300809] text-primary-dark dark:text-primary-light font-bold tabular-nums">
                      Meta {lesson.suggestedQuestions} q
                    </span>
                  </div>

                  <div className="flex items-center gap-2 pt-2 border-t border-border-light/70 dark:border-border-dark">
                    <button
                      type="button"
                      onClick={() => handleSkipSuggestion(lesson.id)}
                      aria-label={`Trocar sugestão: ${lesson.title}`}
                      className="px-3 py-2 rounded-xl text-xs font-bold text-ink-secondary dark:text-text-secondary bg-surface-subtle dark:bg-surface-highlight hover:text-ink dark:hover:text-white transition-colors"
                    >
                      Trocar
                    </button>
                    <button
                      type="button"
                      onClick={() => setGuidedLesson(lesson)}
                      className="flex-1 py-2 px-3 rounded-xl bg-primary hover:bg-primary-dark text-white font-display font-bold text-xs shadow-glow-primary flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <span className="material-symbols-outlined text-[16px]" aria-hidden="true">play_circle</span>
                      Registrar Estudo
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </section>
        )}

        {/* BLOCO A: Revisões Agendadas (SRS) + Amanhã */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 xl:items-start">
          {/* HOJE (SRS) */}
          <div className="xl:col-span-7 flex flex-col gap-3">
            <div className="flex items-center gap-2 px-1">
              <span className="w-1 h-5 bg-accent rounded-full" aria-hidden="true" />
              <h2 className="text-xs sm:text-sm font-bold text-ink-secondary dark:text-text-muted-dark uppercase tracking-widest">
                Revisões Agendadas (SRS)
              </h2>
            </div>

            {reviewThemes.length === 0 ? (
              <div className="text-center py-8 px-4 bg-surface-light dark:bg-card-dark rounded-2xl border border-dashed border-border-light dark:border-border-dark text-ink-secondary dark:text-text-secondary text-sm">
                Nenhuma revisão SRS vencida hoje. Foque nos novos temas recomendados acima!
              </div>
            ) : (
              reviewThemes.map((theme) => {
                const badge = getThemeExamBadge(
                  {
                    id: theme.id,
                    nome: theme.name,
                    especialidade: theme.specialty,
                    grande_area: theme.area,
                    total_questoes: theme.questionsTotal,
                    acertos: theme.questionsCorrect,
                    taxa_acerto: theme.accuracy,
                    dificuldade: theme.difficulty,
                    srs_level: theme.srsLevel,
                    srs_stability: theme.srsStability ?? null,
                    srs_difficulty: theme.srsDifficulty ?? null,
                    srs_lapses: theme.srsLapses ?? 0,
                    proxima_revisao: theme.nextReview,
                  },
                  strategyState.selectedExams,
                  undefined,
                  strategyState.lessonThemeLinks,
                  targetAccuracy
                );
                const prevalenceLevel = badge?.prevalenceLevel ?? 'media';
                const isOverdueCard = Boolean(theme.nextReview && theme.nextReview < todayISO);
                const adaptiveDosage = computeAdaptiveQuestionDosage({
                  prevalenceLevel,
                  totalQuestions: theme.questionsTotal,
                  correctQuestions: theme.questionsCorrect,
                  recentAccuracy: theme.questionsTotal > 0 ? theme.accuracy : null,
                  targetAccuracy,
                  srsStability: theme.srsStability ?? null,
                  srsLapses: theme.srsLapses ?? 0,
                  isOverdue: isOverdueCard,
                  maxBoost: badge?.maxBoost ?? 0,
                });
                const gapToMeta =
                  theme.questionsTotal > 0 ? Math.max(0, targetAccuracy - theme.accuracy) : null;

                return (
                  <div
                    key={theme.id}
                    className={`flex flex-col bg-surface-light dark:bg-card-dark rounded-2xl shadow-sm dark:shadow-card-dark border border-border-light dark:border-border-dark overflow-hidden ${(theme as any).isReviewed ? 'opacity-75' : ''}`}
                  >
                    <button
                      type="button"
                      onClick={() => onNavigate(View.THEME_DETAILS, theme.id)}
                      className="text-left p-5 flex flex-col gap-1 hover:bg-surface-subtle/40 dark:hover:bg-surface-highlight/30 transition-colors"
                    >
                      <div className="flex flex-wrap justify-between items-start gap-2 mb-2 w-full">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className={`text-[11px] font-bold px-2 py-0.5 rounded uppercase tracking-wider ${(theme as any).isReviewed ? 'bg-[#ECFDF5] dark:bg-[#0B2922] text-[#047857] dark:text-[#34D399]' : 'bg-primary/10 dark:bg-primary-light/10 text-primary-dark dark:text-primary-light'}`}>
                            {(theme as any).isReviewed ? 'Concluído' : 'Para Hoje'}
                          </span>
                          {badge && (
                            <PrevalenceBadge
                              level={badge.prevalenceLevel}
                              label={badge.prevalenceLabel}
                              short
                            />
                          )}
                          {!(theme as any).isReviewed && (
                            <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#FFF1F2] dark:bg-[#300809] text-primary-dark dark:text-primary-light tabular-nums">
                              Meta: {adaptiveDosage.suggestedQuestions} q • {adaptiveDosage.label}
                            </span>
                          )}
                        </div>
                        <p className="text-ink-secondary dark:text-text-muted-dark text-[11px] font-bold uppercase tracking-wider">{theme.specialty}</p>
                      </div>
                      <h3 className="font-display text-ink dark:text-[#F5F5F7] text-lg font-bold leading-tight">{theme.name}</h3>
                      {!(theme as any).isReviewed && (
                        <p className="text-xs text-ink-secondary dark:text-text-muted-dark leading-snug mt-0.5">
                          {adaptiveDosage.reason}
                        </p>
                      )}
                      {gapToMeta !== null && (
                        <p className={`text-xs font-semibold tabular-nums mt-1 ${gapToMeta === 0 ? 'text-[#047857] dark:text-[#34D399]' : 'text-[#B45309] dark:text-[#FBBF24]'}`}>
                          {gapToMeta === 0
                            ? `✓ ${theme.accuracy}% (na meta ${targetAccuracy}%)`
                            : `Atual ${theme.accuracy}% • faltam +${gapToMeta} pts p/ ${targetAccuracy}%`}
                        </p>
                      )}
                    </button>
                    <div className="px-5 pb-5 pt-2 flex flex-col gap-3">
                      <div className="flex justify-between items-center pb-2 border-b border-border-light/70 dark:border-border-dark">
                        <div className="flex items-center gap-2 text-ink-secondary dark:text-text-muted-dark text-xs">
                          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">history</span>
                          <span>
                            {theme.lastReview
                              ? `Última: ${new Date(`${theme.lastReview}T00:00:00`).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' })}`
                              : 'Primeira revisão'}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => onNavigate(View.THEME_DETAILS, theme.id)}
                          className="text-primary-dark dark:text-primary-light text-xs font-bold hover:underline"
                        >
                          Ver Detalhes
                        </button>
                      </div>

                      {(theme as any).isReviewed ? (
                        <button
                          type="button"
                          disabled
                          className="w-full h-11 rounded-xl bg-surface-subtle dark:bg-surface-highlight text-ink-secondary font-bold text-xs cursor-not-allowed flex items-center justify-center gap-2"
                        >
                          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">check_circle</span>
                          Revisado
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => openReviewModal(theme, adaptiveDosage, prevalenceLevel)}
                          className="w-full h-11 rounded-xl bg-primary hover:bg-primary-dark text-white font-display font-bold text-sm shadow-glow-primary transition-colors flex items-center justify-center gap-2"
                        >
                          <span className="material-symbols-outlined text-[20px]" aria-hidden="true">play_circle</span>
                          Revisar Tema ({adaptiveDosage.suggestedQuestions} q)
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* AMANHÃ */}
          <div className="xl:col-span-5 flex flex-col gap-3">
            <div className="flex items-center gap-2 px-1">
              <span className="w-1 h-5 bg-[#8E919E] rounded-full" aria-hidden="true" />
              <h2 className="text-xs sm:text-sm font-bold text-ink-secondary dark:text-text-muted-dark uppercase tracking-widest">
                Amanhã
              </h2>
            </div>

            {tomorrowThemes.length === 0 ? (
              <div className="text-center py-8 px-4 bg-surface-light dark:bg-card-dark rounded-2xl border border-dashed border-border-light dark:border-border-dark text-ink-secondary dark:text-text-secondary text-sm">
                Nenhuma revisão agendada para amanhã.
              </div>
            ) : (
              tomorrowThemes.map((theme) => (
                <div
                  key={theme.id}
                  className="flex flex-col bg-surface-light dark:bg-card-dark rounded-2xl shadow-sm border border-border-light dark:border-border-dark overflow-hidden opacity-90"
                >
                  <button
                    type="button"
                    onClick={() => onNavigate(View.THEME_DETAILS, theme.id)}
                    className="text-left p-5 flex flex-col gap-1"
                  >
                    <div className="flex justify-between items-start mb-2 w-full">
                      <span className="bg-surface-subtle dark:bg-surface-highlight text-ink-secondary dark:text-text-secondary text-[11px] font-bold px-2 py-0.5 rounded uppercase tracking-wider">
                        Amanhã
                      </span>
                      <p className="text-ink-secondary dark:text-text-muted-dark text-[11px] font-bold uppercase tracking-wider">{theme.specialty}</p>
                    </div>
                    <h3 className="font-display text-ink dark:text-[#F5F5F7] text-lg font-bold leading-tight">{theme.name}</h3>
                  </button>
                  <div className="px-5 pb-5 pt-2 flex justify-between items-center border-t border-border-light/60 dark:border-border-dark">
                    <span className="text-xs text-ink-secondary dark:text-text-muted-dark">Disponível amanhã</span>
                    <button
                      type="button"
                      onClick={() => onNavigate(View.THEME_DETAILS, theme.id)}
                      className="text-xs font-bold text-primary-dark dark:text-primary-light hover:underline"
                    >
                      Ver Detalhes
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Review Modal (SRS existente) */}
        <ModalBase
          isOpen={reviewModalOpen && Boolean(activeTheme)}
          onClose={() => setReviewModalOpen(false)}
          title={activeTheme?.name || 'Registrar Revisão'}
        >
          {activeTheme && (
            <div className="p-6 space-y-4">
              <p className="text-xs text-ink-secondary dark:text-text-muted-dark uppercase tracking-wide font-semibold">
                Registro de Desempenho (FSRS-5) • Meta {targetAccuracy}%
              </p>

              {activeThemeDosage && (
                <div className="rounded-xl p-3 bg-[#FFF1F2]/70 dark:bg-[#300809]/60 border border-primary/25 space-y-1">
                  <p className="text-xs font-bold text-primary-dark dark:text-primary-light tabular-nums">
                    Meta sugerida: {activeThemeDosage.suggestedQuestions} questões • {activeThemeDosage.label}
                  </p>
                  <p className="text-[11px] text-ink-secondary dark:text-text-secondary leading-snug">
                    {activeThemeDosage.reason}
                  </p>
                </div>
              )}

              <div className="grid grid-cols-2 gap-1 p-1 bg-surface-subtle dark:bg-surface-dark rounded-xl">
                <button
                  type="button"
                  onClick={() => setReviewMode('questions')}
                  className={`py-2 rounded-lg text-xs font-bold transition-all ${reviewMode === 'questions' ? 'bg-surface-light dark:bg-surface-highlight shadow-sm text-primary-dark dark:text-primary-light' : 'text-ink-secondary dark:text-text-secondary'}`}
                >
                  Por Questões
                </button>
                <button
                  type="button"
                  onClick={() => setReviewMode('free')}
                  className={`py-2 rounded-lg text-xs font-bold transition-all ${reviewMode === 'free' ? 'bg-surface-light dark:bg-surface-highlight shadow-sm text-primary-dark dark:text-primary-light' : 'text-ink-secondary dark:text-text-secondary'}`}
                >
                  Estudo Livre
                </button>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="review-date" className="text-xs font-bold text-ink-secondary dark:text-text-secondary">
                    Data da revisão
                  </label>
                  <div role="group" aria-label="Atalhos de data" className="flex items-center gap-1.5">
                    <button
                      type="button"
                      aria-pressed={reviewDate === todayISO}
                      onClick={() => setReviewDate(todayISO)}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-bold border transition-colors ${
                        reviewDate === todayISO
                          ? 'bg-primary text-white border-primary'
                          : 'bg-surface-subtle dark:bg-surface-dark text-ink-secondary dark:text-text-secondary border-border-light dark:border-border-dark'
                      }`}
                    >
                      Hoje
                    </button>
                    <button
                      type="button"
                      aria-pressed={reviewDate === yesterdayISO}
                      onClick={() => setReviewDate(yesterdayISO)}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-bold border transition-colors ${
                        reviewDate === yesterdayISO
                          ? 'bg-primary text-white border-primary'
                          : 'bg-surface-subtle dark:bg-surface-dark text-ink-secondary dark:text-text-secondary border-border-light dark:border-border-dark'
                      }`}
                    >
                      Ontem
                    </button>
                  </div>
                </div>
                <input
                  id="review-date"
                  type="date"
                  max={todayISO}
                  value={reviewDate}
                  onChange={(e) => setReviewDate(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl bg-surface-subtle dark:bg-surface-dark border border-border-light dark:border-border-dark focus:border-primary outline-none text-sm font-semibold tabular-nums"
                />
                {reviewDateError && (
                  <p role="alert" className="text-xs font-semibold text-primary-dark dark:text-primary-light">
                    {reviewDateError}
                  </p>
                )}
              </div>

              {reviewMode === 'free' ? (
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'revisar' as const, label: 'Preciso Revisar', active: 'bg-[#FFF1F2] dark:bg-[#300809] border-primary text-primary-dark dark:text-primary-light' },
                    { id: 'razoavel' as const, label: 'Razoável', active: 'bg-[#FFFBEB] dark:bg-[#2D2008] border-[#D97706] text-[#B45309] dark:text-[#FBBF24]' },
                    { id: 'confiante' as const, label: 'Confiante', active: 'bg-[#ECFDF5] dark:bg-[#0B2922] border-[#059669] text-[#047857] dark:text-[#34D399]' },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setSelfEvaluation(opt.id)}
                      className={`p-2 rounded-xl font-bold text-xs border-2 flex flex-col items-center justify-center gap-1 min-h-[68px] ${
                        selfEvaluation === opt.id
                          ? opt.active
                          : 'bg-surface-subtle dark:bg-surface-dark border-transparent text-ink-secondary dark:text-text-secondary'
                      }`}
                    >
                      <span>{opt.label}</span>
                      {intervalPreviews && (
                        <span className="text-[11px] font-semibold opacity-80">{intervalPreviews[opt.id].label}</span>
                      )}
                    </button>
                  ))}
                </div>
              ) : (
                <div className="space-y-3">
                  <div>
                    <label htmlFor="review-questions" className="block text-sm font-semibold text-ink-secondary dark:text-text-secondary mb-1">
                      Questões Realizadas
                    </label>
                    <input
                      id="review-questions"
                      type="number"
                      min={1}
                      className="w-full bg-surface-subtle dark:bg-surface-dark border border-border-light dark:border-border-dark rounded-xl p-3 outline-none focus:border-primary font-bold text-lg tabular-nums"
                      value={reviewForm.questions}
                      onChange={(e) => setReviewForm({ ...reviewForm, questions: e.target.value })}
                      placeholder={`Ex: ${activeThemeDosage?.suggestedQuestions ?? 20}`}
                    />
                  </div>
                  <div>
                    <label htmlFor="review-correct" className="block text-sm font-semibold text-ink-secondary dark:text-text-secondary mb-1">
                      Acertos
                    </label>
                    <input
                      id="review-correct"
                      type="number"
                      min={0}
                      max={isNaN(parsedQuestions) ? undefined : parsedQuestions}
                      className="w-full bg-surface-subtle dark:bg-surface-dark border border-border-light dark:border-border-dark rounded-xl p-3 outline-none focus:border-[#059669] font-bold text-lg text-[#047857] dark:text-[#34D399] tabular-nums"
                      value={reviewForm.correct}
                      onChange={(e) => setReviewForm({ ...reviewForm, correct: e.target.value })}
                      placeholder={`Ex: ${Math.round((activeThemeDosage?.suggestedQuestions ?? 20) * (targetAccuracy / 100))}`}
                    />
                  </div>
                  {questionsError && (
                    <p role="alert" className="text-xs font-semibold text-primary-dark dark:text-primary-light">{questionsError}</p>
                  )}
                  {livePreview && (
                    <div className="p-3 rounded-xl bg-surface-subtle dark:bg-surface-dark border border-border-light dark:border-border-dark flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums">
                      <div>
                        <span className="text-ink-secondary dark:text-text-secondary">Acurácia da sessão: </span>
                        <strong className={livePreview.accuracy >= targetAccuracy ? 'text-[#047857] dark:text-[#34D399]' : 'text-primary-dark dark:text-primary-light'}>
                          {livePreview.accuracy}%
                        </strong>
                      </div>
                      <div className="text-right">
                        <span className="text-ink-secondary dark:text-text-muted-dark block">Próxima revisão (FSRS)</span>
                        <strong className={livePreview.srs.isLapse ? 'text-primary-dark dark:text-primary-light' : 'text-ink dark:text-[#F5F5F7]'}>
                          {livePreview.srs.isLapse
                            ? `Reforço rápido em +${livePreview.srs.intervalDays}d`
                            : `${livePreview.nextLabel} (+${livePreview.srs.intervalDays}d • ${livePreview.srs.difficulty})`}
                        </strong>
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setReviewModalOpen(false)}
                  className="flex-1 py-3 text-ink-secondary dark:text-text-secondary font-bold hover:bg-surface-subtle dark:hover:bg-surface-highlight rounded-xl transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleSaveReview}
                  disabled={saving || Boolean(questionsError) || Boolean(reviewDateError)}
                  className="flex-1 py-3 bg-primary text-white font-bold rounded-xl shadow-glow-primary hover:bg-primary-dark transition-colors disabled:opacity-50"
                >
                  {saving ? 'Salvando...' : 'Concluir'}
                </button>
              </div>
            </div>
          )}
        </ModalBase>
      </div>

      {/* Modal de Estudo Guiado (novos temas recomendados) */}
      <GuidedStudyModal
        isOpen={Boolean(guidedLesson)}
        onClose={() => setGuidedLesson(null)}
        lesson={guidedLesson}
        targetAccuracy={targetAccuracy}
        examDate={effectiveExamDate}
        onCompleted={async (res) => {
          if (res.strategyState) setStrategyState(res.strategyState);
          await refreshUserData();
          await fetchDailyData();
        }}
      />
    </PageLayout>
  );
};

export default ReviewList;
