export type SelfEvaluation = 'confiante' | 'razoavel' | 'revisar';
export type DifficultyLabel = 'Fácil' | 'Médio' | 'Difícil';
export type SrsPrevalenceLevel = 'alta' | 'media' | 'baixa' | 'irrelevante';
export type FsrsGrade = 1 | 2 | 3 | 4; // 1=Again/Lapse, 2=Hard, 3=Good, 4=Easy
export type AdaptiveDosageMode =
  | 'diagnostico'
  | 'reforco_intensivo'
  | 'consolidacao'
  | 'ajuste_fino'
  | 'manutencao_leve'
  | 'manutencao_relampago';

/**
 * Pesos padrão oficiais do FSRS-5 (Free Spaced Repetition Scheduler — Ye et al., KDD 2022).
 * Modelo DSR: Difficulty (D ∈ [1,10]), Stability (S em dias), Retrievability (R(t, S)).
 */
export const FSRS5_WEIGHTS = [
  0.40255, 1.18385, 3.173, 15.69105, 7.1949,
  0.5345, 1.4604, 0.0046, 1.54575, 0.1192,
  1.01925, 1.9395, 0.11, 0.29605, 2.2698,
  0.2315, 2.9898, 0.51655, 0.6621,
] as const;

export const FSRS_DECAY = -0.5;
export const FSRS_FACTOR = 19 / 81; // garante R(S, S) = (1 + 19/81)^(-0.5) = 0.90

/**
 * Retenção desejada calibrada pela prevalência qualitativa nas bancas-alvo.
 * Temas de Alta Prevalência têm retenção alvo maior (intervalos mais curtos).
 */
export const DESIRED_RETENTION_90: Record<SrsPrevalenceLevel, number> = {
  alta: 0.92,
  media: 0.9,
  baixa: 0.85,
  irrelevante: 0.8,
};

export const DESIRED_RETENTION_80: Record<SrsPrevalenceLevel, number> = {
  alta: 0.88,
  media: 0.85,
  baixa: 0.82,
  irrelevante: 0.78,
};

const FALLBACK_STABILITY_BY_LEVEL = [1, 3, 7, 18, 45, 90] as const;

export interface CalculateNextReviewInput {
  currentLevel?: number;
  currentIntervalDays?: number;
  evaluation?: SelfEvaluation;
  accuracy?: number;
  examDate?: string | null;
  targetAccuracy?: 80 | 90;
  prevalenceLevel?: SrsPrevalenceLevel | null;
  srsStability?: number | null;
  srsDifficulty?: number | null;
  srsLapses?: number;
  lastReviewDate?: string | null;
  totalQuestions?: number;
  today?: Date;
}

export interface CalculateNextReviewResult {
  nextLevel: number;
  intervalDays: number;
  nextReviewDate: string;
  difficulty: DifficultyLabel;
  cappedByExam: boolean;
  stability: number;
  fsrsDifficulty: number;
  retrievability: number;
  desiredRetention: number;
  lapses: number;
  grade: FsrsGrade;
  isLapse: boolean;
}

export interface PreviewIntervalItem {
  intervalDays: number;
  label: string;
  cappedByExam: boolean;
  isLapse: boolean;
}

export type IntervalPreviewMap = Record<SelfEvaluation, PreviewIntervalItem>;

export interface AdaptiveDosageInput {
  prevalenceLevel?: SrsPrevalenceLevel | null;
  totalQuestions?: number;
  correctQuestions?: number;
  recentAccuracy?: number | null;
  targetAccuracy?: 80 | 90;
  srsStability?: number | null;
  srsLapses?: number;
  isOverdue?: boolean;
  maxBoost?: number;
}

