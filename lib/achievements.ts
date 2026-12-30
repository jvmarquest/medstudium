import type { MockExamEntry } from './mockExams.ts';
import { notifyLocalDiskChange } from './localDiskSync.ts';
import { emitStudyMutation } from './studySyncBus.ts';

export const FOCUS_SESSIONS_STORAGE_KEY = 'medstudium_focus_sessions_v1';

export interface FocusSessionEntry {
  id: string;
  completedAt: string;
  date: string; // YYYY-MM-DD
  durationMinutes: number;
}

export interface AchievementThemeRow {
  id: string;
  nome?: string | null;
  especialidade?: string | null;
  grande_area?: string | null;
  total_questoes?: number | null;
  acertos?: number | null;
  taxa_acerto?: number | null;
  dificuldade?: string | null;
  srs_level?: number | null;
  proxima_revisao?: string | null;
  data_estudo_inicial?: string | null;
  created_at?: string | null;
}

export interface AchievementReviewRow {
  id?: string;
  theme_id?: string | null;
  data_realizada?: string | null;
  taxa_acerto?: number | null;
}

export interface AchievementsInput {
  themes: AchievementThemeRow[];
  reviews: AchievementReviewRow[];
  completedLessonIds: string[];
  mockExams: MockExamEntry[];
  focusSessions: FocusSessionEntry[];
  targetAccuracy: 80 | 90;
  today?: Date;
}

export interface AchievementBadge {
  id: string;
  title: string;
  description: string;
  icon: string;
  earned: boolean;
  earnedDate: string | null;
  progressCurrent: number;
  progressTarget: number;
  progressPercent: number;
  progressLabel: string;
}

export interface AchievementsSummary {
  levelTitle: string;
  levelIndex: number;
  totalXp: number;
  levelMinXp: number;
  nextLevelXp: number | null;
  levelProgressPercent: number;
  xpRemainingToNext: number;
  themeQuestions: number;
  mockQuestions: number;
  totalQuestions: number;
  totalFocusMinutes: number;
  formattedFocusTime: string;
  masteredThemes: number;
  completedReviews: number;
  completedLessons: number;
  totalMockExams: number;
  currentStreakDays: number;
  bestStreakDays: number;
  earnedCount: number;
  totalBadges: number;
  badges: AchievementBadge[];
}

interface ResidencyLevel {
  title: string;
  minXp: number;
  nextXp: number | null;
}

const RESIDENCY_LEVELS: readonly ResidencyLevel[] = [
  { title: 'Interno', minXp: 0, nextXp: 500 },
  { title: 'R1 - Aspirante', minXp: 500, nextXp: 1500 },
  { title: 'R1 - Residente', minXp: 1500, nextXp: 3500 },
  { title: 'R2 - Avançado', minXp: 3500, nextXp: 7000 },
  { title: 'R3 - Especialista', minXp: 7000, nextXp: 12000 },
  { title: 'Chefe de Residência', minXp: 12000, nextXp: null },
];

function toLocalDateStr(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function normalizeDateStr(raw: string | null | undefined): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  const match = /^(\d{4}-\d{2}-\d{2})/.exec(trimmed);
  return match ? match[1] : null;
}

function formatShortDateBR(isoDate: string | null | undefined): string | null {
  const normalized = normalizeDateStr(isoDate);
  if (!normalized) return null;
  const [y, m, d] = normalized.split('-');
  return `${d}/${m}/${y.slice(-2)}`;
}

