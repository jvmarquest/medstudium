import React, { useMemo } from 'react';
import { Theme, View } from '../types';
import { Header, Navbar } from '../components/Layout';
import { PageLayout } from '../components/PageLayout';
import { supabase, isLocalMode } from '../supabase';
import { useNetwork } from '../contexts/NetworkContext';
import { useUser } from '../contexts/UserContext';
import {
  calculateNextReview,
  computeAdaptiveQuestionDosage,
  previewNextIntervals,
} from '../lib/srs';
import {
  getThemeExamBadge,
  loadExamStrategy,
  resolveExamCalendar,
} from '../lib/examIntelligence';
import { PrevalenceBadge } from '../components/strategy/PrevalenceBadge';
import { ModalBase } from '../components/ModalBase';
import { useToast } from '../components/Toast';

interface Props {
  themeId: string | null;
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

const ThemeDetails: React.FC<Props> = ({ themeId, onNavigate }) => {
  const { isOnline } = useNetwork();
  const { profile, refreshUserData } = useUser();
  const { showToast } = useToast();
  const [theme, setTheme] = React.useState<Theme | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [isReviewing, setIsReviewing] = React.useState(false);
  const [reviewDate, setReviewDate] = React.useState<string>(() => getLocalDateISO(0));
  const [newQuestions, setNewQuestions] = React.useState('');
  const [newCorrect, setNewCorrect] = React.useState('');
  const [newSelfEvaluation, setNewSelfEvaluation] = React.useState<'confiante' | 'razoavel' | 'revisar' | ''>('');
  const [reviewHistory, setReviewHistory] = React.useState<any[]>([]);
  const [reviewMode, setReviewMode] = React.useState<'questions' | 'free'>('questions');
  const [confirmDominadoOpen, setConfirmDominadoOpen] = React.useState(false);
  const [confirmUndoOpen, setConfirmUndoOpen] = React.useState(false);
  const [saving, setSaving] = React.useState(false);

  const strategyState = useMemo(() => loadExamStrategy(), []);
  const targetAccuracy = strategyState.targetAccuracy;
  const effectiveExamDate = useMemo(
    () => resolveExamCalendar(strategyState.selectedExams).primaryExamDate || profile?.data_prova || null,
    [strategyState.selectedExams, profile?.data_prova]
  );
  const todayISO = useMemo(() => getLocalDateISO(0), [isReviewing]);
  const yesterdayISO = useMemo(() => getLocalDateISO(-1), [isReviewing]);
  const tomorrowISO = useMemo(() => getLocalDateISO(1), [isReviewing]);

  const fetchHistory = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (session?.user && themeId) {
      const { data: historyData, error: historyError } = await supabase
        .from('theme_reviews')
        .select('*')
        .eq('theme_id', themeId)
        .eq('user_id', session.user.id)
        .order('created_at', { ascending: false })
        .limit(5);

      if (historyError) {
        if (import.meta.env.DEV) {
          console.warn('[ThemeDetails] Erro ao carregar histórico:', historyError.message);
        }
        return;
      }

      if (historyData) {
        setReviewHistory(historyData);
      }
    }
  };

  React.useEffect(() => {
    const fetchThemeDetails = async () => {
      if (!themeId) {
        setLoading(false);
        return;
      }

      setLoading(true);
      const { data, error } = await supabase
        .from('themes')
        .select('*')
        .eq('id', themeId)
        .maybeSingle();

      if (error) {
        showToast('Erro ao carregar detalhes do tema.', 'error');
        setTheme(null);
        setLoading(false);
        return;
      }

      if (data) {
        setTheme({
          id: data.id,
          name: data.nome,
          specialty: data.especialidade,
          area: data.grande_area,
          accuracy: data.taxa_acerto,
          lastReview: data.ultima_revisao || 'N/A',
          nextReview: data.proxima_revisao,
          srsLevel: data.srs_level,
          srsStability: data.srs_stability ?? null,
          srsDifficulty: data.srs_difficulty ?? null,
          srsLapses: data.srs_lapses ?? 0,
          difficulty: data.dificuldade as 'Fácil' | 'Médio' | 'Difícil',
          retentionRate: data.taxa_acerto,
          questionsTotal: data.total_questoes,
          questionsCorrect: data.acertos,
          imageUrl: data.image_url,
          studyMode: data.study_mode,
          selfEvaluation: data.self_evaluation,
        });
        await fetchHistory();
      }
      setLoading(false);
    };

    fetchThemeDetails();
  }, [themeId]);

