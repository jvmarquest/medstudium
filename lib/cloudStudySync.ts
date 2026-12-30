import { isLocalMode, supabase } from '../supabase';
import {
  ALL_EXAMS,
  clearExamStrategy,
  loadExamStrategy,
  sanitizeDailyQuestionGoal,
  saveExamStrategy,
  type ExamId,
  type ExamStrategyState,
  type TargetAccuracy,
} from './examIntelligence';
import {
  clearMockExams,
  loadMockExams,
  saveMockExams,
  type MockExamAreaBreakdown,
  type MockExamEntry,
} from './mockExams';
import {
  clearFocusSessions,
  loadFocusSessions,
  saveFocusSessions,
  type FocusSessionEntry,
} from './achievements';
import {
  clearSkippedLessonsToday,
  getSkippedTodaySnapshot,
  setSkippedLessonsForDate,
} from './guidedStudy';
import {
  emitStudyHydrated,
  registerStudyCloudSyncHandler,
  runWithoutCloudSync,
  type StudyStoreMutation,
} from './studySyncBus';

export const CACHE_OWNER_KEY = 'medstudium_study_cache_owner_v1';
export const DIRTY_KEY = 'medstudium_study_dirty_v1';

type SyncStoreKey = 'examStrategy' | 'mockExams' | 'focusSessions';

const STRATEGY_DEBOUNCE_MS = 300;
const VALID_EXAMS = new Set<ExamId>(ALL_EXAMS);

let activeUserId: string | null = null;
let lastHydratedUserId: string | null = null;
let hydrationInFlight: { userId: string; promise: Promise<void> } | null = null;
let strategyDebounceTimer: number | null = null;
let pendingStrategySync = false;
let listenersRegistered = false;

const storeQueues: Record<'mockExams' | 'focusSessions', Promise<void>> = {
  mockExams: Promise.resolve(),
  focusSessions: Promise.resolve(),
};

// ============================================================================
// Helpers de storage seguro (navegador)
// ============================================================================

function getBrowserStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    // storage indisponível
  }
  return null;
}

function safeGetItem(key: string): string | null {
  try {
    return getBrowserStorage()?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

function safeSetItem(key: string, value: string): void {
  try {
    getBrowserStorage()?.setItem(key, value);
  } catch {
    // ignora quota/acesso
  }
}

function safeRemoveItem(key: string): void {
  try {
    getBrowserStorage()?.removeItem(key);
  } catch {
    // ignora acesso
  }
}

function readDirtyStores(): Set<SyncStoreKey> {
  const raw = safeGetItem(DIRTY_KEY);
  if (!raw) return new Set();
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return new Set();
    const valid = parsed.filter(
      (item): item is SyncStoreKey =>
        item === 'examStrategy' || item === 'mockExams' || item === 'focusSessions'
    );
    return new Set(valid);
  } catch {
    return new Set();
  }
}

function writeDirtyStores(set: Set<SyncStoreKey>): void {
  if (set.size === 0) {
    safeRemoveItem(DIRTY_KEY);
    return;
  }
  safeSetItem(DIRTY_KEY, JSON.stringify(Array.from(set)));
}

function markStoreDirty(store: SyncStoreKey): void {
  const dirty = readDirtyStores();
  dirty.add(store);
  writeDirtyStores(dirty);
}

function clearStoreDirty(store: SyncStoreKey): void {
  const dirty = readDirtyStores();
  if (!dirty.has(store)) return;
  dirty.delete(store);
  writeDirtyStores(dirty);
}

function clearAllDirtyStores(): void {
  safeRemoveItem(DIRTY_KEY);
}

function cancelStrategyDebounce(): void {
  if (strategyDebounceTimer !== null && typeof window !== 'undefined') {
    window.clearTimeout(strategyDebounceTimer);
  }
  strategyDebounceTimer = null;
  pendingStrategySync = false;
}

function enqueueStoreOp(store: 'mockExams' | 'focusSessions', task: () => Promise<void>): void {
  storeQueues[store] = storeQueues[store]
    .catch(() => {})
    .then(task)
    .catch((err) => {
      console.warn(`[cloudStudySync] Erro em operação de ${store}:`, err);
    });
}

// ============================================================================
// Mapeadores snake_case (Postgres) <-> camelCase (Frontend)
// ============================================================================

function sanitizeExamsList(raw: unknown): ExamId[] {
  if (!Array.isArray(raw)) return [...ALL_EXAMS];
  const valid = raw.filter((e): e is ExamId => typeof e === 'string' && VALID_EXAMS.has(e as ExamId));
  return valid.length > 0 ? Array.from(new Set(valid)) : [...ALL_EXAMS];
}

function sanitizeStringArray(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return Array.from(new Set(raw.filter((x): x is string => typeof x === 'string' && x.length > 0)));
}

function sanitizeLessonLinks(raw: unknown): Record<string, string> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const result: Record<string, string> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof k === 'string' && typeof v === 'string' && k && v) {
      result[k] = v;
    }
  }
  return result;
}

