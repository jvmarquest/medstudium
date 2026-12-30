import React, { useState, useEffect, useMemo } from 'react';
import { useLocation } from 'react-router-dom';
import { View } from '../types';
import { Header, Navbar } from '../components/Layout';
import { PageLayout } from '../components/PageLayout';
import { supabase } from '../supabase';
import { useNetwork } from '../contexts/NetworkContext';
import { generateTopicIllustration } from '../services/imageService';
import { useUser } from '../contexts/UserContext';
import { calculateNextReview } from '../lib/srs';
import {
  getThemeExamBadge,
  linkLessonToTheme,
  loadExamStrategy,
  resolveExamCalendar,
} from '../lib/examIntelligence';
import { useToast } from '../components/Toast';

interface AddThemePrefillState {
  nome?: string;
  grande_area?: string;
  especialidade?: string;
  lessonId?: string;
}

const normalizeAreaMatch = (raw: string, available: string[]): string => {
  const clean = raw.trim();
  if (!clean) return '';
  const lower = clean.toLowerCase();
  const direct = available.find((a) => a.toLowerCase() === lower);
  if (direct) return direct;
  if (lower.includes('cirurgia')) {
    const match = available.find((a) => a.toLowerCase().includes('cirurgia'));
    if (match) return match;
  }
  if (lower.includes('preventiva')) {
    const match = available.find((a) => a.toLowerCase().includes('preventiva'));
    if (match) return match;
  }
  if (lower.includes('ginecologia') || lower.includes('obstetr')) {
    const match = available.find(
      (a) => a.toLowerCase().includes('ginecologia') || a.toLowerCase().includes('obstetr')
    );
    if (match) return match;
  }
  return clean;
};

interface Props {
  onNavigate: (view: View, themeId?: string) => void;
  onBack: () => void;
  onHistory: () => void;
}

