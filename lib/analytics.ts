export type AnalyticsPeriod = '7d' | '30d' | '90d' | 'all';

export interface AnalyticsThemeRow {
  id: string;
  nome?: string | null;
  especialidade?: string | null;
  grande_area?: string | null;
  taxa_acerto?: number | null;
  dificuldade?: string | null;
  total_questoes?: number | null;
  acertos?: number | null;
  srs_level?: number | null;
  proxima_revisao?: string | null;
  ultima_revisao?: string | null;
  created_at?: string | null;
}

export interface AnalyticsReviewRow {
  id?: string;
  theme_id?: string | null;
  data_prevista?: string | null;
  data_realizada?: string | null;
  taxa_acerto?: number | null;
  dificuldade_resultante?: string | null;
}

export interface AnalyticsInput {
  themes: AnalyticsThemeRow[];
  reviews: AnalyticsReviewRow[];
  preferredAreas?: string[];
  targetDaysPerWeek?: number;
  targetAccuracy?: 80 | 90;
  period: AnalyticsPeriod;
  today?: Date;
}

export interface AnalyticsKpis {
  generalAccuracy: number | null;
  accuracyDelta: number | null;
  totalQuestions: number;
  totalCorrect: number;
  totalThemes: number;
  reviewsCompleted: number;
  averageReviewAccuracy: number | null;
  onTimeRate: number | null;
  activeDaysLast7: number;
  weeklyTarget: number;
  consistentWeeks: number;
  masteredCount: number;
  overdueCount: number;
}

export interface AccuracySeriesPoint {
  key: string;
  label: string;
  accuracy: number;
  count: number;
}

export type HeatmapLevel = 0 | 1 | 2 | 3;

export interface HeatmapCell {
  date: string;
  label: string;
  count: number;
  level: HeatmapLevel;
  isFuture: boolean;
}

export interface HeatmapSummary {
  weeks: HeatmapCell[][];
  cells: HeatmapCell[];
  activeDaysIn12Weeks: number;
  bestDayCount: number;
  totalReviewsIn12Weeks: number;
}

export type SrsBucketKey = 'overdue' | 'learning' | 'consolidated' | 'mastered';

export interface SrsBucket {
  key: SrsBucketKey;
  label: string;
  count: number;
  percentage: number;
}

export interface UpcomingLoadDay {
  date: string;
  label: string;
  weekdayLabel: string;
  isToday: boolean;
  dueCount: number;
  overdueCount: number;
  total: number;
}

export interface UpcomingLoadSummary {
  days: UpcomingLoadDay[];
  overdueCount: number;
  dueToday: number;
  totalNext7: number;
  suggestedDailyCap: number;
  isHeavy: boolean;
}

export interface AreaBreakdownItem {
  area: string;
  totalQuestions: number;
  totalCorrect: number;
  accuracy: number | null;
  effortPercentage: number;
  themeCount: number;
  isExtra: boolean;
}

export type FocusPriority = 'Crítico' | 'Alto' | 'Atenção';

export interface FocusThemeItem {
  id: string;
  name: string;
  specialty: string;
  area: string;
  difficulty: 'Fácil' | 'Médio' | 'Difícil';
  accuracy: number | null;
  totalQuestions: number;
  srsLevel: number;
  daysOverdue: number;
  score: number;
  priority: FocusPriority;
  primaryReason: string;
  reasons: string[];
}

export interface AnalyticsSummary {
  period: AnalyticsPeriod;
  targetAccuracy: 80 | 90;
  periodStartDate: string | null;
  periodEndDate: string;
  hasAnyData: boolean;
  kpis: AnalyticsKpis;
  accuracySeries: AccuracySeriesPoint[];
  accuracySeriesGranularity: 'day' | 'week' | 'month';
  heatmap: HeatmapSummary;
  srsDistribution: SrsBucket[];
  upcomingLoad: UpcomingLoadSummary;
  areaBreakdown: AreaBreakdownItem[];
  focusThemes: FocusThemeItem[];
}