export function mapStrategyToRow(
  userId: string,
  strategy: ExamStrategyState,
  skipped: { date: string | null; lessonIds: string[] }
): Record<string, any> {
  const cleanSkippedIds = sanitizeStringArray(skipped.lessonIds);
  return {
    user_id: userId,
    selected_exams: sanitizeExamsList(strategy.selectedExams),
    current_block: Math.min(26, Math.max(1, Math.floor(Number(strategy.currentBlock) || 1))),
    completed_lesson_ids: sanitizeStringArray(strategy.completedLessonIds),
    lesson_theme_links: sanitizeLessonLinks(strategy.lessonThemeLinks),
    target_accuracy: strategy.targetAccuracy === 80 ? 80 : 90,
    daily_question_goal: sanitizeDailyQuestionGoal(strategy.dailyQuestionGoal),
    skipped_date: skipped.date && cleanSkippedIds.length > 0 ? skipped.date : null,
    skipped_lesson_ids: skipped.date && cleanSkippedIds.length > 0 ? cleanSkippedIds : [],
    updated_at: new Date().toISOString(),
  };
}

export function mapRowToStrategy(row: Record<string, any>): {
  strategy: ExamStrategyState;
  skippedDate: string | null;
  skippedLessonIds: string[];
} {
  const targetRaw = row.target_accuracy ?? row.targetAccuracy;
  const targetAccuracy: TargetAccuracy = Number(targetRaw) === 80 ? 80 : 90;
  const blockRaw = Number(row.current_block ?? row.currentBlock ?? 1);
  const currentBlock = Number.isFinite(blockRaw)
    ? Math.min(26, Math.max(1, Math.floor(blockRaw)))
    : 1;

  const skippedDateRaw = row.skipped_date ?? row.skippedDate ?? null;
  const skippedDate =
    typeof skippedDateRaw === 'string' && skippedDateRaw.trim()
      ? skippedDateRaw.trim().split('T')[0]
      : null;

  return {
    strategy: {
      selectedExams: sanitizeExamsList(row.selected_exams ?? row.selectedExams),
      currentBlock,
      completedLessonIds: sanitizeStringArray(
        row.completed_lesson_ids ?? row.completedLessonIds
      ),
      lessonThemeLinks: sanitizeLessonLinks(
        row.lesson_theme_links ?? row.lessonThemeLinks
      ),
      targetAccuracy,
      dailyQuestionGoal: sanitizeDailyQuestionGoal(
        row.daily_question_goal ?? row.dailyQuestionGoal
      ),
    },
    skippedDate,
    skippedLessonIds: sanitizeStringArray(row.skipped_lesson_ids ?? row.skippedLessonIds),
  };
}

export function mapMockExamToRow(userId: string, entry: MockExamEntry): Record<string, any> {
  const now = new Date().toISOString();
  const totalQuestions = Math.max(1, Math.round(Number(entry.totalQuestions) || 0));
  const correctAnswers = Math.min(
    totalQuestions,
    Math.max(0, Math.round(Number(entry.correctAnswers) || 0))
  );
  const accuracy =
    typeof entry.accuracy === 'number' && Number.isFinite(entry.accuracy)
      ? Math.min(100, Math.max(0, Math.round(entry.accuracy)))
      : Math.round((correctAnswers / totalQuestions) * 100);

  return {
    user_id: userId,
    id: String(entry.id),
    kind: entry.kind === 'simulado' ? 'simulado' : 'prova_antiga',
    institution: String(entry.institution || '').trim(),
    exam_id: entry.examId && VALID_EXAMS.has(entry.examId) ? entry.examId : null,
    year:
      typeof entry.year === 'number' && Number.isFinite(entry.year)
        ? Math.round(entry.year)
        : null,
    title: String(entry.title || entry.institution || '').trim(),
    date: String(entry.date).trim().split('T')[0],
    total_questions: totalQuestions,
    correct_answers: correctAnswers,
    accuracy,
    duration_minutes:
      typeof entry.durationMinutes === 'number' && Number.isFinite(entry.durationMinutes)
        ? Math.round(entry.durationMinutes)
        : null,
    notes:
      typeof entry.notes === 'string' && entry.notes.trim() ? entry.notes.trim() : null,
    area_breakdown:
      entry.areaBreakdown && typeof entry.areaBreakdown === 'object'
        ? entry.areaBreakdown
        : null,
    created_at:
      typeof entry.createdAt === 'string' && entry.createdAt.trim() ? entry.createdAt : now,
    updated_at: now,
  };
}

