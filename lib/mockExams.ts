import type { ExamId, TargetAccuracy } from './examIntelligence.ts';
import type { MedcofArea } from './medcofSchedule.ts';
import { notifyLocalDiskChange } from './localDiskSync.ts';
import { emitStudyMutation } from './studySyncBus.ts';

export type MockExamKind = 'prova_antiga' | 'simulado';

export interface MockExamAreaScore {
  total: number;
  correct: number;
}

export type MockExamAreaBreakdown = Partial<Record<MedcofArea, MockExamAreaScore>>;

export interface MockExamEntry {
  id: string;
  kind: MockExamKind;
  institution: string;
  examId?: ExamId;
  year?: number;
  title: string;
  date: string; // YYYY-MM-DD
  totalQuestions: number;
  correctAnswers: number;
  accuracy: number; // 0..100 (desempenho pessoal)
  durationMinutes?: number;
  notes?: string;
  areaBreakdown?: MockExamAreaBreakdown;
  createdAt: string;
}

export type AddMockExamInput = Omit<MockExamEntry, 'id' | 'accuracy' | 'createdAt'>;

export type SuggestedMockExamTag =
  | 'Banca-Alvo'
  | 'Similaridade Muito Alta'
  | 'Similaridade Alta'
  | 'Simulado Semanal';

export interface SuggestedMockExam {
  key: string;
  kind: MockExamKind;
  institution: string;
  examId?: ExamId;
  year?: number;
  title: string;
  suggestedQuestions: number;
  tagLabel: SuggestedMockExamTag;
  description: string;
}

export interface WeeklyMockExamStatus {
  weekStartISO: string;
  weekEndISO: string;
  completedThisWeek: number;
  targetPerWeek: number;
  isDoneThisWeek: boolean;
  activeWeeksLast8: number;
}

export interface InstitutionMockStats {
  institution: string;
  count: number;
  averageAccuracy: number;
  latestAccuracy: number;
  bestAccuracy: number;
}

export interface MockExamTrendPoint {
  id: string;
  date: string;
  label: string;
  title: string;
  institution: string;
  accuracy: number;
  totalQuestions: number;
  correctAnswers: number;
}

export interface MockExamStatsSummary {
  totalCount: number;
  /** Média simples das notas percentuais das provas/simulados cadastrados (0..100). */
  averageAccuracy: number | null;
  latestExam: MockExamEntry | null;
  previousDelta: number | null;
  bestExam: MockExamEntry | null;
  totalQuestionsSolved: number;
  examsAtOrAboveTarget: number;
  targetAccuracy: TargetAccuracy;
  weeklyStatus: WeeklyMockExamStatus;
  trendSeries: MockExamTrendPoint[];
  byInstitution: InstitutionMockStats[];
  nextSuggestions: SuggestedMockExam[];
}

export const MOCK_EXAMS_STORAGE_KEY = 'medstudium_mock_exams_v1';

const VALID_AREAS: readonly MedcofArea[] = [
  'Clínica Médica',
  'Ginecologia e Obstetrícia',
  'Pediatria',
  'Medicina Preventiva',
  'Cirurgia Geral',
];

const DEFAULT_EXAMS: ExamId[] = ['FELUMA', 'SCMBH', 'PSU-MG'];
const MS_PER_DAY = 24 * 60 * 60 * 1000;

