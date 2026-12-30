import React from 'react';
import {
  tierToPrevalence,
  type ExamTier,
  type PrevalenceLabel,
  type PrevalenceLevel,
} from '../../lib/examIntelligence';

export interface PrevalenceBadgeProps {
  level?: PrevalenceLevel | null;
  label?: PrevalenceLabel | string | null;
  tier?: ExamTier | null;
  short?: boolean;
  onDark?: boolean;
  className?: string;
}

const LIGHT_DARK_STYLES: Record<PrevalenceLevel, string> = {
  alta: 'bg-primary text-white border border-primary',
  media:
    'bg-[#FFFBEB] dark:bg-[#2D2008] text-[#B45309] dark:text-[#FBBF24] border border-[#D97706]/30 dark:border-[#D97706]/35',
  baixa:
    'bg-surface-subtle dark:bg-surface-highlight text-ink-secondary dark:text-text-secondary border border-border-light dark:border-border-dark',
  irrelevante:
    'bg-transparent text-ink-secondary/85 dark:text-text-muted-dark border border-dashed border-border-light dark:border-border-dark',
};

const ON_DARK_STYLES: Record<PrevalenceLevel, string> = {
  alta: 'bg-primary text-white border border-primary',
  media: 'bg-[#D97706]/25 text-[#FBBF24] border border-[#FBBF24]/35',
  baixa: 'bg-white/15 text-[#F5F5F7] border border-white/20',
  irrelevante: 'bg-transparent text-[#B4B6C0] border border-dashed border-white/25',
};

const SHORT_LABELS: Record<PrevalenceLevel, string> = {
  alta: 'Alta',
  media: 'Média',
  baixa: 'Baixa',
  irrelevante: 'Irrel.',
};

const FULL_LABELS: Record<PrevalenceLevel, PrevalenceLabel> = {
  alta: 'Alta Prevalência',
  media: 'Média Prevalência',
  baixa: 'Baixa Prevalência',
  irrelevante: 'Irrelevante',
};

export const PrevalenceBadge: React.FC<PrevalenceBadgeProps> = ({
  level,
  label,
  tier,
  short = false,
  onDark = false,
  className = '',
}) => {
  const resolvedLevel: PrevalenceLevel = level
    ? level
    : tier
      ? tierToPrevalence(tier).level
      : 'baixa';

  const resolvedText = short
    ? SHORT_LABELS[resolvedLevel]
    : label || FULL_LABELS[resolvedLevel];

  const palette = onDark ? ON_DARK_STYLES[resolvedLevel] : LIGHT_DARK_STYLES[resolvedLevel];

  return (
    <span
      title={FULL_LABELS[resolvedLevel]}
      className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-bold leading-tight whitespace-nowrap ${palette} ${className}`}
    >
      {resolvedText}
    </span>
  );
};
