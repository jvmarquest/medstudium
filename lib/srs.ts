export type SelfEvaluation = 'confiante' | 'razoavel' | 'revisar';
export type DifficultyLabel = 'Fácil' | 'Médio' | 'Difícil';

export interface CalculateNextReviewInput {
  currentLevel?: number;
  currentIntervalDays?: number;
  evaluation?: SelfEvaluation;
  accuracy?: number;
  examDate?: string | null;
  targetAccuracy?: 80 | 90;
  today?: Date;
}

export interface CalculateNextReviewResult {
  nextLevel: number;
  intervalDays: number;
  nextReviewDate: string;
  difficulty: DifficultyLabel;
  cappedByExam: boolean;
}

export interface PreviewIntervalItem {
  intervalDays: number;
  label: string;
  cappedByExam: boolean;
}

export type IntervalPreviewMap = Record<SelfEvaluation, PreviewIntervalItem>;

const SRS_INTERVALS: Record<DifficultyLabel, readonly number[]> = {
  Fácil: [1, 7, 30, 90, 180],
  Médio: [1, 5, 15, 45, 90],
  Difícil: [1, 2, 5, 10, 10],
};

function startOfLocalDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function formatLocalDateISO(date: Date): string {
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

function resolveDifficulty(
  evaluation?: SelfEvaluation,
  accuracy?: number,
  targetAccuracy?: 80 | 90
): DifficultyLabel {
  if (evaluation === 'confiante') return 'Fácil';
  if (evaluation === 'razoavel') return 'Médio';
  if (evaluation === 'revisar') return 'Difícil';

  const safeAcc = typeof accuracy === 'number' && Number.isFinite(accuracy) ? accuracy : 0;
  if (targetAccuracy === 90) {
    // Modo Rota 90%: acertos entre 75% e 89% recebem reforço ('Médio') em vez de espaçamento longo ('Fácil')
    if (safeAcc >= 90) return 'Fácil';
    if (safeAcc >= 50) return 'Médio';
    return 'Difícil';
  }

  if (safeAcc >= 80) return 'Fácil';
  if (safeAcc >= 50) return 'Médio';
  return 'Difícil';
}

function formatIntervalLabel(days: number): string {
  if (days <= 0) return 'Hoje';
  if (days === 1) return '+1d';
  if (days >= 30 && days % 30 === 0 && days < 180) {
    return `+${days / 30}m`;
  }
  return `+${days}d`;
}

/**
 * Calcula o próximo intervalo de revisão SRS compatível com o modelo atual do MedStudium
 * (`srs_level`, `proxima_revisao`, `dificuldade`) e aplica teto adaptativo pré-prova
 * baseado na data da prova (`examDate` — heurística ISI/RI de Cepeda).
 */
export function calculateNextReview(
  input: CalculateNextReviewInput
): CalculateNextReviewResult {
  const baseDate = startOfLocalDay(input.today ?? new Date());
  const currentLevel =
    typeof input.currentLevel === 'number' && Number.isFinite(input.currentLevel) && input.currentLevel >= 0
      ? Math.floor(input.currentLevel)
      : 0;
  const nextLevel = currentLevel + 1;

  const difficulty = resolveDifficulty(input.evaluation, input.accuracy, input.targetAccuracy);
  const intervals = SRS_INTERVALS[difficulty];
  const index = Math.min(Math.max(nextLevel - 1, 0), intervals.length - 1);
  let intervalDays = intervals[index];

  // Garante progressão coerente quando o caller fornece intervalo anterior válido
  if (
    typeof input.currentIntervalDays === 'number' &&
    Number.isFinite(input.currentIntervalDays) &&
    input.currentIntervalDays > 0 &&
    difficulty === 'Fácil' &&
    nextLevel > intervals.length
  ) {
    intervalDays = Math.min(Math.round(input.currentIntervalDays * 1.5), 180);
  }

  let cappedByExam = false;
  const examDateObj = parseLocalDate(input.examDate);

  if (examDateObj) {
    const msPerDay = 24 * 60 * 60 * 1000;
    const daysUntilExam = Math.round((examDateObj.getTime() - baseDate.getTime()) / msPerDay);

    if (daysUntilExam > 0) {
      // Teto pré-prova (Cepeda): evita agendar revisão depois da prova e mantém ao menos
      // uma checagem proporcional quando a prova está próxima.
      let maxDaysBeforeExam: number;
      if (daysUntilExam <= 1) {
        maxDaysBeforeExam = 1;
      } else if (daysUntilExam <= 14) {
        maxDaysBeforeExam = Math.max(1, Math.min(daysUntilExam - 1, Math.ceil(daysUntilExam * 0.4)));
      } else if (daysUntilExam <= 60) {
        maxDaysBeforeExam = Math.max(1, Math.min(daysUntilExam - 1, Math.ceil(daysUntilExam * 0.25)));
      } else {
        maxDaysBeforeExam = Math.max(1, Math.min(daysUntilExam - 2, Math.ceil(daysUntilExam * 0.2)));
      }

      if (intervalDays > maxDaysBeforeExam) {
        intervalDays = maxDaysBeforeExam;
        cappedByExam = true;
      }
    }
  }

  const nextDate = new Date(baseDate);
  nextDate.setDate(nextDate.getDate() + intervalDays);

  return {
    nextLevel,
    intervalDays,
    nextReviewDate: formatLocalDateISO(nextDate),
    difficulty,
    cappedByExam,
  };
}

/**
 * Gera a prévia de intervalos para os três botões de autoavaliação.
 */
export function previewNextIntervals(input: {
  currentLevel?: number;
  examDate?: string | null;
  targetAccuracy?: 80 | 90;
  today?: Date;
}): IntervalPreviewMap {
  const keys: SelfEvaluation[] = ['revisar', 'razoavel', 'confiante'];
  const result = {} as IntervalPreviewMap;

  for (const evaluation of keys) {
    const calc = calculateNextReview({
      currentLevel: input.currentLevel,
      evaluation,
      examDate: input.examDate,
      targetAccuracy: input.targetAccuracy,
      today: input.today,
    });
    result[evaluation] = {
      intervalDays: calc.intervalDays,
      label: formatIntervalLabel(calc.intervalDays),
      cappedByExam: calc.cappedByExam,
    };
  }

  return result;
}