export const SUGGESTED_MOCK_EXAMS: SuggestedMockExam[] = [
  {
    key: 'psu-mg-2026',
    kind: 'prova_antiga',
    institution: 'PSU-MG',
    examId: 'PSU-MG',
    year: 2026,
    title: 'PSU-MG 2026',
    suggestedQuestions: 75,
    tagLabel: 'Banca-Alvo',
    description: 'Edição recente da banca oficial mineira — ótima calibração de raciocínio clínico.',
  },
  {
    key: 'scmbh-2026',
    kind: 'prova_antiga',
    institution: 'SCMBH',
    examId: 'SCMBH',
    year: 2026,
    title: 'SCMBH 2026',
    suggestedQuestions: 75,
    tagLabel: 'Banca-Alvo',
    description: 'Prova oficial da Santa Casa BH com forte foco nas grandes áreas clássicas.',
  },
  {
    key: 'feluma-2026',
    kind: 'prova_antiga',
    institution: 'FELUMA',
    examId: 'FELUMA',
    year: 2026,
    title: 'FELUMA 2026',
    suggestedQuestions: 75,
    tagLabel: 'Banca-Alvo',
    description: 'Prova oficial FELUMA — excelente treino de ritmo e objetividade.',
  },
  {
    key: 'simulado-semanal-medcof',
    kind: 'simulado',
    institution: 'Simulado MedCof',
    title: 'Simulado Semanal MedCof',
    suggestedQuestions: 100,
    tagLabel: 'Simulado Semanal',
    description: 'Treino semanal completo para acompanhar evolução rumo à meta.',
  },
  {
    key: 'psu-mg-2025',
    kind: 'prova_antiga',
    institution: 'PSU-MG',
    examId: 'PSU-MG',
    year: 2025,
    title: 'PSU-MG 2025',
    suggestedQuestions: 75,
    tagLabel: 'Banca-Alvo',
    description: 'Prova anterior essencial para consolidar o padrão de cobrança do PSU-MG.',
  },
  {
    key: 'scmbh-2025',
    kind: 'prova_antiga',
    institution: 'SCMBH',
    examId: 'SCMBH',
    year: 2025,
    title: 'SCMBH 2025',
    suggestedQuestions: 75,
    tagLabel: 'Banca-Alvo',
    description: 'Prova anterior da Santa Casa BH para reforço de estilo e gestão de tempo.',
  },
  {
    key: 'feluma-2025',
    kind: 'prova_antiga',
    institution: 'FELUMA',
    examId: 'FELUMA',
    year: 2025,
    title: 'FELUMA 2025',
    suggestedQuestions: 75,
    tagLabel: 'Banca-Alvo',
    description: 'Prova anterior FELUMA para revisão ativa dos temas mais cobrados.',
  },
  {
    key: 'psu-mg-2024',
    kind: 'prova_antiga',
    institution: 'PSU-MG',
    examId: 'PSU-MG',
    year: 2024,
    title: 'PSU-MG 2024',
    suggestedQuestions: 75,
    tagLabel: 'Banca-Alvo',
    description: 'Edição clássica para ampliar base de questões reais do PSU-MG.',
  },
  {
    key: 'scmbh-2024',
    kind: 'prova_antiga',
    institution: 'SCMBH',
    examId: 'SCMBH',
    year: 2024,
    title: 'SCMBH 2024',
    suggestedQuestions: 75,
    tagLabel: 'Banca-Alvo',
    description: 'Edição clássica da Santa Casa BH para simulado cronometrado.',
  },
  {
    key: 'feluma-2024',
    kind: 'prova_antiga',
    institution: 'FELUMA',
    examId: 'FELUMA',
    year: 2024,
    title: 'FELUMA 2024',
    suggestedQuestions: 75,
    tagLabel: 'Banca-Alvo',
    description: 'Edição clássica FELUMA para consolidar ritmo de prova.',
  },
  {
    key: 'semad-2026',
    kind: 'prova_antiga',
    institution: 'SEMAD',
    year: 2026,
    title: 'SEMAD 2026',
    suggestedQuestions: 100,
    tagLabel: 'Similaridade Muito Alta',
    description: 'Prova irmã presente entre as mais parecidas com FELUMA, SCMBH e PSU-MG.',
  },
  {
    key: 'fmabc-2026',
    kind: 'prova_antiga',
    institution: 'FMABC',
    year: 2026,
    title: 'FMABC 2026',
    suggestedQuestions: 100,
    tagLabel: 'Similaridade Muito Alta',
    description: 'Prova irmã com perfil muito próximo às três bancas mineiras.',
  },
  {
    key: 'hos-2026',
    kind: 'prova_antiga',
    institution: 'HOS',
    year: 2026,
    title: 'HOS 2026',
    suggestedQuestions: 100,
    tagLabel: 'Similaridade Muito Alta',
    description: 'Excelente simulado complementar, especialmente alinhado à FELUMA e SCMBH.',
  },
  {
    key: 'revalida-inep-2026',
    kind: 'prova_antiga',
    institution: 'REVALIDA-INEP',
    year: 2026,
    title: 'REVALIDA-INEP 2026',
    suggestedQuestions: 100,
    tagLabel: 'Similaridade Alta',
    description: 'Ótimo treino de raciocínio amplo alinhado a PSU-MG e SCMBH.',
  },
  {
    key: 'unaerp-2026',
    kind: 'prova_antiga',
    institution: 'UNAERP',
    year: 2026,
    title: 'UNAERP 2026',
    suggestedQuestions: 100,
    tagLabel: 'Similaridade Alta',
    description: 'Boa prova complementar para simular casos de PSU-MG e SCMBH.',
  },
];

