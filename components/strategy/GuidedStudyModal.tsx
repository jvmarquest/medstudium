import React, { useEffect, useMemo, useState } from 'react';
import { ModalBase } from '../ModalBase';
import { useToast } from '../Toast';
import { useUser } from '../../contexts/UserContext';
import {
  calculateNextReview,
  previewNextIntervals,
  type SelfEvaluation,
} from '../../lib/srs';
import {
  completeGuidedLessonStudy,
  type CompleteGuidedStudyResult,
} from '../../lib/guidedStudy';
import type { EvaluatedLesson, PrevalenceLevel, TargetAccuracy } from '../../lib/examIntelligence';
import { PrevalenceBadge } from './PrevalenceBadge';

interface GuidedStudyModalProps {
  isOpen: boolean;
  onClose: () => void;
  lesson: EvaluatedLesson | null;
  targetAccuracy?: TargetAccuracy;
  examDate?: string | null;
  onCompleted: (result: CompleteGuidedStudyResult) => void;
  onLimitReached?: () => void;
}

const EXAM_CHIP_STYLES: Record<PrevalenceLevel, string> = {
  alta: 'bg-[#FFF1F2] dark:bg-[#300809] text-primary-dark dark:text-primary-light border-primary/30',
  media: 'bg-[#FFFBEB] dark:bg-[#2D2008] text-[#B45309] dark:text-[#FBBF24] border-[#D97706]/30',
  baixa: 'bg-surface-light/90 dark:bg-card-dark text-ink-secondary dark:text-text-secondary border-border-light/70 dark:border-border-dark',
  irrelevante: 'bg-transparent text-ink-secondary/80 dark:text-text-muted-dark border-dashed border-border-light dark:border-border-dark',
};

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
  return isNaN(parsed.getTime()) ? null : parsed;
};

const formatShortDateBR = (iso: string): string => {
  const parts = iso.split('-');
  if (parts.length !== 3) return iso;
  return `${parts[2]}/${parts[1]}`;
};

const formatNextReviewLabel = (nextISO: string, todayISO: string, tomorrowISO: string): string => {
  if (nextISO === todayISO) return 'Hoje';
  if (nextISO === tomorrowISO) return 'Amanhã';
  return formatShortDateBR(nextISO);
};

