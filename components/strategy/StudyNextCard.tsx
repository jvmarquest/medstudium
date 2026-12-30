import React from 'react';
import type { EvaluatedLesson, PrevalenceLevel, TargetAccuracy } from '../../lib/examIntelligence';
import type { AdaptiveDosageMode } from '../../lib/srs';
import { PrevalenceBadge } from './PrevalenceBadge';

interface StudyNextCardProps {
  lesson: EvaluatedLesson;
  targetAccuracy: TargetAccuracy;
  onToggleComplete: (lessonId: string) => void;
  onQuickStudy: (lesson: EvaluatedLesson) => void;
  onAddToSrs: (lesson: EvaluatedLesson) => void;
  onOpenTheme: (themeId: string) => void;
}

const EXAM_TAG_STYLES: Record<PrevalenceLevel, string> = {
  alta: 'bg-[#FFF1F2] dark:bg-[#300809] border-primary/30 text-primary-dark dark:text-primary-light',
  media: 'bg-[#FFFBEB] dark:bg-[#2D2008] border-[#D97706]/30 text-[#B45309] dark:text-[#FBBF24]',
  baixa: 'bg-surface-subtle dark:bg-surface-highlight border-border-light dark:border-border-dark text-ink-secondary dark:text-text-secondary',
  irrelevante: 'bg-transparent border-dashed border-border-light dark:border-border-dark text-ink-secondary/80 dark:text-text-muted-dark',
};

const DOSAGE_TAG_STYLES: Record<AdaptiveDosageMode, string> = {
  diagnostico: 'bg-surface-subtle dark:bg-surface-dark border-border-light dark:border-border-dark text-ink-secondary dark:text-text-secondary',
  reforco_intensivo: 'bg-[#FFF1F2] dark:bg-[#300809] border-primary/35 text-primary-dark dark:text-primary-light',
  consolidacao: 'bg-[#FFFBEB] dark:bg-[#2D2008] border-[#D97706]/35 text-[#B45309] dark:text-[#FBBF24]',
  ajuste_fino: 'bg-[#FFFBEB] dark:bg-[#2D2008] border-[#D97706]/35 text-[#B45309] dark:text-[#FBBF24]',
  manutencao_leve: 'bg-[#ECFDF5] dark:bg-[#0B2922] border-[#059669]/35 text-[#047857] dark:text-[#34D399]',
  manutencao_relampago: 'bg-[#ECFDF5] dark:bg-[#0B2922] border-[#059669]/35 text-[#047857] dark:text-[#34D399]',
};

