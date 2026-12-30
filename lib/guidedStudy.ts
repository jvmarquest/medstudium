import {
  computeExamStrategy,
  getThemeExamBadge,
  loadExamStrategy,
  sanitizeDailyQuestionGoal,
  saveExamStrategy,
  type EvaluatedLesson,
  type ExamId,
  type ExamStrategyState,
  type ExamTier,
  type PrevalenceLabel,
  type PrevalenceLevel,
  type StudentThemeRow,
  type TargetAccuracy,
} from './examIntelligence.ts';
import { notifyLocalDiskChange } from './localDiskSync.ts';
import { emitStudyMutation } from './studySyncBus.ts';
import {
  calculateNextReview,
  computeAdaptiveQuestionDosage,
  type AdaptiveDosageMode,
  type CalculateNextReviewResult,
  type SelfEvaluation,
} from './srs.ts';

export const SKIPPED_TODAY_STORAGE_KEY = 'medstudium_skipped_today_v1';

export interface DailyDueReviewItem {
  theme: StudentThemeRow;
  themeId: string;
  title: string;
  area: string;
  specialty: string;
  daysOverdue: number;
  isOverdue: boolean;
  accuracy: number | null;
  totalQuestions: number;
  tier: ExamTier | null;
  tierLabel: string | null;
  prevalenceLevel: PrevalenceLevel | null;
  prevalenceLabel: PrevalenceLabel | null;
  prevalenceShortLabel: string | null;
  gapToTarget: number | null;
  divergenceAlert: boolean;
  suggestedQuestions: number;
  dosageMode: AdaptiveDosageMode;
  dosageLabel: string;
  dosageReason: string;
  srsStability: number | null;
  srsDifficulty: number | null;
  srsLapses: number;
}

export type DailyPrimaryAction =
  | {
      kind: 'review';
      review: DailyDueReviewItem;
      reason: string;
    }
  | {
      kind: 'new_lesson';
      lesson: EvaluatedLesson;
      reason: string;
    };

export interface DailyStudyProgress {
  reviewsDueCount: number;
  recommendedCount: number;
  completedTodayCount: number;
  readinessPercent: number;
  readinessLabel: string;
  targetAccuracy: TargetAccuracy;
  selectedExams: ExamId[];
  currentBlock: number;
  dailyQuestionGoal: number;
  questionsDoneToday: number;
  plannedReviewQuestions: number;
  plannedNewQuestions: number;
  plannedTotalQuestions: number;
  remainingQuestionsToGoal: number;
  dailyGoalPercent: number;
  dailyGoalReached: boolean;
}

export interface DailyStudyMission {
  dateISO: string;
  dueReviews: DailyDueReviewItem[];
  recommendedNewLessons: EvaluatedLesson[];
  primaryAction: DailyPrimaryAction | null;
  progress: DailyStudyProgress;
  strategySummary: ReturnType<typeof computeExamStrategy>;
}

export interface BuildDailyStudyMissionInput {
  themes: StudentThemeRow[];
  strategyState?: ExamStrategyState;
  weeklyDays?: number;
  skippedLessonIds?: string[];
  today?: Date;
  maxNewPerDay?: number;
  dailyQuestionGoal?: number;
  questionsDoneToday?: number;
}

export interface CompleteGuidedStudyInput {
  lesson: EvaluatedLesson;
  userId: string;
  studyMode: 'questions' | 'free';
  totalQuestions?: number;
  correctQuestions?: number;
  selfEvaluation?: SelfEvaluation;
  examDate?: string | null;
  targetAccuracy?: TargetAccuracy;
  studyDate?: string;
  client?: any;
}

export interface CompleteGuidedStudyResult {
  success: boolean;
  theme?: any;
  srsResult?: CalculateNextReviewResult;
  accuracy?: number;
  reachedTarget?: boolean;
  gapToTarget?: number;
  limitReached?: boolean;
  error?: string;
  warning?: string;
  strategyState?: ExamStrategyState;
}

interface SkippedStoreRecord {
  date: string;
  lessonIds: string[];
}

const memoryStore = new Map<string, string>();