export const GuidedStudyModal: React.FC<GuidedStudyModalProps> = ({
  isOpen,
  onClose,
  lesson,
  targetAccuracy: rawTargetAccuracy,
  examDate,
  onCompleted,
  onLimitReached,
}) => {
  const targetAccuracy: TargetAccuracy = rawTargetAccuracy === 80 ? 80 : 90;
  const { session } = useUser();
  const { showToast } = useToast();

  const [studyMode, setStudyMode] = useState<'questions' | 'free'>('questions');
  const [studyDate, setStudyDate] = useState<string>(() => getLocalDateISO(0));
  const [totalQuestions, setTotalQuestions] = useState('');
  const [correctQuestions, setCorrectQuestions] = useState('');
  const [selfEvaluation, setSelfEvaluation] = useState<SelfEvaluation | ''>('');
  const [saving, setSaving] = useState(false);

  const todayISO = useMemo(() => getLocalDateISO(0), [isOpen]);
  const yesterdayISO = useMemo(() => getLocalDateISO(-1), [isOpen]);
  const tomorrowISO = useMemo(() => getLocalDateISO(1), [isOpen]);

  useEffect(() => {
    if (isOpen && lesson) {
      setStudyMode('questions');
      setStudyDate(getLocalDateISO(0));
      setTotalQuestions('');
      setCorrectQuestions('');
      setSelfEvaluation('');
      setSaving(false);
    }
  }, [isOpen, lesson?.id]);

  const parsedStudyDate = useMemo(() => parseLocalISO(studyDate), [studyDate]);

  const dateError = useMemo(() => {
    if (!studyDate || !parsedStudyDate) {
      return 'Selecione uma data válida para o estudo.';
    }
    if (studyDate > todayISO) {
      return 'A data do estudo não pode ser futura.';
    }
    return null;
  }, [studyDate, parsedStudyDate, todayISO]);

  const parsedTotal = parseInt(totalQuestions, 10);
  const parsedCorrect = parseInt(correctQuestions, 10);

  const questionsError =
    studyMode === 'questions' && (totalQuestions !== '' || correctQuestions !== '')
      ? isNaN(parsedTotal) || parsedTotal <= 0
        ? 'Informe ao menos 1 questão realizada.'
        : isNaN(parsedCorrect) || parsedCorrect < 0
          ? 'Os acertos não podem ser negativos.'
          : parsedCorrect > parsedTotal
            ? 'Os acertos não podem ser maiores que o total.'
            : null
      : null;

  const livePreview = useMemo(() => {
    if (studyMode !== 'questions') return null;
    if (
      dateError ||
      !parsedStudyDate ||
      questionsError ||
      totalQuestions === '' ||
      correctQuestions === '' ||
      isNaN(parsedTotal) ||
      isNaN(parsedCorrect) ||
      parsedTotal <= 0
    ) {
      return null;
    }
    const accuracy = Math.round((parsedCorrect / parsedTotal) * 100);
    const gap = Math.max(0, targetAccuracy - accuracy);
    const srs = calculateNextReview({
      currentLevel: 0,
      accuracy,
      examDate: examDate || null,
      targetAccuracy,
      prevalenceLevel: lesson?.prevalenceLevel ?? 'media',
      totalQuestions: parsedTotal,
      today: parsedStudyDate,
    });
    return {
      accuracy,
      gap,
      reached: accuracy >= targetAccuracy,
      srs,
      nextLabel: formatNextReviewLabel(srs.nextReviewDate, todayISO, tomorrowISO),
    };
  }, [
    studyMode,
    dateError,
    parsedStudyDate,
    questionsError,
    totalQuestions,
    correctQuestions,
    parsedTotal,
    parsedCorrect,
    targetAccuracy,
    examDate,
    lesson?.prevalenceLevel,
    todayISO,
    tomorrowISO,
  ]);

  const freePreviews = useMemo(
    () =>
      previewNextIntervals({
        currentLevel: 0,
        examDate: examDate || null,
        targetAccuracy,
        prevalenceLevel: lesson?.prevalenceLevel ?? 'media',
        today: !dateError && parsedStudyDate ? parsedStudyDate : new Date(),
      }),
    [examDate, targetAccuracy, lesson?.prevalenceLevel, dateError, parsedStudyDate]
  );

  const handleSubmit = async () => {
    if (!lesson || !session?.user?.id) return;

    if (dateError) {
      showToast(dateError, 'warning');
      return;
    }

    if (studyMode === 'free' && !selfEvaluation) {
      showToast('Selecione como você se sentiu nesta sessão.', 'warning');
      return;
    }

    if (studyMode === 'questions') {
      if (
        isNaN(parsedTotal) ||
        isNaN(parsedCorrect) ||
        parsedTotal <= 0 ||
        parsedCorrect < 0 ||
        parsedCorrect > parsedTotal
      ) {
        showToast('Informe valores válidos de questões e acertos.', 'warning');
        return;
      }
    }

    setSaving(true);
    try {
      const result = await completeGuidedLessonStudy({
        lesson,
        userId: session.user.id,
        studyMode,
        studyDate,
        totalQuestions: studyMode === 'questions' ? parsedTotal : undefined,
        correctQuestions: studyMode === 'questions' ? parsedCorrect : undefined,
        selfEvaluation: studyMode === 'free' ? (selfEvaluation as SelfEvaluation) : undefined,
        examDate: examDate || null,
        targetAccuracy,
      });

      if (result.limitReached) {
        onClose();
        onLimitReached?.();
        return;
      }

      if (!result.success) {
        showToast(result.error || 'Não foi possível registrar o estudo.', 'error');
        return;
      }

      const days = result.srsResult?.intervalDays;
      const nextDateBR = result.srsResult?.nextReviewDate
        ? formatShortDateBR(result.srsResult.nextReviewDate)
        : null;
      const reachedMsg =
        studyMode === 'questions' && result.reachedTarget
          ? ` Meta ${targetAccuracy}% atingida!`
          : '';
      const reviewScheduleText = nextDateBR
        ? `${nextDateBR} (+${days ?? 1}d)`
        : `em ${days ?? 1}d`;

      if (result.warning) {
        showToast(
          `Estudo salvo (próxima revisão ${reviewScheduleText}), mas houve um aviso: ${result.warning}`,
          'warning',
          6500
        );
      } else {
        showToast(
          `Estudo registrado! Próxima revisão em ${reviewScheduleText}.${reachedMsg}`,
          'success'
        );
      }
      onCompleted(result);
      onClose();
    } catch {
      showToast('Erro ao registrar estudo. Tente novamente.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalBase
      isOpen={isOpen && Boolean(lesson)}
      onClose={() => {
        if (!saving) onClose();
      }}
      title="Registrar Estudo Guiado"
      maxWidthClass="max-w-md"
    >
      {lesson && (
        <div className="p-5 sm:p-6 space-y-5">
          {/* Contexto da aula MedCof + Bancas MG */}
          <div className="rounded-xl p-3.5 bg-[#FFF1F2]/70 dark:bg-[#300809]/60 border border-primary/25 space-y-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <PrevalenceBadge
                level={lesson.prevalenceLevel}
                label={lesson.prevalenceLabel}
              />
              <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-surface-light dark:bg-card-dark border border-border-light dark:border-border-dark text-ink-secondary dark:text-text-secondary tabular-nums">
                Bloco {lesson.block}
              </span>
              <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-surface-light dark:bg-card-dark border border-border-light dark:border-border-dark text-ink-secondary dark:text-text-secondary">
                {lesson.area}
              </span>
            </div>
            <h4 className="font-display text-sm sm:text-base font-extrabold text-ink dark:text-[#F5F5F7] leading-snug">
              {lesson.title}
            </h4>
            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              {lesson.examPrevalenceTags.map((tag) => (
                <span
                  key={tag.examId}
                  className={`px-2 py-0.5 rounded-full border font-semibold ${EXAM_CHIP_STYLES[tag.level]}`}
                >
                  {tag.examId}: {tag.shortLabel}
                </span>
              ))}
            </div>
            <div className="space-y-0.5">
              <p className="text-[11px] font-bold text-primary-dark dark:text-primary-light tabular-nums">
                Meta sugerida: {lesson.suggestedQuestions} questões • {lesson.dosageLabel} • Objetivo {targetAccuracy}%
              </p>
              <p className="text-[11px] text-ink-secondary dark:text-text-secondary leading-snug">
                {lesson.dosageReason}
              </p>
            </div>
          </div>

          {/* Toggle Por Questões | Estudo Livre */}
          <div
            role="group"
            aria-label="Modo de registro"
            className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-surface-subtle dark:bg-surface-dark border border-border-light dark:border-border-dark"
          >
            <button
              type="button"
              aria-pressed={studyMode === 'questions'}
              onClick={() => setStudyMode('questions')}
              className={`py-2 rounded-lg text-xs font-bold transition-all ${
                studyMode === 'questions'
                  ? 'bg-surface-light dark:bg-surface-highlight shadow-sm text-primary-dark dark:text-primary-light'
                  : 'text-ink-secondary dark:text-text-secondary'
              }`}
            >
              Por Questões
            </button>
            <button
              type="button"
              aria-pressed={studyMode === 'free'}
              onClick={() => setStudyMode('free')}
              className={`py-2 rounded-lg text-xs font-bold transition-all ${
                studyMode === 'free'
                  ? 'bg-surface-light dark:bg-surface-highlight shadow-sm text-primary-dark dark:text-primary-light'
                  : 'text-ink-secondary dark:text-text-secondary'
              }`}
            >
              Estudo Livre
            </button>
          </div>

          {/* Data do Estudo (com atalhos Hoje / Ontem) */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="guided-study-date"
                className="text-xs font-bold text-ink-secondary dark:text-text-secondary"
              >
                Data do estudo
              </label>
              <div role="group" aria-label="Atalhos de data" className="flex items-center gap-1.5">
                <button
                  type="button"
                  aria-pressed={studyDate === todayISO}
                  onClick={() => setStudyDate(todayISO)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-bold border transition-colors ${
                    studyDate === todayISO
                      ? 'bg-primary text-white border-primary shadow-sm'
                      : 'bg-surface-subtle dark:bg-surface-dark text-ink-secondary dark:text-text-secondary border-border-light dark:border-border-dark hover:border-primary/40'
                  }`}
                >
                  Hoje
                </button>
                <button
                  type="button"
                  aria-pressed={studyDate === yesterdayISO}
                  onClick={() => setStudyDate(yesterdayISO)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-bold border transition-colors ${
                    studyDate === yesterdayISO
                      ? 'bg-primary text-white border-primary shadow-sm'
                      : 'bg-surface-subtle dark:bg-surface-dark text-ink-secondary dark:text-text-secondary border-border-light dark:border-border-dark hover:border-primary/40'
                  }`}
                >
                  Ontem
                </button>
              </div>
            </div>
            <input
              id="guided-study-date"
              type="date"
              max={todayISO}
              value={studyDate}
              onChange={(e) => setStudyDate(e.target.value)}
              className="w-full h-11 px-3.5 rounded-xl bg-surface-subtle dark:bg-surface-dark border border-border-light dark:border-border-dark focus:border-primary outline-none text-sm font-semibold tabular-nums text-ink dark:text-[#F5F5F7]"
            />
            {dateError && (
              <p role="alert" className="text-xs font-semibold text-primary-dark dark:text-primary-light">
                {dateError}
              </p>
            )}
          </div>

          {studyMode === 'questions' ? (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="guided-total" className="block text-xs font-bold text-ink-secondary dark:text-text-secondary mb-1">
                    Total de questões
                  </label>
                  <input
                    id="guided-total"
                    type="number"
                    min={1}
                    inputMode="numeric"
                    value={totalQuestions}
                    onChange={(e) => setTotalQuestions(e.target.value)}
                    placeholder={`Ex: ${lesson.suggestedQuestions}`}
                    className="w-full h-12 px-3 text-center text-lg font-extrabold tabular-nums rounded-xl bg-surface-subtle dark:bg-surface-dark border border-border-light dark:border-border-dark focus:border-primary outline-none text-ink dark:text-[#F5F5F7]"
                  />
                </div>
                <div>
                  <label htmlFor="guided-correct" className="block text-xs font-bold text-[#047857] dark:text-[#34D399] mb-1">
                    Acertos
                  </label>
                  <input
                    id="guided-correct"
                    type="number"
                    min={0}
                    max={isNaN(parsedTotal) ? undefined : parsedTotal}
                    inputMode="numeric"
                    value={correctQuestions}
                    onChange={(e) => setCorrectQuestions(e.target.value)}
                    placeholder="Ex: 18"
                    className="w-full h-12 px-3 text-center text-lg font-extrabold tabular-nums rounded-xl bg-surface-subtle dark:bg-surface-dark border border-border-light dark:border-border-dark focus:border-[#059669] outline-none text-[#047857] dark:text-[#34D399]"
                  />
                </div>
              </div>

              {questionsError && (
                <p role="alert" className="text-xs font-semibold text-primary-dark dark:text-primary-light">
                  {questionsError}
                </p>
              )}

              {livePreview && (
                <div className="rounded-xl p-3 bg-surface-subtle dark:bg-surface-dark border border-border-light dark:border-border-dark flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums">
                  <div>
                    <span className="text-ink-secondary dark:text-text-muted-dark">Acurácia: </span>
                    <strong className={livePreview.reached ? 'text-[#047857] dark:text-[#34D399]' : 'text-primary-dark dark:text-primary-light'}>
                      {livePreview.accuracy}%
                    </strong>
                    <span className="block text-[11px] font-semibold mt-0.5">
                      {livePreview.reached ? (
                        <span className="text-[#047857] dark:text-[#34D399]">✓ Meta {targetAccuracy}% atingida!</span>
                      ) : (
                        <span className="text-[#B45309] dark:text-[#FBBF24]">
                          Faltam +{livePreview.gap} pts p/ {targetAccuracy}%
                        </span>
                      )}
                    </span>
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
          ) : (
            <div className="space-y-2">
              <p className="text-xs font-semibold text-ink-secondary dark:text-text-secondary">
                Como você se sentiu estudando esta aula?
              </p>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: 'revisar' as const, label: 'Preciso Revisar', active: 'bg-[#FFF1F2] dark:bg-[#300809] border-primary text-primary-dark dark:text-primary-light' },
                  { id: 'razoavel' as const, label: 'Razoável', active: 'bg-[#FFFBEB] dark:bg-[#2D2008] border-[#D97706] text-[#B45309] dark:text-[#FBBF24]' },
                  { id: 'confiante' as const, label: 'Confiante', active: 'bg-[#ECFDF5] dark:bg-[#0B2922] border-[#059669] text-[#047857] dark:text-[#34D399]' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={selfEvaluation === opt.id}
                    onClick={() => setSelfEvaluation(opt.id)}
                    className={`p-2 rounded-xl text-xs font-bold border-2 flex flex-col items-center justify-center gap-1 min-h-[70px] transition-colors ${
                      selfEvaluation === opt.id
                        ? opt.active
                        : 'bg-surface-subtle dark:bg-surface-dark border-transparent text-ink-secondary dark:text-text-secondary'
                    }`}
                  >
                    <span>{opt.label}</span>
                    <span className="text-[11px] font-semibold opacity-80 tabular-nums">
                      {freePreviews[opt.id].label}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Ação principal */}
          <div className="flex gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="px-4 py-3 rounded-xl font-bold text-xs text-ink-secondary dark:text-text-secondary bg-surface-subtle dark:bg-surface-highlight hover:bg-border-light/60 dark:hover:bg-[#454854] transition-colors"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={handleSubmit}
              disabled={saving || Boolean(questionsError) || Boolean(dateError)}
              className="flex-1 py-3 px-4 rounded-xl bg-primary hover:bg-primary-dark text-white font-display font-bold text-sm shadow-glow-primary transition-all disabled:opacity-50 flex items-center justify-center gap-1.5"
            >
              {saving ? (
                <span className="material-symbols-outlined animate-spin text-lg" aria-hidden="true">
                  progress_activity
                </span>
              ) : (
                <span className="material-symbols-outlined text-lg" aria-hidden="true">
                  check_circle
                </span>
              )}
              <span>{saving ? 'Registrando...' : 'Concluir e Agendar Revisão'}</span>
            </button>
          </div>
        </div>
      )}
    </ModalBase>
  );
};