export const StudyNextCard: React.FC<StudyNextCardProps> = ({
  lesson,
  targetAccuracy,
  onToggleComplete,
  onQuickStudy,
  onAddToSrs,
  onOpenTheme,
}) => {
  return (
    <article
      className={`rounded-2xl p-4 sm:p-5 bg-surface-light dark:bg-card-dark border transition-colors shadow-sm dark:shadow-card-dark ${
        lesson.isCompleted
          ? 'border-[#059669]/35 opacity-85'
          : lesson.tier === 'S'
            ? 'border-primary/35 hover:border-primary/60'
            : 'border-border-light dark:border-border-dark hover:border-border-dark-strong'
      }`}
    >
      <div className="flex flex-col gap-3">
        {/* Linha de Badges (máx. 3 essenciais) */}
        <div className="flex flex-wrap items-center gap-1.5">
          <PrevalenceBadge
            level={lesson.prevalenceLevel}
            label={lesson.prevalenceLabel}
          />
          <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-surface-subtle dark:bg-surface-dark text-ink-secondary dark:text-text-muted-dark border border-border-light/70 dark:border-border-dark tabular-nums">
            Bloco {lesson.block}
          </span>
          <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-surface-subtle/70 dark:bg-surface-highlight/60 text-ink-secondary dark:text-text-secondary border border-border-light/60 dark:border-border-dark">
            {lesson.area}
          </span>
        </div>

        {/* Título + Subtópico */}
        <div>
          <h3 className="font-display text-base font-bold text-ink dark:text-[#F5F5F7] leading-snug">
            {lesson.title}
          </h3>
          {lesson.primaryTopicLabel && (
            <p className="text-xs text-ink-secondary dark:text-text-muted-dark mt-0.5">
              {lesson.primaryTopicLabel}
            </p>
          )}
        </div>

        {/* Alerta de divergência entre bancas */}
        {lesson.divergenceAlert && lesson.divergenceText && (
          <div className="flex items-start gap-2 p-2.5 rounded-xl bg-[#FFFBEB] dark:bg-[#2D2008] border border-[#D97706]/30 text-xs text-[#B45309] dark:text-[#FBBF24]">
            <span className="material-symbols-outlined text-[16px] shrink-0 mt-0.5" aria-hidden="true">
              warning
            </span>
            <span className="font-semibold leading-snug">{lesson.divergenceText}</span>
          </div>
        )}

        {/* Classificação qualitativa por banca + meta de questões */}
        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          {lesson.examPrevalenceTags.map((tag) => (
            <span
              key={tag.examId}
              className={`px-2 py-0.5 rounded-full font-semibold border ${EXAM_TAG_STYLES[tag.level]}`}
            >
              {tag.examId}: {tag.shortLabel}
            </span>
          ))}
          <span className="px-2 py-0.5 rounded-full font-bold bg-surface-subtle dark:bg-surface-dark border border-border-light dark:border-border-dark text-ink dark:text-[#F5F5F7] tabular-nums">
            Meta: {lesson.suggestedQuestions} questões
          </span>
          {lesson.matchedTheme && (lesson.matchedTheme.total_questoes || 0) > 0 && (
            <span className={`px-2 py-0.5 rounded-full font-semibold border ${DOSAGE_TAG_STYLES[lesson.dosageMode]}`}>
              {lesson.dosageLabel}
            </span>
          )}
        </div>

        {/* Motivo principal + gap para 90% */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs pt-1 border-t border-border-light/80 dark:border-border-dark">
          <span className="text-ink-secondary dark:text-text-secondary">
            {lesson.primaryReason}
          </span>
          <span
            className={`font-bold tabular-nums ${
              lesson.matchedTheme === null
                ? 'text-ink-secondary dark:text-text-muted-dark'
                : lesson.gapTo90 !== null && lesson.gapTo90 <= 0
                  ? 'text-[#047857] dark:text-[#34D399]'
                  : 'text-primary-dark dark:text-primary-light'
            }`}
          >
            {lesson.matchedTheme === null
              ? 'Ainda não no SRS'
              : lesson.currentAccuracy !== null
                ? lesson.gapTo90 !== null && lesson.gapTo90 > 0
                  ? `Atual ${lesson.currentAccuracy}% • faltam +${lesson.gapTo90} pts p/ ${targetAccuracy}%`
                  : `✓ ${lesson.currentAccuracy}% (na meta)`
                : 'No SRS (estudo livre)'}
          </span>
        </div>

        {/* Ações 1-clique */}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button
            type="button"
            aria-pressed={lesson.isCompleted}
            onClick={() => onToggleComplete(lesson.id)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors ${
              lesson.isCompleted
                ? 'bg-[#ECFDF5] dark:bg-[#0B2922] text-[#047857] dark:text-[#34D399] border-[#059669]/30'
                : 'bg-surface-subtle dark:bg-surface-highlight text-ink dark:text-[#F5F5F7] border-border-light dark:border-border-dark hover:border-[#059669]/50'
            }`}
          >
            <span className={`material-symbols-outlined text-[16px] ${lesson.isCompleted ? 'filled' : ''}`} aria-hidden="true">
              {lesson.isCompleted ? 'check_circle' : 'radio_button_unchecked'}
            </span>
            {lesson.isCompleted ? 'Concluída' : 'Marcar concluída'}
          </button>

          {lesson.matchedTheme ? (
            <button
              type="button"
              onClick={() => onOpenTheme(lesson.matchedTheme!.id)}
              className="ml-auto inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-surface-subtle dark:bg-surface-highlight hover:bg-primary hover:text-white text-ink dark:text-[#F5F5F7] border border-border-light dark:border-border-dark-strong transition-colors"
            >
              <span>Abrir tema</span>
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                open_in_new
              </span>
            </button>
          ) : (
            <div className="ml-auto flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => onAddToSrs(lesson)}
                aria-label={`Personalizar e adicionar manualmente: ${lesson.title}`}
                title="Abrir formulário manual pré-preenchido"
                className="p-2 rounded-xl bg-surface-subtle dark:bg-surface-highlight text-ink-secondary dark:text-text-secondary border border-border-light dark:border-border-dark hover:text-primary-dark dark:hover:text-primary-light hover:border-primary/40 transition-colors"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  edit_note
                </span>
              </button>
              <button
                type="button"
                onClick={() => onQuickStudy(lesson)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-primary hover:bg-primary-dark text-white shadow-glow-primary transition-colors"
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  play_circle
                </span>
                Estudar / Registrar
              </button>
            </div>
          )}
        </div>
      </div>
    </article>
  );
};