const AddTheme: React.FC<Props> = ({ onNavigate, onBack, onHistory }) => {
  const location = useLocation();
  const { isOnline } = useNetwork();
  const { session, profile } = useUser();
  const { showToast } = useToast();

  const [name, setName] = useState('');
  const [specialty, setSpecialty] = useState('');
  const [area, setArea] = useState('');
  const [linkedLessonId, setLinkedLessonId] = useState<string | null>(null);
  const [prefilledFromStrategy, setPrefilledFromStrategy] = useState(false);
  const [prefillApplied, setPrefillApplied] = useState(false);
  const [suggestedAreaExtra, setSuggestedAreaExtra] = useState<string | null>(null);
  const [studyDate, setStudyDate] = useState(() => {
    const localDate = new Date();
    localDate.setMinutes(localDate.getMinutes() - localDate.getTimezoneOffset());
    return localDate.toISOString().split('T')[0];
  });
  const [total, setTotal] = useState<string>('');
  const [correct, setCorrect] = useState<string>('');
  const [studyMode, setStudyMode] = useState<'questions' | 'free'>('questions');
  const [selfEvaluation, setSelfEvaluation] = useState<'confiante' | 'razoavel' | 'revisar' | ''>('');
  const [availableAreas, setAvailableAreas] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);

  const strategyState = useMemo(() => loadExamStrategy(), []);
  const targetAccuracy = strategyState.targetAccuracy;
  const effectiveExamDate = useMemo(
    () => resolveExamCalendar(strategyState.selectedExams).primaryExamDate || profile?.data_prova || null,
    [strategyState.selectedExams, profile?.data_prova]
  );

  const inferredBadge = useMemo(() => {
    const cleanName = name.trim();
    if (cleanName.length < 3) return null;
    return getThemeExamBadge(
      {
        id: 'draft',
        nome: cleanName,
        especialidade: specialty.trim(),
        grande_area: area || undefined,
      },
      strategyState.selectedExams,
      undefined,
      strategyState.lessonThemeLinks,
      targetAccuracy
    );
  }, [name, specialty, area, strategyState.selectedExams, strategyState.lessonThemeLinks, targetAccuracy]);

  useEffect(() => {
    const areas = profile?.especialidades || session?.user.user_metadata?.specialties || [];
    setAvailableAreas(areas);

    if (prefillApplied) return;
    const state = (location.state as AddThemePrefillState | null) || null;
    const params = new URLSearchParams(location.search);

    const pNome = state?.nome || params.get('nome') || '';
    const pArea = state?.grande_area || params.get('area') || '';
    const pEsp = state?.especialidade || params.get('especialidade') || '';
    const pLessonId = state?.lessonId || params.get('lessonId') || '';

    if (pNome || pArea || pEsp || pLessonId) {
      if (pNome) setName(pNome);
      if (pEsp) setSpecialty(pEsp);
      if (pLessonId) setLinkedLessonId(pLessonId);
      if (pArea) {
        const matched = normalizeAreaMatch(pArea, areas);
        setArea(matched);
        if (!areas.includes(matched)) {
          setSuggestedAreaExtra(matched);
        }
      }
      setPrefilledFromStrategy(true);
      setPrefillApplied(true);
    }
  }, [profile, session, location.state, location.search, prefillApplied]);

  const parsedTotal = parseInt(total, 10) || 0;
  const parsedCorrect = parseInt(correct, 10) || 0;

  const questionsValidationError =
    studyMode === 'questions' && (total !== '' || correct !== '')
      ? parsedTotal < 0 || parsedCorrect < 0
        ? 'Os valores não podem ser negativos.'
        : parsedCorrect > parsedTotal
          ? 'Os acertos não podem ser maiores que o total de questões.'
          : null
      : null;

  const preview = useMemo(() => {
    const accuracy =
      studyMode === 'questions'
        ? parsedTotal > 0 && parsedCorrect <= parsedTotal
          ? Math.round((parsedCorrect / parsedTotal) * 100)
          : 0
        : selfEvaluation === 'confiante'
          ? 100
          : selfEvaluation === 'razoavel'
            ? 70
            : selfEvaluation === 'revisar'
              ? 30
              : 0;

    const baseDate = new Date(`${studyDate}T00:00:00`);
    const srs = calculateNextReview({
      currentLevel: 0,
      evaluation: studyMode === 'free' ? (selfEvaluation || 'revisar') : undefined,
      accuracy: studyMode === 'questions' ? accuracy : undefined,
      examDate: effectiveExamDate,
      targetAccuracy,
      prevalenceLevel: inferredBadge?.prevalenceLevel ?? 'media',
      totalQuestions: studyMode === 'questions' ? parsedTotal : undefined,
      today: isNaN(baseDate.getTime()) ? new Date() : baseDate,
    });

    return { accuracy, srs };
  }, [
    studyMode,
    parsedTotal,
    parsedCorrect,
    selfEvaluation,
    studyDate,
    effectiveExamDate,
    targetAccuracy,
    inferredBadge?.prevalenceLevel,
  ]);

  const nextReviewLabel = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const target = new Date(`${preview.srs.nextReviewDate}T00:00:00`);
    if (target.getTime() === today.getTime()) return 'Hoje';
    if (target.getTime() === tomorrow.getTime()) return 'Amanhã';
    return target.toLocaleDateString('pt-BR', { day: 'numeric', month: 'numeric' });
  }, [preview.srs.nextReviewDate]);

  const persistSuccess = async (themeId: string, userId: string): Promise<string | null> => {
    const { error: reviewError } = await supabase.from('reviews').insert({
      theme_id: themeId,
      user_id: userId,
      data_prevista: preview.srs.nextReviewDate,
      taxa_acerto: null,
      dificuldade_resultante: null,
    });

    generateTopicIllustration(name.trim(), themeId).catch(() => {});

    const { error: syncError } = await supabase
      .from('user_preferences')
      .update({ last_sync_at: new Date().toISOString() })
      .eq('user_id', userId);

    if (reviewError) {
      return 'Tema salvo, mas não foi possível agendar a revisão inicial.';
    }
    if (syncError && import.meta.env.DEV) {
      console.warn('[AddTheme] Falha ao atualizar last_sync_at:', syncError.message);
    }
    return null;
  };

  const handleSubmit = async () => {
    if (!name.trim() || !specialty.trim() || !area) {
      showToast('Preencha nome do tema, especialidade e grande área.', 'warning');
      return;
    }
    if (studyMode === 'free' && !selfEvaluation) {
      showToast('Selecione como você se sentiu neste estudo.', 'warning');
      return;
    }
    if (questionsValidationError) {
      showToast(questionsValidationError, 'warning');
      return;
    }

    setLoading(true);
    try {
      const { data: userData, error: userError } = await supabase.auth.getUser();
      const userId = userData?.user?.id;
      if (userError || !userId) {
        showToast('Sessão expirada. Faça login novamente.', 'error');
        return;
      }

      const t = studyMode === 'questions' ? parsedTotal : 0;
      const c = studyMode === 'questions' ? parsedCorrect : 0;

      const dbTheme: any = {
        user_id: userId,
        nome: name.trim(),
        especialidade: specialty.trim(),
        grande_area: area,
        data_estudo_inicial: studyDate,
        ultima_revisao: studyDate,
        total_questoes: t,
        acertos: c,
        taxa_acerto: preview.accuracy,
        dificuldade: preview.srs.difficulty,
        proxima_revisao: preview.srs.nextReviewDate,
        srs_level: preview.srs.nextLevel,
        srs_stability: preview.srs.stability,
        srs_difficulty: preview.srs.fsrsDifficulty,
        srs_lapses: preview.srs.lapses,
      };

      if (studyMode === 'free') {
        dbTheme.study_mode = 'free';
        dbTheme.self_evaluation = selfEvaluation;
      }

      let { data: themeData, error: themeError } = await supabase
        .from('themes')
        .insert(dbTheme)
        .select()
        .single();

      if (
        themeError &&
        themeError.message &&
        (themeError.message.includes('self_evaluation') ||
          themeError.message.includes('study_mode') ||
          themeError.message.includes('ultima_revisao') ||
          themeError.message.includes('srs_stability') ||
          themeError.message.includes('srs_difficulty') ||
          themeError.message.includes('srs_lapses'))
      ) {
        const fallbackTheme = { ...dbTheme };
        delete fallbackTheme.study_mode;
        delete fallbackTheme.self_evaluation;
        if (themeError.message.includes('ultima_revisao')) {
          delete fallbackTheme.ultima_revisao;
        }
        if (
          themeError.message.includes('srs_stability') ||
          themeError.message.includes('srs_difficulty') ||
          themeError.message.includes('srs_lapses')
        ) {
          delete fallbackTheme.srs_stability;
          delete fallbackTheme.srs_difficulty;
          delete fallbackTheme.srs_lapses;
        }
        const retry = await supabase.from('themes').insert(fallbackTheme).select().single();
        themeData = retry.data;
        themeError = retry.error;
      }

      if (themeError) {
        if (themeError.message?.includes('fetch') || themeError.message?.includes('connection') || !isOnline) {
          showToast('Erro de conexão. Verifique sua internet e tente novamente.', 'error');
          return;
        }
        if (themeError.code === '42501' || themeError.code === 'PGRST301') {
          showToast('Sessão expirada ou sem permissão. Faça login novamente.', 'error');
          return;
        }
        showToast('Não foi possível salvar o tema. Tente novamente.', 'error');
        return;
      }

      if (themeData) {
        if (linkedLessonId) {
          linkLessonToTheme(linkedLessonId, themeData.id);
        }
        const warning = await persistSuccess(themeData.id, userId);
        if (warning) {
          showToast(warning, 'warning');
        } else {
          showToast('Tema salvo e revisão agendada!', 'success');
        }
        onNavigate(View.DASHBOARD);
      }
    } finally {
      setLoading(false);
    }
  };

  const difficulty = preview.srs.difficulty;
  const difficultyColor = difficulty === 'Fácil' ? 'text-emerald-500' : difficulty === 'Médio' ? 'text-orange-500' : 'text-red-500';
  const difficultyBg = difficulty === 'Fácil' ? 'bg-emerald-500' : difficulty === 'Médio' ? 'bg-orange-500' : 'bg-red-500';

  const header = <Header title="Novo Tema" onBack={onBack} onHistory={onHistory} />;

  return (
    <PageLayout
      header={header}
      activeView={View.ADD_THEME}
      onNavigate={onNavigate}
      bottomNav={<Navbar currentView={View.ADD_THEME} onNavigate={onNavigate} />}
    >
      <div className="flex flex-col min-h-full bg-background-light dark:bg-background-dark text-ink dark:text-[#F5F5F7]">
        <div className="w-full max-w-[1280px] mx-auto p-4 sm:p-6 lg:p-8 pb-28 lg:pb-10">
          {prefilledFromStrategy && (
            <div className="mb-6 flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-[#FFF1F2] dark:bg-[#300809] border border-primary/25 text-xs">
              <div className="flex items-center gap-2 text-primary-dark dark:text-primary-light font-semibold">
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">auto_awesome</span>
                <span>Pré-preenchido pelo Cronograma MedCof / Rota 90%</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setName('');
                  setSpecialty('');
                  setArea('');
                  setLinkedLessonId(null);
                  setSuggestedAreaExtra(null);
                  setPrefilledFromStrategy(false);
                }}
                className="font-bold text-primary-dark dark:text-primary-light hover:underline shrink-0"
              >
                Limpar
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Coluna esquerda: Formulário estruturado em cards */}
            <div className="lg:col-span-7 space-y-6">
              <section className="rounded-2xl bg-surface-light dark:bg-card-dark border border-border-light dark:border-border-dark shadow-sm dark:shadow-card-dark p-5 sm:p-6 space-y-5">
                <div>
                  <h2 className="font-display text-base font-extrabold text-ink dark:text-[#F5F5F7]">
                    Identificação do Tema
                  </h2>
                  <p className="text-xs text-ink-secondary dark:text-text-muted-dark">
                    Informe o tópico estudado, sua especialidade e grande área
                  </p>
                </div>

                <div className="space-y-2">
                  <label htmlFor="add-theme-name" className="block text-sm font-semibold">Nome do Tema</label>
                  <input
                    id="add-theme-name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full h-12 px-4 rounded-xl bg-surface-subtle/60 dark:bg-surface-dark border border-border-light dark:border-border-dark focus:border-primary focus:ring-1 focus:ring-primary placeholder-ink-secondary/60 outline-none"
                    placeholder="ex: Infarto Agudo do Miocárdio"
                    type="text"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label htmlFor="add-theme-spec" className="block text-sm font-semibold">Especialidade</label>
                    <input
                      id="add-theme-spec"
                      value={specialty}
                      onChange={(e) => setSpecialty(e.target.value)}
                      className="w-full h-12 px-4 rounded-xl bg-surface-subtle/60 dark:bg-surface-dark border border-border-light dark:border-border-dark focus:border-primary focus:ring-1 focus:ring-primary placeholder-ink-secondary/60 outline-none"
                      placeholder="ex: Cardiologia"
                      type="text"
                    />
                  </div>
                  <div className="space-y-2">
                    <label htmlFor="add-theme-area" className="block text-sm font-semibold">Grande Área</label>
                    <div className="relative">
                      <select
                        id="add-theme-area"
                        value={area}
                        onChange={(e) => setArea(e.target.value)}
                        className="w-full h-12 px-4 pr-10 rounded-xl bg-surface-subtle/60 dark:bg-surface-dark border border-border-light dark:border-border-dark focus:border-primary focus:ring-1 focus:ring-primary appearance-none outline-none bg-none"
                      >
                        <option value="" disabled>Selecionar</option>
                        {suggestedAreaExtra && !availableAreas.includes(suggestedAreaExtra) && (
                          <option value={suggestedAreaExtra}>
                            {suggestedAreaExtra} (sugerida)
                          </option>
                        )}
                        {availableAreas.map((a) => (
                          <option key={a} value={a}>{a}</option>
                        ))}
                      </select>
                      <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-ink-secondary" aria-hidden="true">
                        <span className="material-symbols-outlined">arrow_drop_down</span>
                      </div>
                    </div>
                  </div>
                </div>
              </section>

              <section className="rounded-2xl bg-surface-light dark:bg-card-dark border border-border-light dark:border-border-dark shadow-sm dark:shadow-card-dark p-5 sm:p-6 space-y-5">
                <div>
                  <h2 className="font-display text-base font-extrabold text-ink dark:text-[#F5F5F7]">
                    Modo e Dados de Desempenho
                  </h2>
                  <p className="text-xs text-ink-secondary dark:text-text-muted-dark">
                    Registre questões feitas ou sua autoavaliação para agendar o SRS
                  </p>
                </div>

                <div className="space-y-2">
                  <label className="block text-sm font-semibold">Modo de Estudo</label>
                  <div className="grid grid-cols-2 gap-2 p-1 bg-surface-subtle dark:bg-surface-dark rounded-xl border border-border-light/70 dark:border-border-dark">
                    <button
                      type="button"
                      onClick={() => setStudyMode('questions')}
                      className={`py-2.5 rounded-lg text-sm font-bold transition-all ${studyMode === 'questions' ? 'bg-surface-light dark:bg-surface-highlight shadow-sm text-primary-dark dark:text-primary-light' : 'text-ink-secondary dark:text-text-secondary'}`}
                    >
                      Por Questões
                    </button>
                    <button
                      type="button"
                      onClick={() => setStudyMode('free')}
                      className={`py-2.5 rounded-lg text-sm font-bold transition-all ${studyMode === 'free' ? 'bg-surface-light dark:bg-surface-highlight shadow-sm text-primary-dark dark:text-primary-light' : 'text-ink-secondary dark:text-text-secondary'}`}
                    >
                      Estudo Livre
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  <label htmlFor="add-theme-date" className="block text-sm font-semibold">Data do Estudo</label>
                  <input
                    id="add-theme-date"
                    type="date"
                    value={studyDate}
                    onChange={(e) => setStudyDate(e.target.value)}
                    className="w-full h-12 px-4 rounded-xl bg-surface-subtle/60 dark:bg-surface-dark border border-border-light dark:border-border-dark focus:border-primary outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  {studyMode === 'questions' ? (
                    <>
                      <div className="space-y-2">
                        <label htmlFor="add-theme-total" className="block text-sm font-semibold">Total de Questões</label>
                        <input
                          id="add-theme-total"
                          className="w-full h-14 px-4 text-center text-lg font-bold tabular-nums rounded-xl bg-surface-subtle/60 dark:bg-surface-dark border border-border-light dark:border-border-dark focus:border-primary outline-none"
                          inputMode="numeric"
                          min={0}
                          placeholder="0"
                          type="number"
                          value={total}
                          onChange={(e) => setTotal(e.target.value)}
                        />
                      </div>
                      <div className="space-y-2">
                        <label htmlFor="add-theme-correct" className="block text-sm font-semibold text-[#047857] dark:text-[#34D399]">Acertos</label>
                        <input
                          id="add-theme-correct"
                          className="w-full h-14 px-4 text-center text-lg font-bold tabular-nums rounded-xl bg-surface-subtle/60 dark:bg-surface-dark border border-border-light dark:border-border-dark focus:border-[#059669] text-[#047857] dark:text-[#34D399] outline-none"
                          inputMode="numeric"
                          min={0}
                          placeholder="0"
                          type="number"
                          value={correct}
                          onChange={(e) => setCorrect(e.target.value)}
                        />
                      </div>
                      {questionsValidationError && (
                        <p role="alert" className="col-span-2 text-xs font-semibold text-red-600 dark:text-red-400">
                          {questionsValidationError}
                        </p>
                      )}
                    </>
                  ) : (
                    <div className="col-span-2 space-y-2">
                      <label className="block text-sm font-semibold">Como você se sentiu?</label>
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
                            className={`h-14 rounded-xl font-bold text-sm border-2 transition-colors ${
                              selfEvaluation === opt.id
                                ? opt.active
                                : 'bg-surface-subtle/60 dark:bg-surface-dark border-border-light dark:border-border-dark text-ink-secondary dark:text-text-secondary'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </section>
            </div>

            {/* Coluna direita sticky: Prévia SRS + Ações Desktop */}
            <aside className="lg:col-span-5 lg:sticky lg:top-6 space-y-4">
              <div className="rounded-2xl bg-surface-light dark:bg-card-dark border border-border-light dark:border-border-dark shadow-sm dark:shadow-card-dark p-6 space-y-5">
                <div className="flex items-center gap-2">
                  <span className="size-9 rounded-xl bg-[#FFF1F2] dark:bg-[#300809] text-primary-dark dark:text-primary-light flex items-center justify-center shrink-0">
                    <span className="material-symbols-outlined text-xl" aria-hidden="true">analytics</span>
                  </span>
                  <div>
                    <h3 className="font-display text-base font-extrabold">Prévia da Repetição Espaçada</h3>
                    <p className="text-xs text-ink-secondary dark:text-text-muted-dark">
                      Cálculo automático da próxima revisão
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4 pt-1">
                  <div className="rounded-xl p-4 bg-surface-subtle/70 dark:bg-surface-dark border border-border-light/70 dark:border-border-dark flex flex-col gap-1">
                    <span className="text-[11px] font-bold text-ink-secondary dark:text-text-muted-dark uppercase tracking-wide">
                      Dificuldade
                    </span>
                    <div className="flex items-baseline gap-2">
                      <span className={`font-display text-xl font-extrabold ${difficultyColor}`}>{difficulty}</span>
                      <span className={`text-xs font-bold tabular-nums ${difficultyColor}`}>{preview.accuracy}%</span>
                    </div>
                    <div className="w-full bg-border-light/70 dark:bg-surface-highlight h-1.5 rounded-full mt-2 overflow-hidden">
                      <div className={`${difficultyBg} h-full rounded-full transition-all duration-500`} style={{ width: `${preview.accuracy}%` }} />
                    </div>
                  </div>
                  <div className="rounded-xl p-4 bg-surface-subtle/70 dark:bg-surface-dark border border-border-light/70 dark:border-border-dark flex flex-col gap-1">
                    <span className="text-[11px] font-bold text-ink-secondary dark:text-text-muted-dark uppercase tracking-wide">
                      Próxima Revisão
                    </span>
                    <span className="font-display text-xl font-extrabold capitalize tabular-nums">{nextReviewLabel}</span>
                    <span className="text-[11px] text-primary-dark dark:text-primary-light mt-1 font-semibold">
                      {preview.srs.cappedByExam ? 'Ajustada à data da prova' : `Intervalo de ${preview.srs.intervalDays}d`}
                    </span>
                  </div>
                </div>

                <div className="hidden lg:flex flex-col gap-2.5 pt-2 border-t border-border-light/70 dark:border-border-dark">
                  <button
                    type="button"
                    onClick={handleSubmit}
                    disabled={loading || !name.trim() || !specialty.trim() || !area || Boolean(questionsValidationError)}
                    className="w-full h-12 bg-primary hover:bg-primary-dark disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-xl font-display font-bold text-sm shadow-glow-primary flex items-center justify-center gap-2 transition-colors"
                  >
                    <span className="material-symbols-outlined text-[20px]" aria-hidden="true">save</span>
                    {loading ? 'Salvando...' : 'Salvar Tema'}
                  </button>
                  <button
                    type="button"
                    onClick={onBack}
                    className="w-full h-11 bg-surface-subtle dark:bg-surface-highlight hover:border-border-dark-strong border border-border-light dark:border-border-dark text-ink dark:text-[#F5F5F7] rounded-xl font-bold text-sm transition-colors"
                  >
                    Cancelar
                  </button>
                </div>
              </div>
            </aside>
          </div>
        </div>

        {/* Barra inferior fixa apenas no mobile */}
        <div className="lg:hidden fixed bottom-[84px] left-0 right-0 px-4 z-10 w-full max-w-md mx-auto pointer-events-none">
          <button
            type="button"
            onClick={handleSubmit}
            disabled={loading || !name.trim() || !specialty.trim() || !area || Boolean(questionsValidationError)}
            className="pointer-events-auto w-full h-14 bg-primary hover:bg-primary-dark disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-xl font-bold text-lg shadow-lg shadow-primary/25 flex items-center justify-center gap-2 transition-colors"
          >
            <span className="material-symbols-outlined" aria-hidden="true">save</span>
            {loading ? 'Salvando...' : 'Salvar Tema'}
          </button>
        </div>
      </div>
    </PageLayout>
  );
};

export default AddTheme;