function parseIsoDateUTC(isoDate: string): number {
  const [y, m, d] = isoDate.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

function addDaysUTC(isoDate: string, deltaDays: number): string {
  const dt = new Date(parseIsoDateUTC(isoDate) + deltaDays * 86400000);
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dt.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatFocusDuration(minutes: number): string {
  const safe = Math.max(0, Math.round(Number(minutes) || 0));
  if (safe === 0) return '0 min';
  if (safe < 60) return `${safe} min`;
  return `${(safe / 60).toFixed(1).replace(/\.0$/, '')}h`;
}

function hasBrowserStorage(): boolean {
  try {
    return typeof window !== 'undefined' && Boolean(window.localStorage);
  } catch {
    return false;
  }
}

function sanitizeFocusSession(raw: unknown): FocusSessionEntry | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  const durationMinutes = Math.round(Number(obj.durationMinutes) || 0);
  if (durationMinutes <= 0) return null;
  const completedAt =
    typeof obj.completedAt === 'string' && obj.completedAt.trim()
      ? obj.completedAt.trim()
      : new Date().toISOString();
  const date =
    normalizeDateStr(typeof obj.date === 'string' ? obj.date : null) ||
    normalizeDateStr(completedAt) ||
    toLocalDateStr(new Date());
  const id =
    typeof obj.id === 'string' && obj.id.trim()
      ? obj.id.trim()
      : `focus-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

  return { id, completedAt, date, durationMinutes };
}

export function loadFocusSessions(): FocusSessionEntry[] {
  if (!hasBrowserStorage()) return [];
  try {
    const raw = window.localStorage.getItem(FOCUS_SESSIONS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map(sanitizeFocusSession)
      .filter((item): item is FocusSessionEntry => item !== null)
      .sort((a, b) => b.completedAt.localeCompare(a.completedAt));
  } catch {
    return [];
  }
}

function writeFocusSessionsLocal(entries: FocusSessionEntry[]): FocusSessionEntry[] {
  const sanitized = entries
    .map(sanitizeFocusSession)
    .filter((item): item is FocusSessionEntry => item !== null)
    .sort((a, b) => b.completedAt.localeCompare(a.completedAt));

  if (hasBrowserStorage()) {
    try {
      window.localStorage.setItem(FOCUS_SESSIONS_STORAGE_KEY, JSON.stringify(sanitized));
    } catch {
      // ignora erro de quota do navegador
    }
    notifyLocalDiskChange();
  }
  return sanitized;
}

export function saveFocusSessions(entries: FocusSessionEntry[]): FocusSessionEntry[] {
  const sanitized = writeFocusSessionsLocal(entries);
  emitStudyMutation({ store: 'focusSessions', type: 'replaceAll', entries: sanitized });
  return sanitized;
}

export function recordFocusSession(durationMinutes: number, now: Date = new Date()): FocusSessionEntry[] {
  const safeMinutes = Math.round(Number(durationMinutes) || 0);
  if (safeMinutes <= 0) return loadFocusSessions();

  const entry: FocusSessionEntry = {
    id: `focus-${now.getTime()}-${Math.random().toString(36).slice(2, 8)}`,
    completedAt: now.toISOString(),
    date: toLocalDateStr(now),
    durationMinutes: safeMinutes,
  };

  const next = writeFocusSessionsLocal([entry, ...loadFocusSessions()]);
  emitStudyMutation({ store: 'focusSessions', type: 'upsert', entry });
  return next;
}

export function clearFocusSessions(): void {
  if (hasBrowserStorage()) {
    try {
      window.localStorage.removeItem(FOCUS_SESSIONS_STORAGE_KEY);
    } catch {
      // ignora erro de acesso ao localStorage
    }
    notifyLocalDiskChange();
  }
  emitStudyMutation({ store: 'focusSessions', type: 'clear' });
}

function clampProgress(current: number, target: number): number {
  if (target <= 0) return 0;
  return Math.min(100, Math.round((Math.max(0, current) / target) * 100));
}

function computeStreaks(datesSet: Set<string>, todayStr: string): {
  currentStreakDays: number;
  bestStreakDays: number;
  bestStreakEndDate: string | null;
} {
  if (datesSet.size === 0) {
    return { currentStreakDays: 0, bestStreakDays: 0, bestStreakEndDate: null };
  }

  const sorted = Array.from(datesSet).sort();
  let bestStreakDays = 1;
  let bestStreakEndDate: string | null = sorted[0];
  let run = 1;

  for (let i = 1; i < sorted.length; i += 1) {
    const prev = sorted[i - 1];
    const curr = sorted[i];
    if (addDaysUTC(prev, 1) === curr) {
      run += 1;
    } else {
      run = 1;
    }
    if (run > bestStreakDays) {
      bestStreakDays = run;
      bestStreakEndDate = curr;
    }
  }

  const yesterdayStr = addDaysUTC(todayStr, -1);
  let cursor: string | null = datesSet.has(todayStr)
    ? todayStr
    : datesSet.has(yesterdayStr)
      ? yesterdayStr
      : null;

  let currentStreakDays = 0;
  while (cursor && datesSet.has(cursor)) {
    currentStreakDays += 1;
    cursor = addDaysUTC(cursor, -1);
  }

  return { currentStreakDays, bestStreakDays, bestStreakEndDate };
}

export function computeAchievements(input: AchievementsInput): AchievementsSummary {
  const {
    themes,
    reviews,
    completedLessonIds,
    mockExams,
    focusSessions,
    targetAccuracy,
    today = new Date(),
  } = input;

  const todayStr = toLocalDateStr(today);

  const themeQuestions = themes.reduce(
    (sum, t) => sum + Math.max(0, Number(t.total_questoes) || 0),
    0
  );
  const mockQuestions = mockExams.reduce(
    (sum, m) => sum + Math.max(0, Number(m.totalQuestions) || 0),
    0
  );
  const totalQuestions = themeQuestions + mockQuestions;

  const totalFocusMinutes = focusSessions.reduce(
    (sum, f) => sum + Math.max(0, Number(f.durationMinutes) || 0),
    0
  );
  const formattedFocusTime = formatFocusDuration(totalFocusMinutes);

  const masteredThemes = themes.filter(
    (t) => (Number(t.srs_level) || 0) >= 4 && t.dificuldade !== 'Difícil'
  ).length;

  const validReviews = reviews.filter((r) => Boolean(normalizeDateStr(r.data_realizada)));
  const completedReviews = validReviews.length;
  const completedLessons = completedLessonIds.length;
  const totalMockExams = mockExams.length;

  // Datas únicas com atividade real
  const activeDates = new Set<string>();
  const studyStartDates: string[] = [];

  for (const t of themes) {
    const d = normalizeDateStr(t.data_estudo_inicial) || normalizeDateStr(t.created_at);
    if (d) {
      activeDates.add(d);
      studyStartDates.push(d);
    }
  }
  for (const r of validReviews) {
    const d = normalizeDateStr(r.data_realizada);
    if (d) {
      activeDates.add(d);
      studyStartDates.push(d);
    }
  }
  for (const m of mockExams) {
    const d = normalizeDateStr(m.date);
    if (d) activeDates.add(d);
  }
  for (const f of focusSessions) {
    const d = normalizeDateStr(f.date) || normalizeDateStr(f.completedAt);
    if (d) activeDates.add(d);
  }

  const { currentStreakDays, bestStreakDays, bestStreakEndDate } = computeStreaks(
    activeDates,
    todayStr
  );

  // XP transparente e determinístico
  const totalXp =
    totalQuestions * 2 +
    completedReviews * 25 +
    completedLessons * 30 +
    masteredThemes * 60 +
    totalMockExams * 100 +
    totalFocusMinutes * 1;

  let levelIndex = 0;
  for (let i = 0; i < RESIDENCY_LEVELS.length; i += 1) {
    if (totalXp >= RESIDENCY_LEVELS[i].minXp) {
      levelIndex = i;
    }
  }
  const level = RESIDENCY_LEVELS[levelIndex];
  const levelMinXp = level.minXp;
  const nextLevelXp = level.nextXp;
  const levelProgressPercent =
    nextLevelXp === null
      ? 100
      : clampProgress(totalXp - levelMinXp, nextLevelXp - levelMinXp);
  const xpRemainingToNext = nextLevelXp === null ? 0 : Math.max(0, nextLevelXp - totalXp);

  // Datas deriváveis para medalhas conquistadas
  studyStartDates.sort();
  const firstStudyDate = studyStartDates[0] || null;

  const sortedMocks = [...mockExams]
    .filter((m) => normalizeDateStr(m.date))
    .sort((a, b) => a.date.localeCompare(b.date));
  const firstMockDate = sortedMocks[0]?.date || null;
  const firstTargetMock = sortedMocks.find((m) => m.accuracy >= targetAccuracy) || null;
  const hasTargetMock = mockExams.some((m) => m.accuracy >= targetAccuracy);
  const bestMockAccuracy = mockExams.reduce((best, m) => Math.max(best, Number(m.accuracy) || 0), 0);

  const firstStudyCount = themes.length + completedReviews + completedLessons;

  const badges: AchievementBadge[] = [
    {
      id: 'first_study',
      title: 'Primeiro Passo',
      description: 'Registrou seu primeiro tema, aula ou revisão',
      icon: 'stars',
      earned: firstStudyCount >= 1,
      earnedDate: firstStudyCount >= 1 ? formatShortDateBR(firstStudyDate) : null,
      progressCurrent: Math.min(1, firstStudyCount),
      progressTarget: 1,
      progressPercent: clampProgress(firstStudyCount, 1),
      progressLabel: `${Math.min(1, firstStudyCount)}/1 registro`,
    },
    {
      id: 'streak_7',
      title: 'Constância de Ferro',
      description: 'Estudou por 7 dias seguidos',
      icon: 'local_fire_department',
      earned: bestStreakDays >= 7,
      earnedDate: bestStreakDays >= 7 ? formatShortDateBR(bestStreakEndDate) : null,
      progressCurrent: Math.min(7, bestStreakDays),
      progressTarget: 7,
      progressPercent: clampProgress(bestStreakDays, 7),
      progressLabel: `${Math.min(7, bestStreakDays)}/7 dias`,
    },
    {
      id: 'questions_100',
      title: 'Maratonista de Questões',
      description: 'Resolveu 100 questões no total',
      icon: 'quiz',
      earned: totalQuestions >= 100,
      earnedDate: null,
      progressCurrent: Math.min(100, totalQuestions),
      progressTarget: 100,
      progressPercent: clampProgress(totalQuestions, 100),
      progressLabel: `${Math.min(100, totalQuestions)}/100 questões`,
    },
    {
      id: 'questions_1000',
      title: 'Centurião das Questões',
      description: 'Resolveu 1.000 questões no total',
      icon: 'military_tech',
      earned: totalQuestions >= 1000,
      earnedDate: null,
      progressCurrent: Math.min(1000, totalQuestions),
      progressTarget: 1000,
      progressPercent: clampProgress(totalQuestions, 1000),
      progressLabel: `${Math.min(1000, totalQuestions)}/1.000 questões`,
    },
    {
      id: 'mastered_10',
      title: 'Domínio Consolidado',
      description: 'Dominou 10 temas no SRS',
      icon: 'task_alt',
      earned: masteredThemes >= 10,
      earnedDate: null,
      progressCurrent: Math.min(10, masteredThemes),
      progressTarget: 10,
      progressPercent: clampProgress(masteredThemes, 10),
      progressLabel: `${Math.min(10, masteredThemes)}/10 temas`,
    },
    {
      id: 'lessons_25',
      title: 'Ritmo MedCof',
      description: 'Concluiu 25 aulas do cronograma',
      icon: 'menu_book',
      earned: completedLessons >= 25,
      earnedDate: null,
      progressCurrent: Math.min(25, completedLessons),
      progressTarget: 25,
      progressPercent: clampProgress(completedLessons, 25),
      progressLabel: `${Math.min(25, completedLessons)}/25 aulas`,
    },
    {
      id: 'first_mock',
      title: 'Estreia nos Simulados',
      description: 'Registrou o primeiro simulado ou prova antiga',
      icon: 'assignment_turned_in',
      earned: totalMockExams >= 1,
      earnedDate: totalMockExams >= 1 ? formatShortDateBR(firstMockDate) : null,
      progressCurrent: Math.min(1, totalMockExams),
      progressTarget: 1,
      progressPercent: clampProgress(totalMockExams, 1),
      progressLabel: `${Math.min(1, totalMockExams)}/1 simulado`,
    },
    {
      id: 'target_mock',
      title: `Na Meta dos ${targetAccuracy}%`,
      description: `Atingiu ${targetAccuracy}% ou mais em um simulado ou prova antiga`,
      icon: 'workspace_premium',
      earned: hasTargetMock,
      earnedDate: hasTargetMock ? formatShortDateBR(firstTargetMock?.date) : null,
      progressCurrent: Math.min(targetAccuracy, Math.round(bestMockAccuracy)),
      progressTarget: targetAccuracy,
      progressPercent: clampProgress(bestMockAccuracy, targetAccuracy),
      progressLabel:
        totalMockExams > 0
          ? `Melhor: ${Math.round(bestMockAccuracy)}% / ${targetAccuracy}%`
          : `0/${targetAccuracy}%`,
    },
    {
      id: 'focus_5h',
      title: 'Foco Profundo',
      description: 'Acumulou 5 horas reais no Modo Foco',
      icon: 'timer',
      earned: totalFocusMinutes >= 300,
      earnedDate: null,
      progressCurrent: Math.min(300, totalFocusMinutes),
      progressTarget: 300,
      progressPercent: clampProgress(totalFocusMinutes, 300),
      progressLabel: `${formattedFocusTime} / 5h`,
    },
  ];

  const earnedCount = badges.filter((b) => b.earned).length;

  return {
    levelTitle: level.title,
    levelIndex,
    totalXp,
    levelMinXp,
    nextLevelXp,
    levelProgressPercent,
    xpRemainingToNext,
    themeQuestions,
    mockQuestions,
    totalQuestions,
    totalFocusMinutes,
    formattedFocusTime,
    masteredThemes,
    completedReviews,
    completedLessons,
    totalMockExams,
    currentStreakDays,
    bestStreakDays,
    earnedCount,
    totalBadges: badges.length,
    badges,
  };
}