  const themeBadge = useMemo(() => {
    if (!theme) return null;
    return getThemeExamBadge(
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
  }, [theme, strategyState.selectedExams, strategyState.lessonThemeLinks, targetAccuracy]);

  const prevalenceLevel = themeBadge?.prevalenceLevel ?? 'media';

  const adaptiveDosage = useMemo(() => {
    if (!theme) return null;
    const isOverdue = Boolean(theme.nextReview && theme.nextReview < getLocalDateISO(0));
    return computeAdaptiveQuestionDosage({
      prevalenceLevel,
      totalQuestions: theme.questionsTotal,
      correctQuestions: theme.questionsCorrect,
      recentAccuracy: theme.questionsTotal > 0 ? theme.accuracy : null,
      targetAccuracy,
      srsStability: theme.srsStability ?? null,
      srsLapses: theme.srsLapses ?? 0,
      isOverdue,
      maxBoost: themeBadge?.maxBoost ?? 0,
    });
  }, [theme, prevalenceLevel, targetAccuracy, themeBadge?.maxBoost]);

  const parsedReviewDate = useMemo(() => parseLocalISO(reviewDate), [reviewDate]);
  const reviewDateError = useMemo(() => {
    if (!reviewDate || !parsedReviewDate) return 'Selecione uma data válida para a revisão.';
    if (reviewDate > todayISO) return 'A data da revisão não pode ser futura.';
    return null;
  }, [reviewDate, parsedReviewDate, todayISO]);

  const intervalPreviews = useMemo(() => {
    if (!theme) return null;
    return previewNextIntervals({
      currentLevel: theme.srsLevel || 0,
      examDate: effectiveExamDate,
      targetAccuracy,
      prevalenceLevel,
      srsStability: theme.srsStability ?? null,
      srsDifficulty: theme.srsDifficulty ?? null,
      srsLapses: theme.srsLapses ?? 0,
      lastReviewDate: theme.lastReview && theme.lastReview !== 'N/A' ? theme.lastReview : null,
      today: !reviewDateError && parsedReviewDate ? parsedReviewDate : new Date(),
    });
  }, [theme, effectiveExamDate, targetAccuracy, prevalenceLevel, reviewDateError, parsedReviewDate]);

  const parsedQ = parseInt(newQuestions, 10);
  const parsedC = parseInt(newCorrect, 10);
  const validationError =
    reviewMode === 'questions' && (newQuestions !== '' || newCorrect !== '')
      ? isNaN(parsedQ) || parsedQ <= 0
        ? 'Informe ao menos 1 questão realizada.'
        : isNaN(parsedC) || parsedC < 0
          ? 'Os acertos não podem ser negativos.'
          : parsedC > parsedQ
            ? 'Os acertos não podem ser maiores que o total de questões.'
            : null
      : null;

  const livePreview = useMemo(() => {
    if (
      !theme ||
      reviewMode !== 'questions' ||
      reviewDateError ||
      !parsedReviewDate ||
      validationError ||
      newQuestions === '' ||
      newCorrect === '' ||
      isNaN(parsedQ) ||
      isNaN(parsedC) ||
      parsedQ <= 0
    ) {
      return null;
    }
    const accuracy = Math.round((parsedC / parsedQ) * 100);
    const srs = calculateNextReview({
      currentLevel: theme.srsLevel || 0,
      accuracy,
      examDate: effectiveExamDate,
      targetAccuracy,
      prevalenceLevel,
      srsStability: theme.srsStability ?? null,
      srsDifficulty: theme.srsDifficulty ?? null,
      srsLapses: theme.srsLapses ?? 0,
      lastReviewDate: theme.lastReview && theme.lastReview !== 'N/A' ? theme.lastReview : null,
      totalQuestions: parsedQ,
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
    theme,
    reviewMode,
    reviewDateError,
    parsedReviewDate,
    validationError,
    newQuestions,
    newCorrect,
    parsedQ,
    parsedC,
    effectiveExamDate,
    targetAccuracy,
    prevalenceLevel,
    todayISO,
    tomorrowISO,
  ]);

  const handleLogReview = async () => {
    if (!theme) return;
    if (reviewDateError || !parsedReviewDate) {
      showToast(reviewDateError || 'Data de revisão inválida.', 'warning');
      return;
    }
    if (reviewMode === 'free' && !newSelfEvaluation) {
      showToast('Selecione como você se sentiu.', 'warning');
      return;
    }
    if (reviewMode === 'questions') {
      if (isNaN(parsedQ) || isNaN(parsedC) || parsedQ <= 0 || parsedC < 0 || parsedC > parsedQ) {
        showToast('Insira valores válidos de questões e acertos.', 'warning');
        return;
      }
    }

    setSaving(true);
    try {
      const q = reviewMode === 'free' ? 0 : parsedQ;
      const c = reviewMode === 'free' ? 0 : parsedC;
      const sessionAccuracy =
        reviewMode === 'free'
          ? newSelfEvaluation === 'confiante'
            ? 100
            : newSelfEvaluation === 'razoavel'
              ? 70
              : 30
          : (c / q) * 100;

      const srsResult = calculateNextReview({
        currentLevel: theme.srsLevel || 0,
        evaluation: reviewMode === 'free' ? (newSelfEvaluation as 'confiante' | 'razoavel' | 'revisar') : undefined,
        accuracy: reviewMode === 'questions' ? sessionAccuracy : undefined,
        examDate: effectiveExamDate,
        targetAccuracy,
        prevalenceLevel,
        srsStability: theme.srsStability ?? null,
        srsDifficulty: theme.srsDifficulty ?? null,
        srsLapses: theme.srsLapses ?? 0,
        lastReviewDate: theme.lastReview && theme.lastReview !== 'N/A' ? theme.lastReview : null,
        totalQuestions: reviewMode === 'questions' ? q : undefined,
        today: parsedReviewDate,
      });

      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.user) {
        showToast('Sessão expirada. Faça login novamente.', 'error');
        return;
      }

      const effectiveDateStr = reviewDate;

      const { data: pendingReviews, error: pendingError } = await supabase
        .from('reviews')
        .select('*')
        .eq('theme_id', theme.id)
        .eq('user_id', session.user.id)
        .is('data_realizada', null)
        .lte('data_prevista', todayISO)
        .order('data_prevista', { ascending: true })
        .limit(1);

      if (pendingError) throw pendingError;

      if (pendingReviews && pendingReviews.length > 0) {
        const { error: revUpdateError } = await supabase
          .from('reviews')
          .update({
            data_realizada: effectiveDateStr,
            taxa_acerto: sessionAccuracy,
            dificuldade_resultante: srsResult.difficulty,
          })
          .eq('id', pendingReviews[0].id)
          .eq('user_id', session.user.id);
        if (revUpdateError) throw revUpdateError;
      } else {
        const { error: revInsertError } = await supabase.from('reviews').insert({
          theme_id: theme.id,
          user_id: session.user.id,
          data_prevista: theme.nextReview || effectiveDateStr,
          data_realizada: effectiveDateStr,
          taxa_acerto: sessionAccuracy,
          dificuldade_resultante: srsResult.difficulty,
        });
        if (revInsertError) throw revInsertError;
      }

      const { error: historyInsertError } = await supabase.from('theme_reviews').insert({
        user_id: session.user.id,
        theme_id: theme.id,
        total_questions: q,
        correct_answers: c,
        accuracy_percent: sessionAccuracy,
        difficulty: srsResult.difficulty,
      });
      if (historyInsertError) throw historyInsertError;

      const newTotal = (theme.questionsTotal || 0) + q;
      const newCorrectTotal = (theme.questionsCorrect || 0) + c;
      const newRate =
        reviewMode === 'free'
          ? sessionAccuracy
          : newTotal > 0
            ? Math.round((newCorrectTotal / newTotal) * 100)
            : 0;

      const updatePayload: any = {
        total_questoes: newTotal,
        acertos: newCorrectTotal,
        taxa_acerto: newRate,
        ultima_revisao: effectiveDateStr,
        proxima_revisao: srsResult.nextReviewDate,
        dificuldade: srsResult.difficulty,
        srs_level: srsResult.nextLevel,
        srs_stability: srsResult.stability,
        srs_difficulty: srsResult.fsrsDifficulty,
        srs_lapses: srsResult.lapses,
        study_mode: reviewMode,
      };

      if (reviewMode === 'free') {
        updatePayload.self_evaluation = newSelfEvaluation;
      }

      const { error: updateError } = await supabase
        .from('themes')
        .update(updatePayload)
        .eq('id', theme.id)
        .eq('user_id', session.user.id);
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
          .eq('id', theme.id)
          .eq('user_id', session.user.id);
        if (fallbackError) throw fallbackError;
      }

      const { error: prefsSyncError } = await supabase
        .from('user_preferences')
        .update({ last_sync_at: new Date().toISOString() })
        .eq('user_id', session.user.id);
      if (prefsSyncError && import.meta.env.DEV) {
        console.warn('[ThemeDetails] Falha ao atualizar last_sync_at:', prefsSyncError.message);
      }

      await refreshUserData();
      setIsReviewing(false);
      showToast(
        srsResult.isLapse
          ? `Revisão salva! Reforço rápido agendado para ${srsResult.intervalDays}d.`
          : `Revisão salva! Próxima em ${srsResult.intervalDays}d${srsResult.cappedByExam ? ' (ajustada à prova)' : ''}.`,
        'success'
      );
      onNavigate(View.DASHBOARD);
    } catch {
      showToast('Erro ao registrar revisão. Tente novamente.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const confirmDominate = async () => {
    if (!theme) return;
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.user) {
        showToast('Sessão expirada. Faça login novamente.', 'error');
        return;
      }

      const todayStr = getLocalDateISO(0);
      let nextReviewDate = getLocalDateISO(180);

      // Respeita data da prova se for anterior a 180 dias
      if (effectiveExamDate && effectiveExamDate > todayStr && effectiveExamDate < nextReviewDate) {
        nextReviewDate = effectiveExamDate;
      }

      const dominatePayload: any = {
        dificuldade: 'Fácil',
        srs_level: 5,
        srs_stability: 180,
        srs_difficulty: 2.0,
        srs_lapses: 0,
        ultima_revisao: todayStr,
        proxima_revisao: nextReviewDate,
      };

      const { error: themeError } = await supabase
        .from('themes')
        .update(dominatePayload)
        .eq('id', theme.id)
        .eq('user_id', session.user.id);

      if (themeError) {
        if (
          typeof themeError.message === 'string' &&
          (themeError.message.includes('srs_stability') ||
            themeError.message.includes('srs_difficulty') ||
            themeError.message.includes('srs_lapses'))
        ) {
          delete dominatePayload.srs_stability;
          delete dominatePayload.srs_difficulty;
          delete dominatePayload.srs_lapses;
          const { error: retryErr } = await supabase
            .from('themes')
            .update(dominatePayload)
            .eq('id', theme.id)
            .eq('user_id', session.user.id);
          if (retryErr) throw retryErr;
        } else {
          throw themeError;
        }
      }

      const { error: prefsSyncError } = await supabase
        .from('user_preferences')
        .update({ last_sync_at: new Date().toISOString() })
        .eq('user_id', session.user.id);

      if (prefsSyncError && import.meta.env.DEV) {
        console.warn('[ThemeDetails] Falha ao atualizar last_sync_at:', prefsSyncError.message);
      }

      await refreshUserData();
      setConfirmDominadoOpen(false);
      showToast('Tema marcado como dominado!', 'success');
      onNavigate(View.DASHBOARD);
    } catch {
      showToast('Erro ao atualizar tema. Tente novamente.', 'error');
    }
  };

  const executeUndoReview = async () => {
    if (!theme || reviewHistory.length === 0) return;
    const lastReview = reviewHistory[0];

    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.user) {
        showToast('Sessão expirada. Faça login novamente.', 'error');
        return;
      }

      const prevTotal = Math.max(0, (theme.questionsTotal || 0) - (lastReview.total_questions || 0));
      const prevCorrect = Math.max(0, (theme.questionsCorrect || 0) - (lastReview.correct_answers || 0));
      const prevRate = prevTotal > 0 ? Math.round((prevCorrect / prevTotal) * 100) : 0;

      const secondLastReview = reviewHistory[1];
      const prevDifficulty = secondLastReview?.difficulty || 'Fácil';
      const prevSrs = Math.max(0, (theme.srsLevel || 0) - 1);

      const localDate = new Date();
      localDate.setMinutes(localDate.getMinutes() - localDate.getTimezoneOffset());
      const todayISO = localDate.toISOString().split('T')[0];

      const prevLastReviewDate = secondLastReview
        ? new Date(secondLastReview.created_at).toISOString().split('T')[0]
        : null;

      const undoPayload: any = {
        total_questoes: prevTotal,
        acertos: prevCorrect,
        taxa_acerto: prevRate,
        srs_level: prevSrs,
        srs_stability: null,
        srs_difficulty: null,
        dificuldade: prevDifficulty,
        proxima_revisao: todayISO,
        ultima_revisao: prevLastReviewDate,
      };

      const { error: themeUpdateError } = await supabase
        .from('themes')
        .update(undoPayload)
        .eq('id', theme.id)
        .eq('user_id', session.user.id);
      if (themeUpdateError) {
        if (
          typeof themeUpdateError.message === 'string' &&
          (themeUpdateError.message.includes('srs_stability') ||
            themeUpdateError.message.includes('srs_difficulty'))
        ) {
          delete undoPayload.srs_stability;
          delete undoPayload.srs_difficulty;
          const { error: retryErr } = await supabase
            .from('themes')
            .update(undoPayload)
            .eq('id', theme.id)
            .eq('user_id', session.user.id);
          if (retryErr) throw retryErr;
        } else {
          throw themeUpdateError;
        }
      }

      const { data: latestCompletedReview, error: fetchReviewError } = await supabase
        .from('reviews')
        .select('id')
        .eq('theme_id', theme.id)
        .eq('user_id', session.user.id)
        .not('data_realizada', 'is', null)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (fetchReviewError) throw fetchReviewError;

      if (latestCompletedReview?.id) {
        const { error: revertReviewError } = await supabase
          .from('reviews')
          .update({ data_realizada: null, taxa_acerto: 0, dificuldade_resultante: null })
          .eq('id', latestCompletedReview.id)
          .eq('user_id', session.user.id);
        if (revertReviewError) throw revertReviewError;
      }

      const { error: deleteHistoryError } = await supabase
        .from('theme_reviews')
        .delete()
        .eq('id', lastReview.id)
        .eq('user_id', session.user.id);
      if (deleteHistoryError) throw deleteHistoryError;

      setConfirmUndoOpen(false);
      await refreshUserData();
      showToast('Última revisão desfeita com sucesso.', 'info');
      onNavigate(View.DASHBOARD);
    } catch {
      showToast('Erro ao desfazer revisão. Tente novamente.', 'error');
    }
  };

  const retentionDelta = React.useMemo(() => {
    if (!theme || reviewHistory.length === 0) return null;
    const lastReview = reviewHistory[0];
    const prevTotal = (theme.questionsTotal || 0) - (lastReview.total_questions || 0);
    const prevCorrect = (theme.questionsCorrect || 0) - (lastReview.correct_answers || 0);
    if (prevTotal <= 0) return null;
    const prevRate = Math.round((prevCorrect / prevTotal) * 100);
    return (theme.retentionRate || 0) - prevRate;
  }, [theme, reviewHistory]);

  if (loading) {
    return (
      <PageLayout
        activeView={View.REVIEWS}
        onNavigate={onNavigate}
        header={<Header title="Carregando..." onBack={() => onNavigate(View.DASHBOARD)} />}
        bottomNav={<Navbar currentView={View.REVIEWS} onNavigate={onNavigate} />}
      >
        <div className="flex h-64 items-center justify-center">
          <span className="material-symbols-outlined animate-spin text-primary-dark dark:text-primary-light text-4xl" aria-hidden="true">progress_activity</span>
        </div>
      </PageLayout>
    );
  }

  if (!theme) {
    return (
      <PageLayout
        activeView={View.REVIEWS}
        onNavigate={onNavigate}
        header={<Header title="Detalhes do Tema" onBack={() => onNavigate(View.DASHBOARD)} />}
        bottomNav={<Navbar currentView={View.REVIEWS} onNavigate={onNavigate} />}
      >
        <div className="flex h-64 flex-col items-center justify-center p-6 text-center">
          <span className="material-symbols-outlined text-slate-400 text-6xl mb-4" aria-hidden="true">search_off</span>
          <h2 className="text-xl font-bold text-slate-700 dark:text-slate-300">Tema não encontrado</h2>
          <p className="text-slate-500 mt-2">Não foi possível carregar os detalhes deste tema.</p>
          <button
            type="button"
            onClick={() => onNavigate(View.DASHBOARD)}
            className="mt-6 px-4 py-2 bg-primary text-white rounded-lg font-bold"
          >
            Voltar ao Início
          </button>
        </div>
      </PageLayout>
    );
  }

  return (
    <PageLayout
      activeView={View.REVIEWS}
      onNavigate={onNavigate}
      header={<Header title="Detalhes do Tema" onBack={() => onNavigate(View.DASHBOARD)} onCalendar={() => onNavigate(View.PLAN)} />}
      bottomNav={<Navbar currentView={View.REVIEWS} onNavigate={onNavigate} />}
    >
      <div className="flex flex-col gap-6 p-4 sm:p-6 lg:p-8 w-full max-w-[1360px] mx-auto pb-10">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="inline-flex items-center rounded-full bg-[#FFF1F2] dark:bg-[#300809] px-2.5 py-0.5 text-xs font-medium text-primary-dark dark:text-primary-light">
                {theme.specialty}
              </span>
              <span className="inline-flex items-center rounded-full bg-slate-100 dark:bg-slate-800 px-2.5 py-0.5 text-xs font-medium text-slate-700 dark:text-slate-300">
                {theme.area}
              </span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight leading-tight">{theme.name}</h1>
          </div>

          {reviewHistory.length > 0 && (
            <button
              type="button"
              onClick={() => setConfirmUndoOpen(true)}
              className="flex items-center gap-2 px-3.5 py-2 bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 border border-red-200 dark:border-red-800 hover:bg-red-100 dark:hover:bg-red-900/40 rounded-xl text-xs font-bold transition-colors self-start md:self-auto"
            >
              <span className="material-symbols-outlined text-sm" aria-hidden="true">undo</span>
              Desfazer Última Revisão
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Coluna esquerda: KPIs + Retenção + Ações */}
          <div className="lg:col-span-7 space-y-6">
            <div className="grid grid-cols-2 gap-4">
              <div className="flex flex-col gap-3 rounded-2xl p-5 bg-surface-light dark:bg-card-dark shadow-sm dark:shadow-card-dark border border-border-light dark:border-border-dark">
                <div className="flex items-center gap-2 text-ink-secondary dark:text-text-secondary">
                  <span className="material-symbols-outlined text-xl" aria-hidden="true">calendar_clock</span>
                  <p className="text-[11px] font-bold uppercase tracking-wider">Próxima Revisão</p>
                </div>
                <div>
                  <p className="text-primary-dark dark:text-primary-light text-lg font-bold leading-tight tabular-nums">
                    {theme.nextReview
                      ? new Date(`${theme.nextReview}T00:00:00`).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' })
                      : 'Sem data'}
                  </p>
                </div>
              </div>
              <div className="flex flex-col gap-3 rounded-2xl p-5 bg-surface-light dark:bg-card-dark shadow-sm dark:shadow-card-dark border border-border-light dark:border-border-dark">
                <div className="flex items-center gap-2 text-ink-secondary dark:text-text-secondary">
                  <span className="material-symbols-outlined text-xl" aria-hidden="true">psychology</span>
                  <p className="text-[11px] font-bold uppercase tracking-wider">Nível SRS</p>
                </div>
                <div>
                  <p className="text-lg font-bold leading-tight tabular-nums">Nível {theme.srsLevel}</p>
                  <div className="flex items-center gap-1.5 mt-1">
                    <span className={`size-2 rounded-full ${theme.accuracy > 70 ? 'bg-emerald-500' : 'bg-orange-500'}`} aria-hidden="true" />
                    <p className="text-xs font-medium">{theme.difficulty}</p>
                  </div>
                </div>
              </div>
            </div>

            <div className="rounded-2xl bg-surface-light dark:bg-card-dark p-6 shadow-sm dark:shadow-card-dark border border-border-light dark:border-border-dark">
              <div className="flex items-center justify-between mb-2">
                <p className="text-ink-secondary dark:text-text-secondary text-sm font-medium">
                  {theme.studyMode === 'free' ? 'Autoavaliação' : 'Taxa de Retenção'}
                </p>
                {theme.studyMode === 'free' ? (
                  <span className="inline-flex items-center rounded-full bg-[#ECFDF5] dark:bg-[#0B2922] px-2.5 py-0.5 text-xs font-bold text-accent-dark dark:text-accent">
                    Estudo Livre
                  </span>
                ) : (
                  retentionDelta !== null && retentionDelta !== 0 && (
                    <div className={`flex items-center gap-1 px-2 py-0.5 rounded text-xs font-bold tabular-nums ${retentionDelta > 0 ? 'text-emerald-600 bg-emerald-500/10' : 'text-red-600 bg-red-500/10'}`}>
                      <span className="material-symbols-outlined text-xs" aria-hidden="true">
                        {retentionDelta > 0 ? 'trending_up' : 'trending_down'}
                      </span>
                      <span>{retentionDelta > 0 ? '+' : ''}{retentionDelta}%</span>
                    </div>
                  )
                )}
              </div>

              {theme.studyMode === 'free' ? (
                <div className="flex flex-col gap-2">
                  <p className="text-lg font-medium text-ink dark:text-[#F5F5F7] capitalize">
                    {theme.selfEvaluation || 'Não avaliado'}
                  </p>
                  <div className="h-2.5 w-full bg-surface-subtle dark:bg-surface-highlight rounded-full overflow-hidden">
                    <div className="h-full bg-accent-dark dark:bg-accent rounded-full transition-all" style={{ width: `${theme.retentionRate}%` }} />
                  </div>
                </div>
              ) : (
                <>
                  <p className="font-display text-4xl font-extrabold leading-tight mb-4 tabular-nums">{theme.retentionRate}%</p>
                  <div className="h-2.5 w-full bg-surface-subtle dark:bg-surface-highlight rounded-full overflow-hidden">
                    <div className="h-full bg-primary rounded-full transition-all" style={{ width: `${theme.retentionRate}%` }} />
                  </div>
                </>
              )}
            </div>

            {adaptiveDosage && (
              <div className="rounded-2xl bg-[#FFF1F2]/60 dark:bg-[#300809]/40 border border-primary/25 p-5 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-primary-dark dark:text-primary-light">
                      Próxima Bateria Recomendada (FSRS + Bayes)
                    </span>
                    {themeBadge && (
                      <PrevalenceBadge
                        level={themeBadge.prevalenceLevel}
                        label={themeBadge.prevalenceLabel}
                        short
                      />
                    )}
                  </div>
                  {theme.srsStability ? (
                    <span className="text-[11px] font-semibold text-ink-secondary dark:text-text-secondary tabular-nums">
                      Estabilidade: {Math.round(theme.srsStability)}d
                    </span>
                  ) : null}
                </div>
                <p className="font-display text-lg font-extrabold text-ink dark:text-[#F5F5F7] tabular-nums">
                  {adaptiveDosage.suggestedQuestions} questões{' '}
                  <span className="text-xs font-bold text-primary-dark dark:text-primary-light">
                    • {adaptiveDosage.label}
                  </span>
                </p>
                <p className="text-xs text-ink-secondary dark:text-text-secondary leading-relaxed">
                  {adaptiveDosage.reason}
                </p>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => {
                  if (!isOnline && !isLocalMode) {
                    showToast('Conecte-se à internet para registrar revisões.', 'warning');
                    return;
                  }
                  setReviewMode(theme.studyMode || 'questions');
                  setReviewDate(getLocalDateISO(0));
                  setNewQuestions('');
                  setNewCorrect('');
                  setNewSelfEvaluation('');
                  setIsReviewing(true);
                }}
                className={`flex items-center justify-center rounded-xl h-12 transition-colors text-white font-display font-bold text-sm shadow-glow-primary ${!isOnline && !isLocalMode ? 'bg-slate-400 cursor-not-allowed' : 'bg-primary hover:bg-primary-dark'}`}
              >
                <span className="mr-2 material-symbols-outlined text-[20px]" aria-hidden="true">play_circle</span>
                Revisar Agora
              </button>

              <button
                type="button"
                onClick={() => setConfirmDominadoOpen(true)}
                className="flex items-center justify-center rounded-xl h-12 border border-border-light dark:border-border-dark-strong bg-surface-light dark:bg-card-dark hover:bg-surface-subtle dark:hover:bg-surface-highlight text-ink dark:text-[#F5F5F7] font-display font-bold text-sm transition-colors"
              >
                <span className="mr-2 material-symbols-outlined text-[20px]" aria-hidden="true">check_circle</span>
                Dominado
              </button>
            </div>
          </div>

          {/* Coluna direita sticky: Sessões Anteriores */}
          <aside className="lg:col-span-5 lg:sticky lg:top-6 rounded-2xl bg-surface-light dark:bg-card-dark border border-border-light dark:border-border-dark shadow-sm dark:shadow-card-dark p-5 sm:p-6 space-y-4">
            <h3 className="text-xs font-bold text-ink-secondary dark:text-text-muted-dark uppercase tracking-widest">
              Sessões Anteriores
            </h3>
            {reviewHistory.length > 0 ? (
              <div className="flex flex-col gap-3">
                {reviewHistory.map((review, index) => (
                  <div key={review.id || index} className="flex items-center justify-between p-4 bg-surface-subtle/60 dark:bg-surface-dark rounded-xl border border-border-light/70 dark:border-border-dark">
                    <div className="flex items-center gap-3">
                      <div className={`flex items-center justify-center w-10 h-10 rounded-full shrink-0 ${review.accuracy_percent >= 80 ? 'bg-emerald-100 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-400' : review.accuracy_percent >= 50 ? 'bg-orange-100 text-orange-600 dark:bg-orange-900/30 dark:text-orange-400' : 'bg-red-100 text-red-600 dark:bg-red-900/30 dark:text-red-400'}`}>
                        <span className="material-symbols-outlined text-xl" aria-hidden="true">
                          {review.accuracy_percent >= 80 ? 'check_circle' : review.accuracy_percent >= 50 ? 'remove_circle' : 'cancel'}
                        </span>
                      </div>
                      <div>
                        <p className="text-ink dark:text-[#F5F5F7] font-bold text-sm">
                          {new Date(review.created_at).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' }).replace('.', '')}
                        </p>
                        <p className="text-ink-secondary dark:text-text-muted-dark text-xs font-medium capitalize">
                          {String(review.difficulty || '').toLowerCase()}
                        </p>
                      </div>
                    </div>
                    <div className="text-right tabular-nums">
                      <p className={`text-lg font-extrabold ${review.accuracy_percent >= 80 ? 'text-emerald-600 dark:text-emerald-400' : review.accuracy_percent >= 50 ? 'text-orange-600 dark:text-orange-400' : 'text-red-500 dark:text-red-400'}`}>
                        {Math.round(review.accuracy_percent)}%
                      </p>
                      <p className="text-ink-secondary dark:text-text-muted-dark text-[11px] font-bold uppercase tracking-wider">Acertos</p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8 text-ink-secondary dark:text-text-muted-dark text-sm italic bg-surface-subtle/50 dark:bg-surface-dark rounded-xl border border-dashed border-border-light dark:border-border-dark">
                Nenhuma revisão registrada ainda.
              </div>
            )}
          </aside>
        </div>
      </div>

      {/* Modal Registrar Revisão */}
      <ModalBase isOpen={isReviewing} onClose={() => setIsReviewing(false)} title="Como foi a revisão?">
        <div className="p-6 space-y-4">
          {adaptiveDosage && (
            <div className="rounded-xl p-3 bg-[#FFF1F2]/70 dark:bg-[#300809]/60 border border-primary/25 space-y-1">
              <p className="text-xs font-bold text-primary-dark dark:text-primary-light tabular-nums">
                Meta sugerida: {adaptiveDosage.suggestedQuestions} questões • {adaptiveDosage.label}
              </p>
              <p className="text-[11px] text-ink-secondary dark:text-text-secondary leading-snug">
                {adaptiveDosage.reason}
              </p>
            </div>
          )}

          <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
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
              <label htmlFor="detail-review-date" className="text-xs font-bold text-slate-600 dark:text-slate-300">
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
                      : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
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
                      : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  Ontem
                </button>
              </div>
            </div>
            <input
              id="detail-review-date"
              type="date"
              max={todayISO}
              value={reviewDate}
              onChange={(e) => setReviewDate(e.target.value)}
              className="w-full h-11 px-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 focus:border-primary outline-none text-sm font-semibold tabular-nums"
            />
            {reviewDateError && (
              <p role="alert" className="text-xs font-semibold text-red-600 dark:text-red-400">
                {reviewDateError}
              </p>
            )}
          </div>

          {reviewMode === 'free' ? (
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: 'revisar' as const, label: 'Preciso Revisar', active: 'bg-red-50 dark:bg-red-900/20 border-red-500 text-red-600' },
                { id: 'razoavel' as const, label: 'Razoável', active: 'bg-orange-50 dark:bg-orange-900/20 border-orange-500 text-orange-600' },
                { id: 'confiante' as const, label: 'Confiante', active: 'bg-emerald-50 dark:bg-emerald-900/20 border-emerald-500 text-emerald-600' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setNewSelfEvaluation(opt.id)}
                  className={`p-2 rounded-xl font-bold text-xs border-2 flex flex-col items-center justify-center gap-1 min-h-[68px] ${
                    newSelfEvaluation === opt.id ? opt.active : 'bg-slate-50 dark:bg-slate-800/60 border-transparent text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <span>{opt.label}</span>
                  {intervalPreviews && (
                    <span className="text-[11px] opacity-80">{intervalPreviews[opt.id].label}</span>
                  )}
                </button>
              ))}
            </div>
          ) : (
            <div className="space-y-3">
              <div>
                <label htmlFor="detail-q" className="block text-sm font-semibold text-slate-600 dark:text-slate-300 mb-1">Questões Feitas</label>
                <input
                  id="detail-q"
                  type="number"
                  min={1}
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-3 outline-none focus:border-primary font-bold"
                  value={newQuestions}
                  onChange={(e) => setNewQuestions(e.target.value)}
                  placeholder={`Ex: ${adaptiveDosage?.suggestedQuestions ?? 20}`}
                />
              </div>
              <div>
                <label htmlFor="detail-c" className="block text-sm font-semibold text-slate-600 dark:text-slate-300 mb-1">Acertos</label>
                <input
                  id="detail-c"
                  type="number"
                  min={0}
                  max={isNaN(parsedQ) ? undefined : parsedQ}
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-3 outline-none focus:border-emerald-500 font-bold text-emerald-600"
                  value={newCorrect}
                  onChange={(e) => setNewCorrect(e.target.value)}
                  placeholder={`Ex: ${Math.round((adaptiveDosage?.suggestedQuestions ?? 20) * (targetAccuracy / 100))}`}
                />
              </div>
              {validationError && (
                <p role="alert" className="text-xs font-semibold text-red-600 dark:text-red-400">
                  {validationError}
                </p>
              )}
              {livePreview && (
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums">
                  <div>
                    <span className="text-slate-500 dark:text-slate-400">Acurácia: </span>
                    <strong className={livePreview.accuracy >= targetAccuracy ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}>
                      {livePreview.accuracy}%
                    </strong>
                  </div>
                  <div className="text-right">
                    <span className="text-slate-500 dark:text-slate-400 block">Próxima revisão (FSRS)</span>
                    <strong className={livePreview.srs.isLapse ? 'text-red-600 dark:text-red-400' : 'text-ink dark:text-[#F5F5F7]'}>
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
              onClick={() => setIsReviewing(false)}
              className="flex-1 py-3 text-slate-600 dark:text-slate-300 font-bold hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={handleLogReview}
              disabled={saving || Boolean(validationError) || Boolean(reviewDateError)}
              className="flex-1 py-3 bg-primary text-white font-bold rounded-xl shadow-lg shadow-primary/20 hover:bg-primary-dark transition-colors disabled:opacity-50"
            >
              {saving ? 'Salvando...' : 'Salvar'}
            </button>
          </div>
        </div>
      </ModalBase>

      {/* Modal Dominado */}
      <ModalBase isOpen={confirmDominadoOpen} onClose={() => setConfirmDominadoOpen(false)} title="Dominar Tema?">
        <div className="p-6 space-y-5">
          <p className="text-slate-600 dark:text-slate-300 text-sm leading-relaxed">
            Tem certeza que deseja marcar este tema como <strong className="text-primary-dark dark:text-primary-light">Dominado</strong>? Ele só voltará para revisão em até 6 meses (ou na data da sua prova, se anterior).
          </p>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => setConfirmDominadoOpen(false)}
              className="flex-1 py-3 text-slate-600 dark:text-slate-300 font-bold bg-slate-100 dark:bg-slate-800 rounded-xl"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={confirmDominate}
              className="flex-1 py-3 bg-primary text-white font-bold rounded-xl hover:bg-primary-dark"
            >
              Sim, Dominado
            </button>
          </div>
        </div>
      </ModalBase>

      {/* Modal Desfazer Revisão */}
      <ModalBase isOpen={confirmUndoOpen} onClose={() => setConfirmUndoOpen(false)} title="Desfazer Última Revisão?">
        <div className="p-6 space-y-5">
          <p className="text-slate-600 dark:text-slate-300 text-sm leading-relaxed">
            Isso reverterá as estatísticas e o agendamento da revisão mais recente deste tema.
          </p>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => setConfirmUndoOpen(false)}
              className="flex-1 py-3 text-slate-600 dark:text-slate-300 font-bold bg-slate-100 dark:bg-slate-800 rounded-xl"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={executeUndoReview}
              className="flex-1 py-3 bg-red-600 hover:bg-red-700 text-white font-bold rounded-xl"
            >
              Desfazer
            </button>
          </div>
        </div>
      </ModalBase>
    </PageLayout>
  );
};

export default ThemeDetails;