export function mapRowToMockExam(row: Record<string, any>): MockExamEntry | null {
  if (!row || typeof row !== 'object') return null;
  const id = typeof row.id === 'string' && row.id.trim() ? row.id.trim() : null;
  const title = typeof row.title === 'string' ? row.title.trim() : '';
  const institution = typeof row.institution === 'string' ? row.institution.trim() : '';
  const dateRaw = typeof row.date === 'string' ? row.date.trim().split('T')[0] : '';
  const totalQuestions = Number(row.total_questions ?? row.totalQuestions);
  const correctAnswers = Number(row.correct_answers ?? row.correctAnswers);

  if (
    !id ||
    !title ||
    !institution ||
    !dateRaw ||
    !Number.isFinite(totalQuestions) ||
    totalQuestions <= 0 ||
    !Number.isFinite(correctAnswers)
  ) {
    return null;
  }

  const safeTotal = Math.round(totalQuestions);
  const safeCorrect = Math.min(safeTotal, Math.max(0, Math.round(correctAnswers)));
  const rawAcc = row.accuracy;
  const accuracy =
    typeof rawAcc === 'number' && Number.isFinite(rawAcc)
      ? Math.min(100, Math.max(0, Math.round(rawAcc)))
      : Math.round((safeCorrect / safeTotal) * 100);

  const examIdRaw = row.exam_id ?? row.examId;
  const examId: ExamId | undefined =
    typeof examIdRaw === 'string' && VALID_EXAMS.has(examIdRaw as ExamId)
      ? (examIdRaw as ExamId)
      : undefined;

  const yearRaw = row.year;
  const year =
    yearRaw !== null && yearRaw !== undefined && Number.isFinite(Number(yearRaw))
      ? Math.round(Number(yearRaw))
      : undefined;

  const durationRaw = row.duration_minutes ?? row.durationMinutes;
  const durationMinutes =
    durationRaw !== null && durationRaw !== undefined && Number.isFinite(Number(durationRaw))
      ? Math.round(Number(durationRaw))
      : undefined;

  const notes = typeof row.notes === 'string' && row.notes.trim() ? row.notes.trim() : undefined;
  const breakdownRaw = row.area_breakdown ?? row.areaBreakdown;
  const areaBreakdown: MockExamAreaBreakdown | undefined =
    breakdownRaw && typeof breakdownRaw === 'object' && !Array.isArray(breakdownRaw)
      ? (breakdownRaw as MockExamAreaBreakdown)
      : undefined;

  const createdAtRaw = row.created_at ?? row.createdAt;
  const createdAt =
    typeof createdAtRaw === 'string' && createdAtRaw.trim()
      ? createdAtRaw.trim()
      : new Date().toISOString();

  return {
    id,
    kind: row.kind === 'simulado' ? 'simulado' : 'prova_antiga',
    institution,
    ...(examId ? { examId } : {}),
    ...(year !== undefined ? { year } : {}),
    title,
    date: dateRaw,
    totalQuestions: safeTotal,
    correctAnswers: safeCorrect,
    accuracy,
    ...(durationMinutes !== undefined ? { durationMinutes } : {}),
    ...(notes ? { notes } : {}),
    ...(areaBreakdown ? { areaBreakdown } : {}),
    createdAt,
  };
}