const MS_PER_DAY = 24 * 60 * 60 * 1000;
const FALLBACK_AREA_LABEL = 'Sem área';
const WEEKDAY_SHORT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const MONTH_SHORT = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];

function startOfLocalDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function addDays(date: Date, days: number): Date {
  const next = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  next.setDate(next.getDate() + days);
  return next;
}

function diffDaysLocal(a: Date, b: Date): number {
  const utcA = Date.UTC(a.getFullYear(), a.getMonth(), a.getDate());
  const utcB = Date.UTC(b.getFullYear(), b.getMonth(), b.getDate());
  return Math.round((utcA - utcB) / MS_PER_DAY);
}

function formatLocalISO(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatDayMonth(date: Date): string {
  const d = String(date.getDate()).padStart(2, '0');
  const m = String(date.getMonth() + 1).padStart(2, '0');
  return `${d}/${m}`;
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

/** Segunda-feira da semana local de `date` (Seg = início, Dom = fim). */
function getWeekStartMonday(date: Date): Date {
  const day = date.getDay(); // 0 = Dom, 1 = Seg, ..., 6 = Sáb
  const offset = day === 0 ? -6 : 1 - day;
  return addDays(date, offset);
}

function clampNumber(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

function toSafeCount(raw?: number | null): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw) || raw <= 0) return 0;
  return Math.round(raw);
}

function toSafeAccuracy(raw?: number | null): number | null {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return null;
  return Math.round(clampNumber(raw, 0, 100));
}