const safeStorage = {
  getItem(key: string): string | null {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        return window.localStorage.getItem(key);
      }
    } catch {
      // ignora erro de acesso ao storage
    }
    return memoryStore.has(key) ? memoryStore.get(key)! : null;
  },
  setItem(key: string, value: string): void {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(key, value);
        return;
      }
    } catch {
      // ignora erro de acesso ao storage
    }
    memoryStore.set(key, value);
  },
  removeItem(key: string): void {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.removeItem(key);
        return;
      }
    } catch {
      // ignora erro de acesso ao storage
    }
    memoryStore.delete(key);
  },
};

function startOfLocalDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function formatLocalISO(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function parseLocalDate(raw?: string | null): Date | null {
  if (!raw || typeof raw !== 'string') return null;
  const datePart = raw.trim().split('T')[0];
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(datePart);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const parsed = new Date(year, month, day);
  if (
    parsed.getFullYear() !== year ||
    parsed.getMonth() !== month ||
    parsed.getDate() !== day
  ) {
    return null;
  }
  return parsed;
}

function diffDaysLocal(a: Date, b: Date): number {
  const msPerDay = 24 * 60 * 60 * 1000;
  const utcA = Date.UTC(a.getFullYear(), a.getMonth(), a.getDate());
  const utcB = Date.UTC(b.getFullYear(), b.getMonth(), b.getDate());
  return Math.round((utcA - utcB) / msPerDay);
}

// ============================================================================
// 1. PERSISTÊNCIA DIÁRIA DE PULOS (reset automático ao mudar o dia)
// ============================================================================

export function getSkippedLessonIdsToday(today: Date = new Date()): string[] {
  const todayISO = formatLocalISO(startOfLocalDay(today));
  const raw = safeStorage.getItem(SKIPPED_TODAY_STORAGE_KEY);
  if (!raw) return [];

  try {
    const parsed = JSON.parse(raw) as Partial<SkippedStoreRecord>;
    if (!parsed || parsed.date !== todayISO || !Array.isArray(parsed.lessonIds)) {
      return [];
    }
    return Array.from(
      new Set(parsed.lessonIds.filter((id): id is string => typeof id === 'string' && id.length > 0))
    );
  } catch {
    return [];
  }
}

export function getSkippedTodaySnapshot(): { date: string | null; lessonIds: string[] } {
  const raw = safeStorage.getItem(SKIPPED_TODAY_STORAGE_KEY);
  if (!raw) return { date: null, lessonIds: [] };

  try {
    const parsed = JSON.parse(raw) as Partial<SkippedStoreRecord>;
    if (!parsed || typeof parsed.date !== 'string' || !Array.isArray(parsed.lessonIds)) {
      return { date: null, lessonIds: [] };
    }
    return {
      date: parsed.date,
      lessonIds: Array.from(
        new Set(parsed.lessonIds.filter((id): id is string => typeof id === 'string' && id.length > 0))
      ),
    };
  } catch {
    return { date: null, lessonIds: [] };
  }
}

export function setSkippedLessonsForDate(date: string | null, lessonIds: string[]): void {
  const cleanIds = Array.from(
    new Set((lessonIds || []).filter((id): id is string => typeof id === 'string' && id.length > 0))
  );
  if (!date || cleanIds.length === 0) {
    safeStorage.removeItem(SKIPPED_TODAY_STORAGE_KEY);
    notifyLocalDiskChange();
    emitStudyMutation({ store: 'skippedToday', type: 'clear' });
    return;
  }
  const record: SkippedStoreRecord = {
    date,
    lessonIds: cleanIds,
  };
  safeStorage.setItem(SKIPPED_TODAY_STORAGE_KEY, JSON.stringify(record));
  notifyLocalDiskChange();
  emitStudyMutation({ store: 'skippedToday', type: 'save' });
}

export function skipLessonForToday(lessonId: string, today: Date = new Date()): string[] {
  const todayISO = formatLocalISO(startOfLocalDay(today));
  const current = new Set(getSkippedLessonIdsToday(today));
  if (lessonId) {
    current.add(lessonId);
  }
  const nextIds = Array.from(current);
  const record: SkippedStoreRecord = {
    date: todayISO,
    lessonIds: nextIds,
  };
  safeStorage.setItem(SKIPPED_TODAY_STORAGE_KEY, JSON.stringify(record));
  notifyLocalDiskChange();
  emitStudyMutation({ store: 'skippedToday', type: 'save' });
  return nextIds;
}

export function clearSkippedLessonsToday(): void {
  safeStorage.removeItem(SKIPPED_TODAY_STORAGE_KEY);
  notifyLocalDiskChange();
  emitStudyMutation({ store: 'skippedToday', type: 'clear' });
}

// ============================================================================
// 2. MOTOR DA MISSÃO DIÁRIA AUTOMÁTICA (Rota 90% + Meta Diária de Questões)
// ============================================================================

const TIER_WEIGHT: Record<ExamTier, number> = { S: 4, A: 3, B: 2, C: 1 };

/**
 * Soma as questões efetivamente feitas no dia `dateISO` sem contagem dupla:
 * - Ignora revisões retroativas cuja `ultima_revisao` do tema não é `dateISO`.
 * - Inclui temas criados manualmente hoje (`data_estudo_inicial === dateISO`) que não têm linha em `theme_reviews`.
 */
export function computeQuestionsDoneToday(
  themes: StudentThemeRow[],
  todayThemeReviews: Array<{ theme_id?: string | null; total_questions?: number | null }>,
  dateISO: string
): number {
  const safeThemes = Array.isArray(themes) ? themes : [];
  const safeReviews = Array.isArray(todayThemeReviews) ? todayThemeReviews : [];
  const themeById = new Map<string, StudentThemeRow>();

  for (const t of safeThemes) {
    if (t?.id) themeById.set(String(t.id), t);
  }

  let total = 0;
  const countedThemeIds = new Set<string>();

  for (const rev of safeReviews) {
    const q = Math.max(0, Math.round(Number(rev?.total_questions) || 0));
    if (q <= 0) continue;

    const themeId = rev?.theme_id ? String(rev.theme_id) : '';
    const theme = themeId ? themeById.get(themeId) : undefined;
    if (theme) {
      const lastRevPart =
        typeof theme.ultima_revisao === 'string'
          ? theme.ultima_revisao.trim().split('T')[0]
          : null;
      const initPart =
        typeof theme.data_estudo_inicial === 'string'
          ? theme.data_estudo_inicial.trim().split('T')[0]
          : null;
      // Se foi um registro retroativo (ex.: estudou ontem, registrou hoje), não conta na meta de hoje
      if (lastRevPart && lastRevPart !== dateISO) {
        continue;
      }
      if (!lastRevPart && initPart && initPart !== dateISO) {
        continue;
      }
      total += q;
      countedThemeIds.add(themeId);
    } else {
      // Fallback seguro caso o tema não esteja no snapshot local
      total += q;
    }
  }

  // Temas manuais cadastrados hoje sem linha em theme_reviews
  for (const t of safeThemes) {
    const tid = t?.id ? String(t.id) : '';
    if (!tid || countedThemeIds.has(tid)) continue;
    const initPart =
      typeof t.data_estudo_inicial === 'string'
        ? t.data_estudo_inicial.trim().split('T')[0]
        : null;
    if (initPart !== dateISO) continue;
    const q = Math.max(0, Math.round(Number(t.total_questoes) || 0));
    if (q > 0) {
      total += q;
      countedThemeIds.add(tid);
    }
  }

  return total;
}

export function buildDailyStudyMission(
  input: BuildDailyStudyMissionInput
): DailyStudyMission {
  const today = startOfLocalDay(input.today ?? new Date());
  const dateISO = formatLocalISO(today);
  const themes = Array.isArray(input.themes) ? input.themes : [];
  const strategyState = input.strategyState ?? loadExamStrategy();
  const targetAccuracy: TargetAccuracy = strategyState.targetAccuracy === 80 ? 80 : 90;
  const dailyQuestionGoal = sanitizeDailyQuestionGoal(
    input.dailyQuestionGoal ?? strategyState.dailyQuestionGoal
  );
  const questionsDoneToday =
    typeof input.questionsDoneToday === 'number' &&
    Number.isFinite(input.questionsDoneToday) &&
    input.questionsDoneToday > 0
      ? Math.round(input.questionsDoneToday)
      : 0;
  const maxNewPerDayCap =
    typeof input.maxNewPerDay === 'number' && Number.isFinite(input.maxNewPerDay) && input.maxNewPerDay >= 0
      ? Math.floor(input.maxNewPerDay)
      : 6;

  const skippedSet = new Set(input.skippedLessonIds ?? getSkippedLessonIdsToday(today));

  const strategySummary = computeExamStrategy({
    themes,
    selectedExams: strategyState.selectedExams,
    currentBlock: strategyState.currentBlock,
    completedLessonIds: strategyState.completedLessonIds,
    lessonThemeLinks: strategyState.lessonThemeLinks,
    targetAccuracy,
    today,
  });

  // 1. Revisões agendadas para hoje ou atrasadas (SRS)
  const dueReviews: DailyDueReviewItem[] = [];
  let completedTodayCount = 0;

  for (const theme of themes) {
    const lastRevDate = parseLocalDate(theme.ultima_revisao);
    if (lastRevDate && formatLocalISO(lastRevDate) === dateISO) {
      completedTodayCount += 1;
    }

    const nextDate = parseLocalDate(theme.proxima_revisao);
    if (!nextDate) continue;

    const daysDiff = diffDaysLocal(today, nextDate);
    if (daysDiff < 0) continue; // futura

    const totalQ = Math.max(0, Math.round(theme.total_questoes || 0));
    const correctQ = Math.min(totalQ, Math.max(0, Math.round(theme.acertos || 0)));
    const accuracy =
      totalQ > 0
        ? Math.round((correctQ / totalQ) * 100)
        : typeof theme.taxa_acerto === 'number' && Number.isFinite(theme.taxa_acerto)
          ? Math.round(theme.taxa_acerto)
          : null;

    const badge = getThemeExamBadge(
      theme,
      strategyState.selectedExams,
      undefined,
      strategyState.lessonThemeLinks,
      targetAccuracy
    );

    const gapToTarget =
      totalQ > 0 && accuracy !== null ? Math.max(0, targetAccuracy - accuracy) : null;

    const srsStability =
      typeof theme.srs_stability === 'number' && Number.isFinite(theme.srs_stability) && theme.srs_stability > 0
        ? theme.srs_stability
        : null;
    const srsDifficulty =
      typeof theme.srs_difficulty === 'number' && Number.isFinite(theme.srs_difficulty)
        ? theme.srs_difficulty
        : null;
    const srsLapses =
      typeof theme.srs_lapses === 'number' && Number.isFinite(theme.srs_lapses) && theme.srs_lapses > 0
        ? Math.floor(theme.srs_lapses)
        : 0;

    const adaptiveDosage = computeAdaptiveQuestionDosage({
      prevalenceLevel: badge?.prevalenceLevel ?? 'media',
      totalQuestions: totalQ,
      correctQuestions: correctQ,
      recentAccuracy: accuracy,
      targetAccuracy,
      srsStability,
      srsLapses,
      isOverdue: daysDiff > 0,
      maxBoost: badge?.maxBoost ?? 0,
    });

    dueReviews.push({
      theme,
      themeId: String(theme.id),
      title: String(theme.nome || 'Tema sem nome'),
      area: String(theme.grande_area || 'Geral'),
      specialty: String(theme.especialidade || ''),
      daysOverdue: daysDiff,
      isOverdue: daysDiff > 0,
      accuracy,
      totalQuestions: totalQ,
      tier: badge?.tier ?? null,
      tierLabel: badge?.tierLabel ?? null,
      prevalenceLevel: badge?.prevalenceLevel ?? null,
      prevalenceLabel: badge?.prevalenceLabel ?? null,
      prevalenceShortLabel: badge?.prevalenceShortLabel ?? null,
      gapToTarget,
      divergenceAlert: badge?.divergenceAlert ?? false,
      suggestedQuestions: adaptiveDosage.suggestedQuestions,
      dosageMode: adaptiveDosage.mode,
      dosageLabel: adaptiveDosage.label,
      dosageReason: adaptiveDosage.reason,
      srsStability,
      srsDifficulty,
      srsLapses,
    });
  }

  // Prioridade: atrasadas -> Tier MG -> menor acurácia -> nome
  dueReviews.sort((a, b) => {
    if (a.isOverdue !== b.isOverdue) return a.isOverdue ? -1 : 1;
    if (b.daysOverdue !== a.daysOverdue) return b.daysOverdue - a.daysOverdue;
    const tA = a.tier ? TIER_WEIGHT[a.tier] : 0;
    const tB = b.tier ? TIER_WEIGHT[b.tier] : 0;
    if (tB !== tA) return tB - tA;
    const accA = a.accuracy ?? 101;
    const accB = b.accuracy ?? 101;
    if (accA !== accB) return accA - accB;
    return a.title.localeCompare(b.title, 'pt-BR');
  });

  // 2. Orçamento diário de questões (Meta padrão: 100 questões/dia)
  const remainingQuestionsToGoal = Math.max(0, dailyQuestionGoal - questionsDoneToday);
  const plannedReviewQuestions = dueReviews.reduce((sum, r) => sum + r.suggestedQuestions, 0);
  const budgetForNew = Math.max(0, remainingQuestionsToGoal - plannedReviewQuestions);

  // Novas aulas recomendadas (Cronograma MedCof + Bancas MG) ajustadas ao orçamento restante
  const candidates = strategySummary.studyNextQueue.filter(
    (lesson) => !lesson.isCompleted && !lesson.matchedTheme && !skippedSet.has(lesson.id)
  );

  const recommendedNewLessons: EvaluatedLesson[] = [];
  let accumulatedNewQ = 0;

  if (remainingQuestionsToGoal > 0 && budgetForNew > 0 && maxNewPerDayCap > 0) {
    for (const lesson of candidates) {
      if (recommendedNewLessons.length >= maxNewPerDayCap) break;
      if (accumulatedNewQ >= budgetForNew) break;

      const q = Math.max(5, lesson.suggestedQuestions);
      const remainingForNew = budgetForNew - accumulatedNewQ;

      const fitsBudget =
        q <= remainingForNew ||
        (remainingForNew >= 15 && q - remainingForNew <= 10) ||
        (recommendedNewLessons.length === 0 && budgetForNew >= 10 && q <= budgetForNew + 10);

      if (fitsBudget) {
        recommendedNewLessons.push(lesson);
        accumulatedNewQ += q;
      }
    }
  }

  const plannedNewQuestions = recommendedNewLessons.reduce(
    (sum, lesson) => sum + lesson.suggestedQuestions,
    0
  );
  const plannedTotalQuestions = plannedReviewQuestions + plannedNewQuestions;
  const dailyGoalPercent = Math.min(100, Math.round((questionsDoneToday / dailyQuestionGoal) * 100));
  const dailyGoalReached = questionsDoneToday >= dailyQuestionGoal;

  // 3. Ação primária automática (sempre tenta oferecer algo relevante!)
  let primaryAction: DailyPrimaryAction | null = null;
  const topReview = dueReviews[0] ?? null;
  const topLesson = recommendedNewLessons[0] ?? null;

  if (dailyGoalReached && dueReviews.length === 0) {
    primaryAction = null;
  } else if (
    topReview &&
    (topReview.isOverdue || topReview.tier === 'S' || (topReview.gapToTarget ?? 0) > 0 || !topLesson)
  ) {
    const reason = topReview.isOverdue
      ? `Atrasada há ${topReview.daysOverdue}d${topReview.prevalenceLabel ? ` • ${topReview.prevalenceLabel}` : ''}`
      : topReview.gapToTarget && topReview.gapToTarget > 0
        ? `Revisão de hoje • acerto atual ${topReview.accuracy ?? 0}% (meta ${targetAccuracy}%)`
        : 'Revisão agendada para hoje';
    primaryAction = {
      kind: 'review',
      review: topReview,
      reason,
    };
  } else if (topLesson) {
    primaryAction = {
      kind: 'new_lesson',
      lesson: topLesson,
      reason: topLesson.primaryReason,
    };
  } else if (topReview) {
    primaryAction = {
      kind: 'review',
      review: topReview,
      reason: 'Revisão agendada para hoje',
    };
  }

  return {
    dateISO,
    dueReviews,
    recommendedNewLessons,
    primaryAction,
    progress: {
      reviewsDueCount: dueReviews.length,
      recommendedCount: recommendedNewLessons.length,
      completedTodayCount,
      readinessPercent: strategySummary.readinessPercent,
      readinessLabel: strategySummary.readinessLabel,
      targetAccuracy,
      selectedExams: strategySummary.selectedExams,
      currentBlock: strategySummary.currentBlock,
      dailyQuestionGoal,
      questionsDoneToday,
      plannedReviewQuestions,
      plannedNewQuestions,
      plannedTotalQuestions,
      remainingQuestionsToGoal,
      dailyGoalPercent,
      dailyGoalReached,
    },
    strategySummary,
  };
}

// ============================================================================
// 3. REGISTRO DE ESTUDO GUIADO EM 1 CLIQUE (Online + Modo Local Admin)
// ============================================================================

function resolveFreeAccuracy(evalType: SelfEvaluation): number {
  if (evalType === 'confiante') return 90;
  if (evalType === 'razoavel') return 60;
  return 30;
}

export async function completeGuidedLessonStudy(
  input: CompleteGuidedStudyInput
): Promise<CompleteGuidedStudyResult> {
  const { lesson, userId, studyMode } = input;
  const targetAccuracy: TargetAccuracy = input.targetAccuracy === 80 ? 80 : 90;

  if (!lesson?.id || !lesson?.title) {
    return { success: false, error: 'Aula inválida selecionada.' };
  }
  if (!userId) {
    return { success: false, error: 'Sessão inválida. Faça login novamente.' };
  }

  let totalQ = 0;
  let correctQ = 0;
  let accuracy = 0;

  if (studyMode === 'questions') {
    totalQ = Number(input.totalQuestions);
    correctQ = Number(input.correctQuestions);
    if (!Number.isFinite(totalQ) || totalQ <= 0) {
      return { success: false, error: 'Informe um total de questões maior que zero.' };
    }
    if (!Number.isFinite(correctQ) || correctQ < 0 || correctQ > totalQ) {
      return { success: false, error: 'O número de acertos deve estar entre 0 e o total de questões.' };
    }
    totalQ = Math.round(totalQ);
    correctQ = Math.round(correctQ);
    accuracy = Math.round((correctQ / totalQ) * 100);
  } else if (studyMode === 'free') {
    if (!input.selfEvaluation) {
      return { success: false, error: 'Selecione como você se sentiu neste estudo.' };
    }
    accuracy = resolveFreeAccuracy(input.selfEvaluation);
  } else {
    return { success: false, error: 'Modo de estudo inválido.' };
  }

  const todayDate = input.studyDate ? parseLocalDate(input.studyDate) ?? new Date() : new Date();
  const todayStr = formatLocalISO(startOfLocalDay(todayDate));

  const srsResult = calculateNextReview({
    currentLevel: 0,
    evaluation: studyMode === 'free' ? input.selfEvaluation : undefined,
    accuracy: studyMode === 'questions' ? accuracy : undefined,
    examDate: input.examDate,
    targetAccuracy,
    prevalenceLevel: lesson.prevalenceLevel,
    totalQuestions: studyMode === 'questions' ? totalQ : undefined,
    today: startOfLocalDay(todayDate),
  });

  // Importação dinâmica do cliente supabase evita crash de import.meta.env quando testado em Node 24
  let dbClient = input.client;
  if (!dbClient) {
    const mod = await import('../supabase.ts');
    dbClient = mod.supabase;
  }

  const dbTheme: Record<string, any> = {
    user_id: userId,
    nome: lesson.title.trim(),
    especialidade: (lesson.primaryTopicLabel || lesson.area).trim(),
    grande_area: lesson.area,
    data_estudo_inicial: todayStr,
    ultima_revisao: todayStr,
    total_questoes: totalQ,
    acertos: correctQ,
    taxa_acerto: accuracy,
    dificuldade: srsResult.difficulty,
    proxima_revisao: srsResult.nextReviewDate,
    srs_level: srsResult.nextLevel,
    srs_stability: srsResult.stability,
    srs_difficulty: srsResult.fsrsDifficulty,
    srs_lapses: srsResult.lapses,
  };

  if (studyMode === 'free') {
    dbTheme.study_mode = 'free';
    dbTheme.self_evaluation = input.selfEvaluation;
  }

  let { data: themeData, error: themeError } = await dbClient
    .from('themes')
    .insert(dbTheme)
    .select()
    .single();

  // Fallback seguro caso o banco remoto ainda não possua as colunas opcionais
  if (
    themeError &&
    typeof themeError.message === 'string' &&
    (themeError.message.includes('study_mode') ||
      themeError.message.includes('self_evaluation') ||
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
    const retry = await dbClient.from('themes').insert(fallbackTheme).select().single();
    themeData = retry.data;
    themeError = retry.error;
  }

  if (themeError) {
    if (typeof themeError.message === 'string' && themeError.message.includes('Limite do plano gratuito')) {
      return {
        success: false,
        limitReached: true,
        error: 'Limite do plano gratuito atingido (10 temas). Faça upgrade para continuar.',
      };
    }
    return {
      success: false,
      error: 'Não foi possível registrar o estudo agora. Tente novamente.',
    };
  }

  const createdTheme = Array.isArray(themeData) ? themeData[0] : themeData;
  if (!createdTheme?.id) {
    return {
      success: false,
      error: 'Estudo salvo sem identificador de tema retornado.',
    };
  }

  const warnings: string[] = [];

  // Insere revisão concluída para alimentar Heatmap / Evolução em Estatísticas
  const { error: reviewError } = await dbClient.from('reviews').insert({
    theme_id: createdTheme.id,
    user_id: userId,
    data_prevista: todayStr,
    data_realizada: todayStr,
    taxa_acerto: accuracy,
    dificuldade_resultante: srsResult.difficulty,
  });

  if (reviewError) {
    console.warn('[guidedStudy] Falha ao registrar revisão em reviews:', reviewError.message);
    warnings.push('Tema salvo, mas não foi possível registrar a revisão no histórico.');
  }

  // Histórico detalhado (best-effort)
  try {
    const { error: themeReviewError } = await dbClient.from('theme_reviews').insert({
      user_id: userId,
      theme_id: createdTheme.id,
      total_questions: totalQ,
      correct_answers: correctQ,
      accuracy_percent: accuracy,
      difficulty: srsResult.difficulty,
    });
    if (themeReviewError) {
      console.warn('[guidedStudy] Falha ao registrar detalhe em theme_reviews:', themeReviewError.message);
    }
  } catch {
    // tabela auxiliar opcional não bloqueia conclusão
  }

  // Atualiza carimbo de sincronização do usuário (best-effort)
  try {
    const { error: prefError } = await dbClient
      .from('user_preferences')
      .update({ last_sync_at: new Date().toISOString() })
      .eq('user_id', userId);
    if (prefError) {
      console.warn('[guidedStudy] Falha ao atualizar last_sync_at:', prefError.message);
    }
  } catch {
    // não bloqueia se tabela/coluna não existir
  }

  // Atualiza estado local da estratégia (vincula aula <-> tema e marca aula concluída)
  const currentStrategy = loadExamStrategy();
  const nextCompleted = Array.from(new Set([...currentStrategy.completedLessonIds, lesson.id]));
  const nextState = saveExamStrategy({
    ...currentStrategy,
    completedLessonIds: nextCompleted,
    lessonThemeLinks: {
      ...currentStrategy.lessonThemeLinks,
      [lesson.id]: String(createdTheme.id),
    },
  });

  const reachedTarget = accuracy >= targetAccuracy;
  const gapToTarget = Math.max(0, targetAccuracy - accuracy);

  return {
    success: true,
    theme: createdTheme,
    srsResult,
    accuracy,
    reachedTarget,
    gapToTarget,
    ...(warnings.length > 0 ? { warning: warnings.join(' ') } : {}),
    strategyState: nextState,
  };
}