export function mapFocusSessionToRow(
  userId: string,
  entry: FocusSessionEntry
): Record<string, any> {
  const completedAt =
    typeof entry.completedAt === 'string' && entry.completedAt.trim()
      ? entry.completedAt.trim()
      : new Date().toISOString();
  const date =
    typeof entry.date === 'string' && entry.date.trim()
      ? entry.date.trim().split('T')[0]
      : completedAt.split('T')[0];

  return {
    user_id: userId,
    id: String(entry.id),
    completed_at: completedAt,
    date,
    duration_minutes: Math.max(1, Math.round(Number(entry.durationMinutes) || 0)),
    created_at: completedAt,
  };
}

export function mapRowToFocusSession(row: Record<string, any>): FocusSessionEntry | null {
  if (!row || typeof row !== 'object') return null;
  const id = typeof row.id === 'string' && row.id.trim() ? row.id.trim() : null;
  const durationMinutes = Math.round(Number(row.duration_minutes ?? row.durationMinutes) || 0);
  if (!id || durationMinutes <= 0) return null;

  const completedAtRaw = row.completed_at ?? row.completedAt ?? row.created_at ?? row.createdAt;
  const completedAt =
    typeof completedAtRaw === 'string' && completedAtRaw.trim()
      ? completedAtRaw.trim()
      : new Date().toISOString();

  const dateRaw = typeof row.date === 'string' ? row.date.trim().split('T')[0] : '';
  const date = /^\d{4}-\d{2}-\d{2}$/.test(dateRaw) ? dateRaw : completedAt.split('T')[0];

  return {
    id,
    completedAt,
    date,
    durationMinutes,
  };
}

function hasNonDefaultLocalStrategy(state: ExamStrategyState): boolean {
  if (state.completedLessonIds.length > 0) return true;
  if (Object.keys(state.lessonThemeLinks).length > 0) return true;
  if (state.currentBlock !== 1) return true;
  if (state.targetAccuracy !== 90) return true;

  const selectedSet = new Set(state.selectedExams);
  if (selectedSet.size !== ALL_EXAMS.length) return true;
  for (const exam of ALL_EXAMS) {
    if (!selectedSet.has(exam)) return true;
  }
  return false;
}

// ============================================================================
// Operações remotas por loja
// ============================================================================

async function pushStrategySnapshot(userId: string): Promise<boolean> {
  try {
    const strategy = loadExamStrategy();
    const skipped = getSkippedTodaySnapshot();
    const row = mapStrategyToRow(userId, strategy, skipped);

    const { error } = await supabase
      .from('user_exam_strategy')
      .upsert(row, { onConflict: 'user_id' });

    if (error) {
      markStoreDirty('examStrategy');
      console.warn('[cloudStudySync] Falha ao sincronizar estratégia:', error.message);
      return false;
    }

    clearStoreDirty('examStrategy');
    return true;
  } catch (err) {
    markStoreDirty('examStrategy');
    console.warn('[cloudStudySync] Erro de rede ao sincronizar estratégia:', err);
    return false;
  }
}

function flushStrategyNow(): void {
  if (!pendingStrategySync || isLocalMode || !activeUserId) return;
  if (strategyDebounceTimer !== null && typeof window !== 'undefined') {
    window.clearTimeout(strategyDebounceTimer);
    strategyDebounceTimer = null;
  }
  pendingStrategySync = false;
  void pushStrategySnapshot(activeUserId);
}

function scheduleStrategySync(): void {
  if (isLocalMode || !activeUserId) return;
  pendingStrategySync = true;
  if (typeof window === 'undefined') {
    flushStrategyNow();
    return;
  }
  if (strategyDebounceTimer !== null) {
    window.clearTimeout(strategyDebounceTimer);
  }
  strategyDebounceTimer = window.setTimeout(() => {
    strategyDebounceTimer = null;
    pendingStrategySync = false;
    if (activeUserId && !isLocalMode) {
      void pushStrategySnapshot(activeUserId);
    }
  }, STRATEGY_DEBOUNCE_MS);
}