function normalizeDifficulty(raw?: string | null): 'Fácil' | 'Médio' | 'Difícil' {
  const val = String(raw || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
  if (val.includes('dif') || val.includes('falha')) return 'Difícil';
  if (val.includes('med')) return 'Médio';
  return 'Fácil';
}

function getHeatmapLevel(count: number): HeatmapLevel {
  if (count <= 0) return 0;
  if (count <= 2) return 1;
  if (count <= 5) return 2;
  return 3;
}

function getPeriodDays(period: AnalyticsPeriod): number | null {
  if (period === '7d') return 7;
  if (period === '30d') return 30;
  if (period === '90d') return 90;
  return null;
}

interface NormalizedReview {
  doneDate: Date;
  doneISO: string;
  dueDate: Date | null;
  accuracy: number | null;
}

function normalizeReviews(reviews: AnalyticsReviewRow[]): NormalizedReview[] {
  const result: NormalizedReview[] = [];
  for (const r of reviews || []) {
    if (!r) continue;
    const doneDate = parseLocalDate(r.data_realizada);
    if (!doneDate) continue;
    result.push({
      doneDate,
      doneISO: formatLocalISO(doneDate),
      dueDate: parseLocalDate(r.data_prevista),
      accuracy: toSafeAccuracy(r.taxa_acerto),
    });
  }
  result.sort((a, b) => a.doneDate.getTime() - b.doneDate.getTime());
  return result;
}

function buildAccuracySeries(
  periodReviews: NormalizedReview[],
  period: AnalyticsPeriod
): { points: AccuracySeriesPoint[]; granularity: 'day' | 'week' | 'month' } {
  const withAcc = periodReviews.filter((r) => r.accuracy !== null);
  if (withAcc.length === 0) {
    return { points: [], granularity: 'day' };
  }

  const distinctDays = new Set(withAcc.map((r) => r.doneISO));
  const distinctWeeks = new Set(withAcc.map((r) => formatLocalISO(getWeekStartMonday(r.doneDate))));

  let granularity: 'day' | 'week' | 'month' = 'day';
  if (period === '7d') {
    granularity = 'day';
  } else if (period === '30d') {
    granularity = distinctDays.size <= 14 ? 'day' : 'week';
  } else if (period === '90d') {
    granularity = 'week';
  } else {
    granularity = distinctWeeks.size > 16 ? 'month' : 'week';
  }

  const buckets = new Map<string, { label: string; sum: number; count: number; sortKey: string }>();

  for (const rev of withAcc) {
    let key: string;
    let label: string;

    if (granularity === 'day') {
      key = rev.doneISO;
      label = formatDayMonth(rev.doneDate);
    } else if (granularity === 'week') {
      const weekStart = getWeekStartMonday(rev.doneDate);
      key = formatLocalISO(weekStart);
      label = `Sem ${formatDayMonth(weekStart)}`;
    } else {
      const y = rev.doneDate.getFullYear();
      const m = rev.doneDate.getMonth();
      key = `${y}-${String(m + 1).padStart(2, '0')}`;
      label = `${MONTH_SHORT[m]}/${String(y).slice(-2)}`;
    }

    const existing = buckets.get(key);
    if (existing) {
      existing.sum += rev.accuracy as number;
      existing.count += 1;
    } else {
      buckets.set(key, {
        label,
        sum: rev.accuracy as number,
        count: 1,
        sortKey: key,
      });
    }
  }

  const points = Array.from(buckets.values())
    .sort((a, b) => a.sortKey.localeCompare(b.sortKey))
    .map((b) => ({
      key: b.sortKey,
      label: b.label,
      accuracy: Math.round(b.sum / b.count),
      count: b.count,
    }));

  return { points, granularity };
}

function buildHeatmap(
  allReviews: NormalizedReview[],
  today: Date
): HeatmapSummary {
  const countsByDate = new Map<string, number>();
  for (const rev of allReviews) {
    countsByDate.set(rev.doneISO, (countsByDate.get(rev.doneISO) || 0) + 1);
  }

  // 12 colunas fixas (semanas Seg–Dom) encerrando na semana de `today`
  const currentWeekMonday = getWeekStartMonday(today);
  const startMonday = addDays(currentWeekMonday, -11 * 7);

  const weeks: HeatmapCell[][] = [];
  const cells: HeatmapCell[] = [];
  let activeDaysIn12Weeks = 0;
  let bestDayCount = 0;
  let totalReviewsIn12Weeks = 0;

  for (let w = 0; w < 12; w++) {
    const weekCells: HeatmapCell[] = [];
    for (let d = 0; d < 7; d++) {
      const dateObj = addDays(startMonday, w * 7 + d);
      const iso = formatLocalISO(dateObj);
      const isFuture = diffDaysLocal(dateObj, today) > 0;
      const count = isFuture ? 0 : countsByDate.get(iso) || 0;

      if (!isFuture) {
        totalReviewsIn12Weeks += count;
        if (count > 0) activeDaysIn12Weeks += 1;
        if (count > bestDayCount) bestDayCount = count;
      }

      const cell: HeatmapCell = {
        date: iso,
        label: `${WEEKDAY_SHORT[dateObj.getDay()]} ${formatDayMonth(dateObj)}`,
        count,
        level: getHeatmapLevel(count),
        isFuture,
      };
      weekCells.push(cell);
      cells.push(cell);
    }
    weeks.push(weekCells);
  }

  return {
    weeks,
    cells,
    activeDaysIn12Weeks,
    bestDayCount,
    totalReviewsIn12Weeks,
  };
}

function computeConsistentWeeks(
  allReviews: NormalizedReview[],
  today: Date,
  weeklyTarget: number
): number {
  const activeDates = new Set(allReviews.map((r) => r.doneISO));
  const minRequired = Math.max(1, weeklyTarget - 1); // tolerância saudável para 1 dia de folga/plantão
  const currentMonday = getWeekStartMonday(today);

  let streak = 0;
  for (let w = 0; w < 52; w++) {
    const weekStart = addDays(currentMonday, -w * 7);
    let activeInWeek = 0;
    for (let d = 0; d < 7; d++) {
      const dayObj = addDays(weekStart, d);
      if (diffDaysLocal(dayObj, today) > 0) continue;
      if (activeDates.has(formatLocalISO(dayObj))) {
        activeInWeek += 1;
      }
    }

    if (activeInWeek >= minRequired) {
      streak += 1;
    } else {
      // Se a semana corrente ainda está em andamento, não quebra a sequência histórica
      if (w === 0) continue;
      break;
    }
  }

  return streak;
}

function computeAccuracyDelta(
  allReviews: NormalizedReview[],
  period: AnalyticsPeriod,
  today: Date
): number | null {
  const days = getPeriodDays(period);
  if (!days) return null;

  const currentStart = addDays(today, -(days - 1));
  const prevEnd = addDays(currentStart, -1);
  const prevStart = addDays(prevEnd, -(days - 1));

  const current = allReviews.filter(
    (r) => r.accuracy !== null && diffDaysLocal(r.doneDate, currentStart) >= 0 && diffDaysLocal(r.doneDate, today) <= 0
  );
  const previous = allReviews.filter(
    (r) => r.accuracy !== null && diffDaysLocal(r.doneDate, prevStart) >= 0 && diffDaysLocal(r.doneDate, prevEnd) <= 0
  );

  if (current.length < 2 || previous.length < 2) {
    return null;
  }

  const avgCurrent = current.reduce((acc, r) => acc + (r.accuracy as number), 0) / current.length;
  const avgPrev = previous.reduce((acc, r) => acc + (r.accuracy as number), 0) / previous.length;
  return Math.round(avgCurrent - avgPrev);
}

/**
 * Motor puro e determinístico de Estatísticas do MedStudium.
 * Compatível com Supabase online, Modo Local Admin e testes diretos em Node 24.
 */
export function computeAnalytics(input: AnalyticsInput): AnalyticsSummary {
  const today = startOfLocalDay(input.today ?? new Date());
  const todayISO = formatLocalISO(today);
  const targetAccuracy: 80 | 90 = input.targetAccuracy === 80 ? 80 : 90;
  const themes = Array.isArray(input.themes) ? input.themes : [];
  const normalizedReviews = normalizeReviews(Array.isArray(input.reviews) ? input.reviews : []);
  const weeklyTarget = clampNumber(
    typeof input.targetDaysPerWeek === 'number' ? Math.round(input.targetDaysPerWeek) : 5,
    1,
    7
  );

  const periodDays = getPeriodDays(input.period);
  const periodStartObj = periodDays ? addDays(today, -(periodDays - 1)) : null;
  const periodStartDate = periodStartObj ? formatLocalISO(periodStartObj) : null;

  const periodReviews = normalizedReviews.filter((r) => {
    if (diffDaysLocal(r.doneDate, today) > 0) return false;
    if (!periodStartObj) return true;
    return diffDaysLocal(r.doneDate, periodStartObj) >= 0;
  });

  // --- Snapshot Global de Questões & Precisão Ponderada ---
  let totalQuestions = 0;
  let totalCorrect = 0;

  for (const theme of themes) {
    const q = toSafeCount(theme.total_questoes);
    const c = Math.min(q, toSafeCount(theme.acertos));
    totalQuestions += q;
    totalCorrect += c;
  }

  const generalAccuracy =
    totalQuestions > 0 ? Math.round((totalCorrect / totalQuestions) * 100) : null;

  // --- Métricas de Revisões no Período ---
  const reviewsCompleted = periodReviews.length;
  const periodWithAcc = periodReviews.filter((r) => r.accuracy !== null);
  const averageReviewAccuracy =
    periodWithAcc.length > 0
      ? Math.round(
          periodWithAcc.reduce((acc, r) => acc + (r.accuracy as number), 0) / periodWithAcc.length
        )
      : null;

  const withDueDate = periodReviews.filter((r) => r.dueDate !== null);
  const onTimeCount = withDueDate.filter(
    (r) => diffDaysLocal(r.doneDate, r.dueDate as Date) <= 0
  ).length;
  const onTimeRate =
    withDueDate.length > 0 ? Math.round((onTimeCount / withDueDate.length) * 100) : null;

  // --- Constância Semanal (últimos 7 dias, sem punição) ---
  const last7Start = addDays(today, -6);
  const activeDaysLast7 = new Set(
    normalizedReviews
      .filter((r) => diffDaysLocal(r.doneDate, last7Start) >= 0 && diffDaysLocal(r.doneDate, today) <= 0)
      .map((r) => r.doneISO)
  ).size;

  const consistentWeeks = computeConsistentWeeks(normalizedReviews, today, weeklyTarget);
  const accuracyDelta = computeAccuracyDelta(normalizedReviews, input.period, today);

  // --- Evolução Temporal & Heatmap ---
  const { points: accuracySeries, granularity: accuracySeriesGranularity } =
    buildAccuracySeries(periodReviews, input.period);
  const heatmap = buildHeatmap(normalizedReviews, today);

  // --- Distribuição SRS (Partição 100% exclusiva: soma = themes.length) ---
  let overdueCount = 0;
  let learningCount = 0;
  let consolidatedCount = 0;
  let masteredCount = 0;

  const upcomingCounts = new Map<string, number>();

  for (const theme of themes) {
    const nextDate = parseLocalDate(theme.proxima_revisao);
    const difficulty = normalizeDifficulty(theme.dificuldade);
    const level =
      typeof theme.srs_level === 'number' && Number.isFinite(theme.srs_level) && theme.srs_level > 0
        ? Math.floor(theme.srs_level)
        : 0;

    const isOverdue = nextDate !== null && diffDaysLocal(nextDate, today) < 0;

    if (isOverdue) {
      overdueCount += 1;
    } else if (level >= 4 && difficulty !== 'Difícil') {
      masteredCount += 1;
    } else if (level >= 2 && level <= 3 && !(level === 2 && difficulty === 'Difícil')) {
      consolidatedCount += 1;
    } else {
      learningCount += 1;
    }

    if (nextDate && !isOverdue) {
      const daysAhead = diffDaysLocal(nextDate, today);
      if (daysAhead >= 0 && daysAhead <= 6) {
        const iso = formatLocalISO(nextDate);
        upcomingCounts.set(iso, (upcomingCounts.get(iso) || 0) + 1);
      }
    }
  }

  const totalThemes = themes.length;
  const toPct = (n: number) => (totalThemes > 0 ? Math.round((n / totalThemes) * 100) : 0);

  const srsDistribution: SrsBucket[] = [
    { key: 'overdue', label: 'Atrasados', count: overdueCount, percentage: toPct(overdueCount) },
    { key: 'learning', label: 'Aprendizado', count: learningCount, percentage: toPct(learningCount) },
    { key: 'consolidated', label: 'Consolidados', count: consolidatedCount, percentage: toPct(consolidatedCount) },
    { key: 'mastered', label: 'Dominados', count: masteredCount, percentage: toPct(masteredCount) },
  ];

  // --- Previsão de Carga: próximos 7 dias (anti-burnout) ---
  const upcomingDays: UpcomingLoadDay[] = [];
  let totalNext7 = 0;
  let dueToday = 0;

  for (let i = 0; i < 7; i++) {
    const dayObj = addDays(today, i);
    const iso = formatLocalISO(dayObj);
    const dueCount = upcomingCounts.get(iso) || 0;
    const isToday = i === 0;
    const dayOverdue = isToday ? overdueCount : 0;

    totalNext7 += dueCount;
    if (isToday) dueToday = dueCount;

    upcomingDays.push({
      date: iso,
      label: isToday ? 'Hoje' : formatDayMonth(dayObj),
      weekdayLabel: isToday ? 'Hoje' : WEEKDAY_SHORT[dayObj.getDay()],
      isToday,
      dueCount,
      overdueCount: dayOverdue,
      total: dueCount + dayOverdue,
    });
  }

  const suggestedDailyCap = Math.max(
    5,
    Math.ceil((totalNext7 + overdueCount) / Math.max(1, weeklyTarget))
  );
  const isHeavy =
    overdueCount >= 10 ||
    upcomingDays.some((d) => d.dueCount >= 10 && d.dueCount > suggestedDailyCap * 1.5);

  const upcomingLoad: UpcomingLoadSummary = {
    days: upcomingDays,
    overdueCount,
    dueToday,
    totalNext7,
    suggestedDailyCap,
    isHeavy,
  };

  // --- Area Breakdown Unificado (NÃO descarta áreas fora de preferredAreas!) ---
  const preferredSet = new Set(
    (input.preferredAreas || [])
      .map((a) => (typeof a === 'string' ? a.trim() : ''))
      .filter(Boolean)
  );

  const areaStats = new Map<
    string,
    { totalQuestions: number; totalCorrect: number; themeCount: number; isExtra: boolean }
  >();

  for (const area of preferredSet) {
    areaStats.set(area, {
      totalQuestions: 0,
      totalCorrect: 0,
      themeCount: 0,
      isExtra: false,
    });
  }

  for (const theme of themes) {
    const rawArea = typeof theme.grande_area === 'string' ? theme.grande_area.trim() : '';
    const areaName = rawArea || FALLBACK_AREA_LABEL;
    const q = toSafeCount(theme.total_questoes);
    const c = Math.min(q, toSafeCount(theme.acertos));

    const existing = areaStats.get(areaName);
    if (existing) {
      existing.totalQuestions += q;
      existing.totalCorrect += c;
      existing.themeCount += 1;
    } else {
      areaStats.set(areaName, {
        totalQuestions: q,
        totalCorrect: c,
        themeCount: 1,
        isExtra: preferredSet.size > 0 ? !preferredSet.has(areaName) : areaName === FALLBACK_AREA_LABEL,
      });
    }
  }

  const areaBreakdown: AreaBreakdownItem[] = Array.from(areaStats.entries())
    .map(([area, stats]) => ({
      area,
      totalQuestions: stats.totalQuestions,
      totalCorrect: stats.totalCorrect,
      accuracy:
        stats.totalQuestions > 0
          ? Math.round((stats.totalCorrect / stats.totalQuestions) * 100)
          : null,
      effortPercentage:
        totalQuestions > 0 ? Math.round((stats.totalQuestions / totalQuestions) * 100) : 0,
      themeCount: stats.themeCount,
      isExtra: stats.isExtra,
    }))
    .sort((a, b) => {
      if (a.totalQuestions === 0 && b.totalQuestions > 0) return 1;
      if (b.totalQuestions === 0 && a.totalQuestions > 0) return -1;
      const accDiff = (b.accuracy ?? -1) - (a.accuracy ?? -1);
      if (accDiff !== 0) return accDiff;
      if (b.totalQuestions !== a.totalQuestions) return b.totalQuestions - a.totalQuestions;
      return a.area.localeCompare(b.area, 'pt-BR');
    });

  // --- Temas de Foco (Algoritmo Determinístico) ---
  const refAccuracy = generalAccuracy ?? 70;
  const focusCandidates: FocusThemeItem[] = [];

  for (const theme of themes) {
    const difficulty = normalizeDifficulty(theme.dificuldade);
    const isHard = difficulty === 'Difícil';
    const totalQ = toSafeCount(theme.total_questoes);
    const correctQ = Math.min(totalQ, toSafeCount(theme.acertos));
    const derivedAcc = totalQ > 0 ? Math.round((correctQ / totalQ) * 100) : toSafeAccuracy(theme.taxa_acerto);
    const accuracyValue = totalQ > 0 ? derivedAcc : null;
    const srsLevel =
      typeof theme.srs_level === 'number' && Number.isFinite(theme.srs_level) && theme.srs_level > 0
        ? Math.floor(theme.srs_level)
        : 0;

    const nextDate = parseLocalDate(theme.proxima_revisao);
    const rawDaysOverdue = nextDate ? diffDaysLocal(today, nextDate) : 0;
    const daysOverdue = rawDaysOverdue > 0 ? rawDaysOverdue : 0;
    const isOverdue = daysOverdue > 0;
    const isBelowRef = totalQ > 0 && accuracyValue !== null && accuracyValue < refAccuracy;

    // Elegibilidade mínima: só entra se houver sinal concreto de atenção
    if (!isOverdue && !isHard && !isBelowRef) {
      continue;
    }

    let score = 0;
    const reasons: string[] = [];

    if (isOverdue) {
      score += Math.min(40, 15 + daysOverdue * 3);
      reasons.push(`Atrasado há ${daysOverdue}d`);
    }

    if (isBelowRef && accuracyValue !== null) {
      let accPoints = Math.min(35, Math.round((refAccuracy - accuracyValue) * 0.9));
      if (accuracyValue < 60) {
        accPoints += 5;
      }
      if (totalQ > 0 && totalQ < 5) {
        accPoints = Math.round(accPoints * 0.6);
      }
      score += accPoints;
      reasons.push(
        accuracyValue < 60
          ? `Acerto baixo (${accuracyValue}%)`
          : `Acerto ${accuracyValue}% (< ${refAccuracy}%)`
      );
      if (totalQ > 0 && totalQ < 5) {
        reasons.push('Baixo volume');
      }
    }

    if (isHard) {
      score += 25;
      reasons.push('Dificuldade alta');
    } else if (difficulty === 'Médio') {
      score += 8;
    }

    if (srsLevel <= 1 && totalQ >= 10 && accuracyValue !== null && accuracyValue < 80) {
      score += 8;
      reasons.push('Baixa retenção inicial');
    }

    if (nextDate === null && !theme.ultima_revisao) {
      score += 5;
      if (reasons.length === 0) {
        reasons.push('Nunca revisado');
      }
    }

    if (score <= 0) continue;

    const priority: FocusPriority =
      score >= 55 ? 'Crítico' : score >= 30 ? 'Alto' : 'Atenção';

    const rawArea = typeof theme.grande_area === 'string' ? theme.grande_area.trim() : '';

    focusCandidates.push({
      id: String(theme.id),
      name: String(theme.nome || 'Tema sem nome'),
      specialty: String(theme.especialidade || 'Geral'),
      area: rawArea || FALLBACK_AREA_LABEL,
      difficulty,
      accuracy: accuracyValue,
      totalQuestions: totalQ,
      srsLevel,
      daysOverdue,
      score,
      priority,
      primaryReason: reasons[0] || 'Requer revisão',
      reasons,
    });
  }

  focusCandidates.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (b.daysOverdue !== a.daysOverdue) return b.daysOverdue - a.daysOverdue;
    const accA = a.accuracy ?? 101;
    const accB = b.accuracy ?? 101;
    if (accA !== accB) return accA - accB;
    if (b.totalQuestions !== a.totalQuestions) return b.totalQuestions - a.totalQuestions;
    return a.name.localeCompare(b.name, 'pt-BR');
  });

  const focusThemes = focusCandidates.slice(0, 5);

  return {
    period: input.period,
    targetAccuracy,
    periodStartDate,
    periodEndDate: todayISO,
    hasAnyData: themes.length > 0 || normalizedReviews.length > 0,
    kpis: {
      generalAccuracy,
      accuracyDelta,
      totalQuestions,
      totalCorrect,
      totalThemes,
      reviewsCompleted,
      averageReviewAccuracy,
      onTimeRate,
      activeDaysLast7,
      weeklyTarget,
      consistentWeeks,
      masteredCount,
      overdueCount,
    },
    accuracySeries,
    accuracySeriesGranularity,
    heatmap,
    srsDistribution,
    upcomingLoad,
    areaBreakdown,
    focusThemes,
  };
}