// ============================================================================
// Storage seguro (localStorage + fallback em memória para Node 24)
// ============================================================================

const memoryStore = new Map<string, string>();

const safeStorage = {
  getItem(key: string): string | null {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        return window.localStorage.getItem(key);
      }
    } catch {
      // ignora indisponibilidade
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
      // ignora indisponibilidade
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
      // ignora indisponibilidade
    }
    memoryStore.delete(key);
  },
};

function generateId(): string {
  try {
    if (typeof globalThis !== 'undefined' && globalThis.crypto?.randomUUID) {
      return `mock-${globalThis.crypto.randomUUID()}`;
    }
  } catch {
    // fallback
  }
  return `mock-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function startOfLocalDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function addDays(date: Date, days: number): Date {
  const next = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  next.setDate(next.getDate() + days);
  return next;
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

function getWeekStartMonday(date: Date): Date {
  const day = date.getDay(); // 0 = Dom, 1 = Seg
  const offset = day === 0 ? -6 : 1 - day;
  return addDays(date, offset);
}

function diffDaysLocal(a: Date, b: Date): number {
  const utcA = Date.UTC(a.getFullYear(), a.getMonth(), a.getDate());
  const utcB = Date.UTC(b.getFullYear(), b.getMonth(), b.getDate());
  return Math.round((utcA - utcB) / MS_PER_DAY);
}

function validateAndSanitizeBreakdown(
  raw?: MockExamAreaBreakdown
): MockExamAreaBreakdown | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const result: MockExamAreaBreakdown = {};
  let hasAny = false;

  for (const area of VALID_AREAS) {
    const score = raw[area];
    if (!score) continue;
    const total = Math.round(Number(score.total));
    const correct = Math.round(Number(score.correct));
    if (!Number.isFinite(total) || total < 0) {
      throw new Error(`Total de questões inválido em ${area}.`);
    }
    if (total === 0) continue;
    if (!Number.isFinite(correct) || correct < 0 || correct > total) {
      throw new Error(`Acertos inválidos em ${area} (informe entre 0 e ${total}).`);
    }
    result[area] = { total, correct };
    hasAny = true;
  }

  return hasAny ? result : undefined;
}

function validateEntryInput(input: AddMockExamInput): Omit<MockExamEntry, 'id' | 'createdAt'> {
  const kind: MockExamKind = input.kind === 'simulado' ? 'simulado' : 'prova_antiga';
  const institution = String(input.institution || '').trim().slice(0, 80);
  if (!institution) {
    throw new Error('Informe a instituição ou nome do simulado.');
  }

  const title = String(input.title || '').trim().slice(0, 120) || institution;
  const parsedDate = parseLocalDate(input.date);
  if (!parsedDate) {
    throw new Error('Informe uma data válida no formato YYYY-MM-DD.');
  }
  const dateISO = formatLocalISO(parsedDate);

  const totalQuestions = Math.round(Number(input.totalQuestions));
  const correctAnswers = Math.round(Number(input.correctAnswers));

  if (!Number.isFinite(totalQuestions) || totalQuestions <= 0 || totalQuestions > 1000) {
    throw new Error('O total de questões deve ser maior que zero.');
  }
  if (!Number.isFinite(correctAnswers) || correctAnswers < 0 || correctAnswers > totalQuestions) {
    throw new Error('A quantidade de acertos deve estar entre 0 e o total de questões.');
  }

  let year: number | undefined;
  if (input.year !== undefined && input.year !== null && String(input.year).trim() !== '') {
    const numYear = Math.round(Number(input.year));
    if (Number.isFinite(numYear) && numYear >= 1990 && numYear <= 2035) {
      year = numYear;
    }
  }

  let durationMinutes: number | undefined;
  if (input.durationMinutes !== undefined && input.durationMinutes !== null) {
    const numDur = Math.round(Number(input.durationMinutes));
    if (Number.isFinite(numDur) && numDur > 0 && numDur <= 1440) {
      durationMinutes = numDur;
    }
  }

  const examId: ExamId | undefined =
    input.examId && DEFAULT_EXAMS.includes(input.examId) ? input.examId : undefined;
  const notes = typeof input.notes === 'string' && input.notes.trim() ? input.notes.trim().slice(0, 600) : undefined;
  const areaBreakdown = validateAndSanitizeBreakdown(input.areaBreakdown);
  const accuracy = Math.round((correctAnswers / totalQuestions) * 100);

  return {
    kind,
    institution,
    ...(examId ? { examId } : {}),
    ...(year ? { year } : {}),
    title,
    date: dateISO,
    totalQuestions,
    correctAnswers,
    accuracy,
    ...(durationMinutes ? { durationMinutes } : {}),
    ...(notes ? { notes } : {}),
    ...(areaBreakdown ? { areaBreakdown } : {}),
  };
}

function sortExamsChronologicallyDesc(exams: MockExamEntry[]): MockExamEntry[] {
  return exams.slice().sort((a, b) => {
    if (a.date !== b.date) return b.date.localeCompare(a.date);
    return b.createdAt.localeCompare(a.createdAt);
  });
}

// ============================================================================
// CRUD & Persistência
// ============================================================================

export function loadMockExams(): MockExamEntry[] {
  const raw = safeStorage.getItem(MOCK_EXAMS_STORAGE_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const valid = parsed.filter(
      (item): item is MockExamEntry =>
        Boolean(item) &&
        typeof item.id === 'string' &&
        typeof item.title === 'string' &&
        typeof item.institution === 'string' &&
        typeof item.date === 'string' &&
        typeof item.totalQuestions === 'number' &&
        typeof item.correctAnswers === 'number'
    );
    return sortExamsChronologicallyDesc(valid);
  } catch {
    return [];
  }
}

function writeMockExamsLocal(exams: MockExamEntry[]): MockExamEntry[] {
  const sorted = sortExamsChronologicallyDesc(Array.isArray(exams) ? exams : []);
  safeStorage.setItem(MOCK_EXAMS_STORAGE_KEY, JSON.stringify(sorted));
  notifyLocalDiskChange();
  return sorted;
}

export function saveMockExams(exams: MockExamEntry[]): MockExamEntry[] {
  const sorted = writeMockExamsLocal(exams);
  emitStudyMutation({ store: 'mockExams', type: 'replaceAll', entries: sorted });
  return sorted;
}

export function addMockExam(input: AddMockExamInput): MockExamEntry {
  const sanitized = validateEntryInput(input);
  const entry: MockExamEntry = {
    ...sanitized,
    id: generateId(),
    createdAt: new Date().toISOString(),
  };
  const current = loadMockExams();
  writeMockExamsLocal([entry, ...current]);
  emitStudyMutation({ store: 'mockExams', type: 'upsert', entry });
  return entry;
}

export function updateMockExam(
  id: string,
  patch: Partial<AddMockExamInput>
): MockExamEntry | null {
  const current = loadMockExams();
  const idx = current.findIndex((item) => item.id === id);
  if (idx < 0) return null;

  const existing = current[idx];
  const merged: AddMockExamInput = {
    kind: patch.kind ?? existing.kind,
    institution: patch.institution ?? existing.institution,
    examId: patch.examId !== undefined ? patch.examId : existing.examId,
    year: patch.year !== undefined ? patch.year : existing.year,
    title: patch.title ?? existing.title,
    date: patch.date ?? existing.date,
    totalQuestions: patch.totalQuestions ?? existing.totalQuestions,
    correctAnswers: patch.correctAnswers ?? existing.correctAnswers,
    durationMinutes:
      patch.durationMinutes !== undefined ? patch.durationMinutes : existing.durationMinutes,
    notes: patch.notes !== undefined ? patch.notes : existing.notes,
    areaBreakdown:
      patch.areaBreakdown !== undefined ? patch.areaBreakdown : existing.areaBreakdown,
  };

  const sanitized = validateEntryInput(merged);
  const updated: MockExamEntry = {
    ...sanitized,
    id: existing.id,
    createdAt: existing.createdAt,
  };

  const next = current.slice();
  next[idx] = updated;
  writeMockExamsLocal(next);
  emitStudyMutation({ store: 'mockExams', type: 'upsert', entry: updated });
  return updated;
}

export function deleteMockExam(id: string): MockExamEntry[] {
  const next = writeMockExamsLocal(loadMockExams().filter((item) => item.id !== id));
  emitStudyMutation({ store: 'mockExams', type: 'delete', id });
  return next;
}

export function clearMockExams(): void {
  safeStorage.removeItem(MOCK_EXAMS_STORAGE_KEY);
  notifyLocalDiskChange();
  emitStudyMutation({ store: 'mockExams', type: 'clear' });
}

// ============================================================================
// Motor Estatístico de Simulados e Provas Antigas
// ============================================================================

function normalizeMatchKey(raw?: string | null): string {
  return String(raw || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function computeMockExamStats(input: {
  exams: MockExamEntry[];
  selectedExams?: ExamId[];
  targetAccuracy?: TargetAccuracy;
  institutionFilter?: string;
  today?: Date;
}): MockExamStatsSummary {
  const today = startOfLocalDay(input.today ?? new Date());
  const targetAccuracy: TargetAccuracy = input.targetAccuracy === 80 ? 80 : 90;
  const selectedExams: ExamId[] =
    Array.isArray(input.selectedExams) && input.selectedExams.length > 0
      ? input.selectedExams
      : DEFAULT_EXAMS;

  const allExams = sortExamsChronologicallyDesc(Array.isArray(input.exams) ? input.exams : []);
  const filterNorm = input.institutionFilter ? normalizeMatchKey(input.institutionFilter) : '';

  const filtered = filterNorm && filterNorm !== 'todas'
    ? allExams.filter((e) => {
        if (filterNorm === 'simulados' || filterNorm === 'simulado') {
          return e.kind === 'simulado';
        }
        return (
          normalizeMatchKey(e.institution) === filterNorm ||
          (e.examId && normalizeMatchKey(e.examId) === filterNorm)
        );
      })
    : allExams;

  const totalCount = filtered.length;
  const totalQuestionsSolved = filtered.reduce((acc, e) => acc + e.totalQuestions, 0);
  const averageAccuracy =
    totalCount > 0
      ? Math.round(filtered.reduce((acc, e) => acc + e.accuracy, 0) / totalCount)
      : null;

  const latestExam = filtered[0] ?? null;
  const prevExam = filtered[1] ?? null;
  const previousDelta =
    latestExam && prevExam ? latestExam.accuracy - prevExam.accuracy : null;

  const bestExam =
    totalCount > 0
      ? filtered.reduce((best, cur) => (cur.accuracy > best.accuracy ? cur : best), filtered[0])
      : null;

  const examsAtOrAboveTarget = filtered.filter((e) => e.accuracy >= targetAccuracy).length;

  // --- Status Semanal (Seg–Dom local, sempre baseado em todas as provas!) ---
  const weekStart = getWeekStartMonday(today);
  const weekEnd = addDays(weekStart, 6);
  const weekStartISO = formatLocalISO(weekStart);
  const weekEndISO = formatLocalISO(weekEnd);

  const completedThisWeek = allExams.filter((e) => {
    const d = parseLocalDate(e.date);
    if (!d) return false;
    return diffDaysLocal(d, weekStart) >= 0 && diffDaysLocal(d, weekEnd) <= 0;
  }).length;

  let activeWeeksLast8 = 0;
  for (let w = 0; w < 8; w++) {
    const wStart = addDays(weekStart, -w * 7);
    const wEnd = addDays(wStart, 6);
    const hasExam = allExams.some((e) => {
      const d = parseLocalDate(e.date);
      if (!d) return false;
      return diffDaysLocal(d, wStart) >= 0 && diffDaysLocal(d, wEnd) <= 0;
    });
    if (hasExam) activeWeeksLast8 += 1;
  }

  const weeklyStatus: WeeklyMockExamStatus = {
    weekStartISO,
    weekEndISO,
    completedThisWeek,
    targetPerWeek: 1,
    isDoneThisWeek: completedThisWeek >= 1,
    activeWeeksLast8,
  };

  // --- Série Temporal Cronológica (respeita institutionFilter) ---
  const trendSeries: MockExamTrendPoint[] = filtered
    .slice()
    .reverse()
    .map((e) => {
      const d = parseLocalDate(e.date);
      return {
        id: e.id,
        date: e.date,
        label: d ? formatDayMonth(d) : e.date,
        title: e.title,
        institution: e.institution,
        accuracy: e.accuracy,
        totalQuestions: e.totalQuestions,
        correctAnswers: e.correctAnswers,
      };
    });

  // --- Desempenho por Instituição (sempre com todas as provas) ---
  const instMap = new Map<string, MockExamEntry[]>();
  for (const e of allExams) {
    const key = e.institution.trim();
    const list = instMap.get(key) || [];
    list.push(e);
    instMap.set(key, list);
  }

  const byInstitution: InstitutionMockStats[] = Array.from(instMap.entries())
    .map(([institution, items]) => {
      const sorted = sortExamsChronologicallyDesc(items);
      return {
        institution,
        count: sorted.length,
        averageAccuracy: Math.round(
          sorted.reduce((acc, item) => acc + item.accuracy, 0) / sorted.length
        ),
        latestAccuracy: sorted[0].accuracy,
        bestAccuracy: Math.max(...sorted.map((item) => item.accuracy)),
      };
    })
    .sort((a, b) => {
      if (b.count !== a.count) return b.count - a.count;
      return b.averageAccuracy - a.averageAccuracy;
    });

  // --- Próximas Sugestões (até 4 provas ainda não feitas) ---
  const doneTitles = new Set(allExams.map((e) => normalizeMatchKey(e.title)));
  const doneInstYears = new Set(
    allExams
      .filter((e) => e.year)
      .map((e) => `${normalizeMatchKey(e.institution)}-${e.year}`)
  );

  const selectedSet = new Set(selectedExams);
  const notDone = SUGGESTED_MOCK_EXAMS.filter((s) => {
    if (s.kind === 'simulado') return true; // simulado semanal é recorrente
    if (doneTitles.has(normalizeMatchKey(s.title))) return false;
    if (s.year && doneInstYears.has(`${normalizeMatchKey(s.institution)}-${s.year}`)) return false;
    return true;
  });

  notDone.sort((a, b) => {
    const aIsTarget = a.examId && selectedSet.has(a.examId) ? 3 : a.tagLabel === 'Similaridade Muito Alta' ? 2 : a.kind === 'simulado' ? 1 : 0;
    const bIsTarget = b.examId && selectedSet.has(b.examId) ? 3 : b.tagLabel === 'Similaridade Muito Alta' ? 2 : b.kind === 'simulado' ? 1 : 0;
    if (bIsTarget !== aIsTarget) return bIsTarget - aIsTarget;
    return (b.year || 0) - (a.year || 0);
  });

  return {
    totalCount,
    averageAccuracy,
    latestExam,
    previousDelta,
    bestExam,
    totalQuestionsSolved,
    examsAtOrAboveTarget,
    targetAccuracy,
    weeklyStatus,
    trendSeries,
    byInstitution,
    nextSuggestions: notDone.slice(0, 4),
  };
}