async function replaceAllMockExamsRemote(
  userId: string,
  entries: MockExamEntry[]
): Promise<boolean> {
  try {
    const validEntries = entries
      .filter((e): e is MockExamEntry => Boolean(e) && typeof e.id === 'string' && e.id.length > 0);

    if (validEntries.length === 0) {
      const { error } = await supabase.from('mock_exams').delete().eq('user_id', userId);
      if (error) throw error;
      clearStoreDirty('mockExams');
      return true;
    }

    const rows = validEntries.map((entry) => mapMockExamToRow(userId, entry));
    const { error: upsertError } = await supabase
      .from('mock_exams')
      .upsert(rows, { onConflict: 'user_id,id' });
    if (upsertError) throw upsertError;

    const { data: existingRows, error: listError } = await supabase
      .from('mock_exams')
      .select('id')
      .eq('user_id', userId);
    if (listError) throw listError;

    const keepIds = new Set(validEntries.map((e) => e.id));
    const staleIds = (existingRows || [])
      .map((r: any) => String(r.id))
      .filter((id: string) => !keepIds.has(id));

    if (staleIds.length > 0) {
      const { error: deleteError } = await supabase
        .from('mock_exams')
        .delete()
        .eq('user_id', userId)
        .in('id', staleIds);
      if (deleteError) throw deleteError;
    }

    clearStoreDirty('mockExams');
    return true;
  } catch (err) {
    markStoreDirty('mockExams');
    console.warn('[cloudStudySync] Falha ao substituir simulados na nuvem:', err);
    return false;
  }
}

async function replaceAllFocusSessionsRemote(
  userId: string,
  entries: FocusSessionEntry[]
): Promise<boolean> {
  try {
    const validEntries = entries.filter(
      (e): e is FocusSessionEntry => Boolean(e) && typeof e.id === 'string' && e.id.length > 0
    );

    if (validEntries.length === 0) {
      const { error } = await supabase.from('focus_sessions').delete().eq('user_id', userId);
      if (error) throw error;
      clearStoreDirty('focusSessions');
      return true;
    }

    const rows = validEntries.map((entry) => mapFocusSessionToRow(userId, entry));
    const { error: upsertError } = await supabase
      .from('focus_sessions')
      .upsert(rows, { onConflict: 'user_id,id' });
    if (upsertError) throw upsertError;

    const { data: existingRows, error: listError } = await supabase
      .from('focus_sessions')
      .select('id')
      .eq('user_id', userId);
    if (listError) throw listError;

    const keepIds = new Set(validEntries.map((e) => e.id));
    const staleIds = (existingRows || [])
      .map((r: any) => String(r.id))
      .filter((id: string) => !keepIds.has(id));

    if (staleIds.length > 0) {
      const { error: deleteError } = await supabase
        .from('focus_sessions')
        .delete()
        .eq('user_id', userId)
        .in('id', staleIds);
      if (deleteError) throw deleteError;
    }

    clearStoreDirty('focusSessions');
    return true;
  } catch (err) {
    markStoreDirty('focusSessions');
    console.warn('[cloudStudySync] Falha ao substituir sessões de foco na nuvem:', err);
    return false;
  }
}

async function flushDirtyStores(userId: string): Promise<void> {
  const dirty = readDirtyStores();
  if (dirty.size === 0) return;

  const tasks: Promise<unknown>[] = [];

  if (dirty.has('examStrategy')) {
    tasks.push(pushStrategySnapshot(userId));
  }
  if (dirty.has('mockExams')) {
    const localMocks = loadMockExams();
    tasks.push(replaceAllMockExamsRemote(userId, localMocks));
  }
  if (dirty.has('focusSessions')) {
    const localFocus = loadFocusSessions();
    tasks.push(replaceAllFocusSessionsRemote(userId, localFocus));
  }

  await Promise.all(tasks);
}

// ============================================================================
// Handler write-through registrado no barramento
// ============================================================================