export interface AdaptiveDosageResult {
  suggestedQuestions: number;
  questionMultiplier: number;
  mode: AdaptiveDosageMode;
  label: string;
  reason: string;
  posteriorAccuracy: number | null;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function roundTo(value: number, decimals: number): number {
  const factor = Math.pow(10, decimals);
  return Math.round(value * factor) / factor;
}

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

function diffDaysLocal(a: Date, b: Date): number {
  const msPerDay = 24 * 60 * 60 * 1000;
  const utcA = Date.UTC(a.getFullYear(), a.getMonth(), a.getDate());
  const utcB = Date.UTC(b.getFullYear(), b.getMonth(), b.getDate());
  return Math.round((utcA - utcB) / msPerDay);
}

function resolveFsrsGrade(
  evaluation?: SelfEvaluation,
  accuracy?: number,
  targetAccuracy?: 80 | 90
): FsrsGrade {
  if (evaluation === 'revisar') return 1;
  if (evaluation === 'razoavel') return 2;
  if (evaluation === 'confiante') return 4;

  const safeAcc = typeof accuracy === 'number' && Number.isFinite(accuracy) ? accuracy : 0;
  if (targetAccuracy === 80) {
    if (safeAcc < 55) return 1;
    if (safeAcc < 70) return 2;
    if (safeAcc < 85) return 3;
    return 4;
  }

  // Modo Rota 90% (default)
  if (safeAcc < 60) return 1;
  if (safeAcc < 80) return 2;
  if (safeAcc < 90) return 3;
  return 4;
}

function gradeToDifficultyLabel(grade: FsrsGrade): DifficultyLabel {
  if (grade === 4) return 'Fácil';
  if (grade === 1) return 'Difícil';
  return 'Médio';
}

function resolveDesiredRetention(
  prevalenceLevel?: SrsPrevalenceLevel | null,
  targetAccuracy?: 80 | 90
): number {
  const level: SrsPrevalenceLevel = prevalenceLevel ?? 'media';
  return targetAccuracy === 80 ? DESIRED_RETENTION_80[level] : DESIRED_RETENTION_90[level];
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
 * Calcula o próximo intervalo de revisão com o motor híbrido científico:
 * - FSRS-5 DSR (Ye et al., KDD 2022) para estabilidade (S), dificuldade (D) e recuperabilidade (R)
 * - Retenção desejada calibrada por prevalência qualitativa da banca-alvo
 * - Correção real de lapsos (reduz estabilidade e nível em vez de incrementar)
 * - Teto adaptativo pré-prova de Cepeda et al. (2008, Psychological Science)
 */
export function calculateNextReview(
  input: CalculateNextReviewInput
): CalculateNextReviewResult {
  const w = FSRS5_WEIGHTS;
  const baseDate = startOfLocalDay(input.today ?? new Date());
  const currentLevel =
    typeof input.currentLevel === 'number' && Number.isFinite(input.currentLevel) && input.currentLevel >= 0
      ? Math.floor(input.currentLevel)
      : 0;
  const currentLapses =
    typeof input.srsLapses === 'number' && Number.isFinite(input.srsLapses) && input.srsLapses >= 0
      ? Math.floor(input.srsLapses)
      : 0;

  const targetAccuracy: 80 | 90 = input.targetAccuracy === 80 ? 80 : 90;
  const prevalenceLevel: SrsPrevalenceLevel = input.prevalenceLevel ?? 'media';
  const grade = resolveFsrsGrade(input.evaluation, input.accuracy, targetAccuracy);
  const difficulty = gradeToDifficultyLabel(grade);
  const desiredRetention = resolveDesiredRetention(prevalenceLevel, targetAccuracy);

  const hasValidPrevStability =
    typeof input.srsStability === 'number' &&
    Number.isFinite(input.srsStability) &&
    input.srsStability > 0;

  const isFirstReview = currentLevel === 0 && !hasValidPrevStability;

  let nextS: number;
  let nextD: number;
  let retrievability: number;
  let isLapse: boolean;
  let lapses: number;
  let nextLevel: number;

  if (isFirstReview) {
    let s0: number = w[grade - 1];
    // Proteção contra falsa maestria em amostra minúscula na 1ª sessão (ex.: 2/2 = 100%)
    if (
      grade === 4 &&
      typeof input.totalQuestions === 'number' &&
      Number.isFinite(input.totalQuestions) &&
      input.totalQuestions > 0 &&
      input.totalQuestions < 10
    ) {
      s0 = Math.min(s0, 7.0);
    }

    nextS = clamp(s0, 0.4, 365);
    nextD = clamp(w[4] - Math.exp(w[5] * (grade - 1)) + 1, 1, 10);
    retrievability = 1;
    isLapse = grade === 1;
    lapses = currentLapses + (isLapse ? 1 : 0);
    nextLevel = 1;
  } else {
    const fallbackIdx = clamp(currentLevel, 0, FALLBACK_STABILITY_BY_LEVEL.length - 1);
    const prevS = hasValidPrevStability
      ? input.srsStability!
      : typeof input.currentIntervalDays === 'number' &&
          Number.isFinite(input.currentIntervalDays) &&
          input.currentIntervalDays > 0
        ? input.currentIntervalDays
        : FALLBACK_STABILITY_BY_LEVEL[fallbackIdx];

    const prevD =
      typeof input.srsDifficulty === 'number' &&
      Number.isFinite(input.srsDifficulty) &&
      input.srsDifficulty >= 1 &&
      input.srsDifficulty <= 10
        ? input.srsDifficulty
        : 5.0;

    const lastRevParsed = parseLocalDate(input.lastReviewDate);
    const elapsedDays = lastRevParsed
      ? Math.max(0, diffDaysLocal(baseDate, lastRevParsed))
      : Math.max(1, Math.round(prevS));

    retrievability =
      elapsedDays === 0
        ? 1
        : Math.pow(1 + FSRS_FACTOR * (elapsedDays / prevS), FSRS_DECAY);

    // Atualização de dificuldade FSRS-5 com reversão à média
    const d0Easy = clamp(w[4] - Math.exp(w[5] * 3) + 1, 1, 10);
    const deltaD = -w[6] * (grade - 3);
    const dRaw = prevD + deltaD * ((10 - prevD) / 9);
    nextD = clamp(w[7] * d0Easy + (1 - w[7]) * dRaw, 1, 10);

    if (grade === 1) {
      // Lapso real: reduz estabilidade e nível (corrige o bug onde errar ainda subia o nível)
      const sLapse =
        w[11] *
        Math.pow(nextD, -w[12]) *
        (Math.pow(prevS + 1, w[13]) - 1) *
        Math.exp(w[14] * (1 - retrievability));
      nextS = clamp(Math.min(prevS * 0.5, sLapse), 0.4, Math.max(1.5, prevS * 0.5));
      isLapse = true;
      lapses = currentLapses + 1;
      nextLevel = Math.max(1, currentLevel - 1);
    } else {
      if (elapsedDays === 0) {
        nextS = clamp(prevS * Math.exp(w[17] * (grade - 3 + w[18])), 0.4, 365);
      } else {
        const hardPenalty = grade === 2 ? w[15] : 1;
        const easyBonus = grade === 4 ? w[16] : 1;
        const growth =
          Math.exp(w[8]) *
          (11 - nextD) *
          Math.pow(prevS, -w[9]) *
          (Math.exp(w[10] * (1 - retrievability)) - 1) *
          hardPenalty *
          easyBonus;
        nextS = clamp(prevS * (1 + growth), prevS, 365);
      }
      isLapse = false;
      lapses = currentLapses;
      nextLevel = currentLevel + 1;
    }
  }

  // Intervalo ótimo em dias para atingir a retenção desejada R_target
  const rawInterval =
    (nextS / FSRS_FACTOR) * (Math.pow(desiredRetention, 1 / FSRS_DECAY) - 1);
  let intervalDays = clamp(Math.round(rawInterval), 1, 180);

  if (isLapse) {
    intervalDays = Math.min(
      intervalDays,
      prevalenceLevel === 'baixa' || prevalenceLevel === 'irrelevante' ? 2 : 1
    );
  }

  // Teto adaptativo pré-prova (Cepeda et al., 2008)
  let cappedByExam = false;
  const examDateObj = parseLocalDate(input.examDate);

  if (examDateObj) {
    const daysUntilExam = diffDaysLocal(examDateObj, baseDate);

    if (daysUntilExam > 0) {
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
    stability: roundTo(nextS, 2),
    fsrsDifficulty: roundTo(nextD, 2),
    retrievability: roundTo(clamp(retrievability, 0, 1), 3),
    desiredRetention,
    lapses,
    grade,
    isLapse,
  };
}

/**
 * Gera a prévia de intervalos FSRS-5 para os três botões de autoavaliação.
 */
export function previewNextIntervals(input: {
  currentLevel?: number;
  currentIntervalDays?: number;
  examDate?: string | null;
  targetAccuracy?: 80 | 90;
  prevalenceLevel?: SrsPrevalenceLevel | null;
  srsStability?: number | null;
  srsDifficulty?: number | null;
  srsLapses?: number;
  lastReviewDate?: string | null;
  today?: Date;
}): IntervalPreviewMap {
  const keys: SelfEvaluation[] = ['revisar', 'razoavel', 'confiante'];
  const result = {} as IntervalPreviewMap;

  for (const evaluation of keys) {
    const calc = calculateNextReview({
      currentLevel: input.currentLevel,
      currentIntervalDays: input.currentIntervalDays,
      evaluation,
      examDate: input.examDate,
      targetAccuracy: input.targetAccuracy,
      prevalenceLevel: input.prevalenceLevel,
      srsStability: input.srsStability,
      srsDifficulty: input.srsDifficulty,
      srsLapses: input.srsLapses,
      lastReviewDate: input.lastReviewDate,
      today: input.today,
    });
    result[evaluation] = {
      intervalDays: calc.intervalDays,
      label: formatIntervalLabel(calc.intervalDays),
      cappedByExam: calc.cappedByExam,
      isLapse: calc.isLapse,
    };
  }

  return result;
}

const DOSAGE_BASE_BY_PREVALENCE: Record<SrsPrevalenceLevel, number> = {
  alta: 25,
  media: 20,
  baixa: 12,
  irrelevante: 8,
};

const DOSAGE_CAP_BY_PREVALENCE: Record<SrsPrevalenceLevel, number> = {
  alta: 40,
  media: 35,
  baixa: 20,
  irrelevante: 15,
};

const PREVALENCE_TEXT: Record<SrsPrevalenceLevel, string> = {
  alta: 'alta prevalência',
  media: 'média prevalência',
  baixa: 'baixa prevalência',
  irrelevante: 'baixa incidência',
};

/**
 * Calcula a quantidade recomendada de questões por sessão combinando:
 * - Estimação Bayesiana Beta-Binomial (Beta(1.8, 1.2)) para evitar falsa maestria em amostra pequena
 * - Prevalência qualitativa da banca-alvo (sem percentuais de prevalência na saída)
 * - Lacuna até a meta pessoal (80% ou 90%), estabilidade FSRS e atraso/lapsos recentes
 */
export function computeAdaptiveQuestionDosage(
  input: AdaptiveDosageInput
): AdaptiveDosageResult {
  const prevalence: SrsPrevalenceLevel = input.prevalenceLevel ?? 'media';
  const target: 80 | 90 = input.targetAccuracy === 80 ? 80 : 90;
  const n =
    typeof input.totalQuestions === 'number' && Number.isFinite(input.totalQuestions) && input.totalQuestions > 0
      ? Math.round(input.totalQuestions)
      : 0;
  const c =
    n > 0 && typeof input.correctQuestions === 'number' && Number.isFinite(input.correctQuestions)
      ? clamp(Math.round(input.correctQuestions), 0, n)
      : 0;
  const recentAcc =
    typeof input.recentAccuracy === 'number' && Number.isFinite(input.recentAccuracy)
      ? clamp(input.recentAccuracy, 0, 100)
      : null;
  const stability =
    typeof input.srsStability === 'number' && Number.isFinite(input.srsStability) && input.srsStability > 0
      ? input.srsStability
      : 0;
  const lapses =
    typeof input.srsLapses === 'number' && Number.isFinite(input.srsLapses) && input.srsLapses > 0
      ? Math.floor(input.srsLapses)
      : 0;
  const isOverdue = Boolean(input.isOverdue);
  const maxBoost =
    typeof input.maxBoost === 'number' && Number.isFinite(input.maxBoost) ? input.maxBoost : 0;

  const base = DOSAGE_BASE_BY_PREVALENCE[prevalence];
  const cap = DOSAGE_CAP_BY_PREVALENCE[prevalence];
  const prevLabel = PREVALENCE_TEXT[prevalence];

  // Prior Beta(1.8, 1.2) -> n0 = 3, média a priori = 60%
  const priorAlpha = 1.8;
  const priorBeta = 1.2;
  const posteriorMean = n > 0 ? ((priorAlpha + c) / (priorAlpha + priorBeta + n)) * 100 : null;
  const effectiveAcc =
    posteriorMean !== null
      ? recentAcc !== null && recentAcc < 60 && posteriorMean > recentAcc
        ? (posteriorMean + recentAcc) / 2
        : posteriorMean
      : null;

  let mode: AdaptiveDosageMode;
  let multiplier: number;
  let extra = 0;
  let label: string;
  let reason: string;

  if (n === 0) {
    if (recentAcc !== null && recentAcc < 60) {
      mode = 'reforco_intensivo';
      multiplier = 1.25;
      label = 'Reforço intensivo';
      reason = `Avaliação anterior indicou dificuldade em tema de ${prevLabel}.`;
    } else {
      mode = 'diagnostico';
      multiplier = 1.0;
      if (prevalence === 'alta' && maxBoost >= 50) {
        extra = 5;
      }
      label = 'Diagnóstico inicial';
      reason = `Bateria inicial calibrada para tema de ${prevLabel} rumo aos ${target}%.`;
    }
  } else if (
    (effectiveAcc !== null && effectiveAcc < target - 22) ||
    (recentAcc !== null && recentAcc < 60) ||
    lapses >= 2
  ) {
    mode = 'reforco_intensivo';
    multiplier = prevalence === 'alta' || prevalence === 'media' ? 1.5 : 1.25;
    if (prevalence === 'alta' && effectiveAcc !== null && effectiveAcc < 55) {
      extra = 5;
    }
    label = 'Reforço intensivo';
    reason =
      lapses >= 2
        ? `Tema de ${prevLabel} com quedas recentes — volume maior para consolidar a base.`
        : `Acerto abaixo da meta de ${target}% em tema de ${prevLabel} — reforço para recuperar a média.`;
  } else if (effectiveAcc !== null && effectiveAcc < target - 8) {
    mode = 'consolidacao';
    multiplier = prevalence === 'alta' || prevalence === 'media' ? 1.2 : 1.0;
    label = `Subindo para ${target}%`;
    reason = `Desempenho em evolução em ${prevLabel} — bateria reforçada rumo aos ${target}%.`;
  } else if ((effectiveAcc !== null && effectiveAcc < target) || n < 15) {
    const validating = n < 15 && effectiveAcc !== null && effectiveAcc >= target - 5;
    mode = 'ajuste_fino';
    multiplier = validating ? 0.85 : 1.0;
    label = validating ? 'Validando domínio' : 'Ajuste fino';
    reason = validating
      ? `Bom início, mas ainda com poucas questões respondidas — confirme o domínio rumo aos ${target}%.`
      : `Próximo da meta de ${target}% em tema de ${prevLabel} — ajuste fino para fechar a lacuna.`;
  } else if (n >= 30 && stability >= 30 && !isOverdue) {
    mode = 'manutencao_relampago';
    multiplier = 0.38;
    label = 'Revisão relâmpago';
    reason = `Tema consolidado acima de ${target}% com memória estável — apenas manutenção rápida.`;
  } else {
    mode = 'manutencao_leve';
    multiplier = isOverdue ? 0.65 : 0.55;
    label = 'Manutenção leve';
    reason = isOverdue
      ? `Bom domínio acima de ${target}%, mas revisão atrasada — checagem moderada para manter a retenção.`
      : `Tema acima da meta de ${target}% — menos questões para priorizar áreas com maior lacuna.`;
  }

  const raw = base * multiplier + extra;
  const suggestedQuestions = clamp(Math.round(raw / 5) * 5, 5, cap);

  return {
    suggestedQuestions,
    questionMultiplier: roundTo(suggestedQuestions / Math.max(1, base), 2),
    mode,
    label,
    reason,
    posteriorAccuracy: posteriorMean !== null ? Math.round(posteriorMean) : null,
  };
}