function handleStudyMutation(mutation: StudyStoreMutation): void {
  if (isLocalMode) return;
  const userId = activeUserId;
  if (!userId) return;

  if (mutation.store === 'examStrategy' || mutation.store === 'skippedToday') {
    scheduleStrategySync();
    return;
  }

  if (mutation.store === 'mockExams') {
    enqueueStoreOp('mockExams', async () => {
      if (activeUserId !== userId) return;
      try {
        if (mutation.type === 'upsert') {
          const row = mapMockExamToRow(userId, mutation.entry as MockExamEntry);
          const { error } = await supabase
            .from('mock_exams')
            .upsert(row, { onConflict: 'user_id,id' });
          if (error) throw error;
        } else if (mutation.type === 'delete') {
          const { error } = await supabase
            .from('mock_exams')
            .delete()
            .eq('user_id', userId)
            .eq('id', mutation.id);
          if (error) throw error;
        } else if (mutation.type === 'replaceAll') {
          await replaceAllMockExamsRemote(userId, mutation.entries as MockExamEntry[]);
        } else if (mutation.type === 'clear') {
          const { error } = await supabase.from('mock_exams').delete().eq('user_id', userId);
          if (error) throw error;
          clearStoreDirty('mockExams');
        }
      } catch (err) {
        markStoreDirty('mockExams');
        console.warn('[cloudStudySync] Falha ao sincronizar mock_exams:', err);
      }
    });
    return;
  }

  if (mutation.store === 'focusSessions') {
    enqueueStoreOp('focusSessions', async () => {
      if (activeUserId !== userId) return;
      try {
        if (mutation.type === 'upsert') {
          const row = mapFocusSessionToRow(userId, mutation.entry as FocusSessionEntry);
          const { error } = await supabase
            .from('focus_sessions')
            .upsert(row, { onConflict: 'user_id,id' });
          if (error) throw error;
        } else if (mutation.type === 'replaceAll') {
          await replaceAllFocusSessionsRemote(userId, mutation.entries as FocusSessionEntry[]);
        } else if (mutation.type === 'clear') {
          const { error } = await supabase
            .from('focus_sessions')
            .delete()
            .eq('user_id', userId);
          if (error) throw error;
          clearStoreDirty('focusSessions');
        }
      } catch (err) {
        markStoreDirty('focusSessions');
        console.warn('[cloudStudySync] Falha ao sincronizar focus_sessions:', err);
      }
    });
  }
}

function registerWindowListeners(): void {
  if (listenersRegistered || isLocalMode || typeof window === 'undefined') return;
  listenersRegistered = true;

  window.addEventListener('online', () => {
    if (activeUserId && !isLocalMode) {
      void flushDirtyStores(activeUserId);
    }
  });

  window.addEventListener('pagehide', () => {
    flushStrategyNow();
  });

  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') {
        flushStrategyNow();
      }
    });
  }
}

// Registra handler automaticamente no import (no-op em modo local)
if (!isLocalMode) {
  registerStudyCloudSyncHandler(handleStudyMutation);
  registerWindowListeners();
}

// ============================================================================
// API Pública de Hidratação / Logout / Limpeza Remota
// ============================================================================

export async function hydrateStudyDataFromCloud(
  userId: string,
  options?: { force?: boolean }
): Promise<void> {
  if (isLocalMode || !userId) return;

  if (!options?.force && lastHydratedUserId === userId && activeUserId === userId) {
    return;
  }

  if (hydrationInFlight && hydrationInFlight.userId === userId) {
    return hydrationInFlight.promise;
  }

  registerWindowListeners();

  const run = async (): Promise<void> => {
    const cachedOwner = safeGetItem(CACHE_OWNER_KEY);
    const isSameOwner = cachedOwner === userId;
    const isLegacyLocal = cachedOwner === null;

    // Prevenção crítica contra vazamento entre contas no mesmo navegador:
    // limpa imediatamente o cache da conta anterior antes de qualquer requisição.
    if (cachedOwner && cachedOwner !== userId) {
      cancelStrategyDebounce();
      clearAllDirtyStores();
      runWithoutCloudSync(() => {
        clearExamStrategy();
        clearSkippedLessonsToday();
        clearMockExams();
        clearFocusSessions();
      });
      safeRemoveItem(CACHE_OWNER_KEY);
      lastHydratedUserId = null;
    }

    activeUserId = userId;

    // Se o cache já pertence a esta conta e há alterações offline pendentes,
    // envia-as primeiro para não perdê-las ao buscar o estado remoto.
    if (isSameOwner) {
      await flushDirtyStores(userId);
    }

    const dirtyAfterFlush = isSameOwner ? readDirtyStores() : new Set<SyncStoreKey>();

    const [strategyRes, mocksRes, focusRes] = await Promise.all([
      supabase
        .from('user_exam_strategy')
        .select('*')
        .eq('user_id', userId)
        .maybeSingle(),
      supabase
        .from('mock_exams')
        .select('*')
        .eq('user_id', userId)
        .order('date', { ascending: false }),
      supabase
        .from('focus_sessions')
        .select('*')
        .eq('user_id', userId)
        .order('completed_at', { ascending: false }),
    ]);

    // 1. user_exam_strategy + skippedToday
    if (!strategyRes.error) {
      if (strategyRes.data) {
        const mapped = mapRowToStrategy(strategyRes.data as Record<string, any>);
        runWithoutCloudSync(() => {
          saveExamStrategy(mapped.strategy);
          setSkippedLessonsForDate(mapped.skippedDate, mapped.skippedLessonIds);
        });
      } else if (isLegacyLocal) {
        const localStrategy = loadExamStrategy();
        const localSkipped = getSkippedTodaySnapshot();
        const hasLocalData =
          hasNonDefaultLocalStrategy(localStrategy) || localSkipped.lessonIds.length > 0;
        if (hasLocalData) {
          await pushStrategySnapshot(userId);
        }
      } else if (isSameOwner && !dirtyAfterFlush.has('examStrategy')) {
        runWithoutCloudSync(() => {
          clearExamStrategy();
          clearSkippedLessonsToday();
        });
      }
    } else {
      console.warn(
        '[cloudStudySync] Erro ao buscar user_exam_strategy:',
        strategyRes.error.message
      );
    }

    // 2. mock_exams
    if (!mocksRes.error) {
      const remoteMocks = Array.isArray(mocksRes.data)
        ? mocksRes.data
            .map((row: Record<string, any>) => mapRowToMockExam(row))
            .filter((entry): entry is MockExamEntry => entry !== null)
        : [];

      if (remoteMocks.length > 0) {
        runWithoutCloudSync(() => {
          saveMockExams(remoteMocks);
        });
      } else if (isLegacyLocal) {
        const localMocks = loadMockExams();
        if (localMocks.length > 0) {
          await replaceAllMockExamsRemote(userId, localMocks);
        }
      } else if (isSameOwner && !dirtyAfterFlush.has('mockExams')) {
        runWithoutCloudSync(() => {
          clearMockExams();
        });
      }
    } else {
      console.warn('[cloudStudySync] Erro ao buscar mock_exams:', mocksRes.error.message);
    }

    // 3. focus_sessions
    if (!focusRes.error) {
      const remoteFocus = Array.isArray(focusRes.data)
        ? focusRes.data
            .map((row: Record<string, any>) => mapRowToFocusSession(row))
            .filter((entry): entry is FocusSessionEntry => entry !== null)
        : [];

      if (remoteFocus.length > 0) {
        runWithoutCloudSync(() => {
          saveFocusSessions(remoteFocus);
        });
      } else if (isLegacyLocal) {
        const localFocus = loadFocusSessions();
        if (localFocus.length > 0) {
          await replaceAllFocusSessionsRemote(userId, localFocus);
        }
      } else if (isSameOwner && !dirtyAfterFlush.has('focusSessions')) {
        runWithoutCloudSync(() => {
          clearFocusSessions();
        });
      }
    } else {
      console.warn('[cloudStudySync] Erro ao buscar focus_sessions:', focusRes.error.message);
    }

    const allSucceeded = !strategyRes.error && !mocksRes.error && !focusRes.error;
    if (allSucceeded) {
      safeSetItem(CACHE_OWNER_KEY, userId);
      lastHydratedUserId = userId;
    }

    emitStudyHydrated();
  };

  const promise = run().finally(() => {
    if (hydrationInFlight?.promise === promise) {
      hydrationInFlight = null;
    }
  });

  hydrationInFlight = { userId, promise };
  return promise;
}

export function clearStudyDataOnLogout(): void {
  if (isLocalMode) return;

  cancelStrategyDebounce();
  activeUserId = null;
  lastHydratedUserId = null;
  hydrationInFlight = null;

  runWithoutCloudSync(() => {
    clearExamStrategy();
    clearSkippedLessonsToday();
    clearMockExams();
    clearFocusSessions();
  });

  safeRemoveItem(CACHE_OWNER_KEY);
  clearAllDirtyStores();
  emitStudyHydrated();
}

export async function clearCloudStudyData(userId: string): Promise<void> {
  if (isLocalMode || !userId) return;

  const [strategyDel, mocksDel, focusDel] = await Promise.all([
    supabase.from('user_exam_strategy').delete().eq('user_id', userId),
    supabase.from('mock_exams').delete().eq('user_id', userId),
    supabase.from('focus_sessions').delete().eq('user_id', userId),
  ]);

  const firstError = strategyDel.error || mocksDel.error || focusDel.error;
  if (firstError) {
    throw new Error(firstError.message || 'Falha ao limpar dados de estudo na nuvem.');
  }
}
