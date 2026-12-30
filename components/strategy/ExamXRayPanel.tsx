import React from 'react';
import {
  EXAM_PROFILES,
  type CommonSisterExam,
  type CoreCommonTopic,
  type DivergenceAlert,
  type ExamId,
  type PrevalenceLevel,
} from '../../lib/examIntelligence';
import { PrevalenceBadge } from './PrevalenceBadge';

interface ExamXRayPanelProps {
  readinessByExam: Record<ExamId, number>;
  coreCommonTopics: CoreCommonTopic[];
  divergenceAlerts: DivergenceAlert[];
  commonSisterExams: CommonSisterExam[];
  onRegisterExam?: (preset: {
    kind: 'prova_antiga';
    institution: string;
    examId?: ExamId;
    title: string;
  }) => void;
}

const EXAMS: ExamId[] = ['SCMBH', 'FELUMA', 'PSU-MG'];

const incidenceToPrevalenceLevel = (value: number | undefined): PrevalenceLevel => {
  if (value === undefined || value < 0.8) return 'irrelevante';
  if (value >= 3.0) return 'alta';
  if (value >= 1.6) return 'media';
  return 'baixa';
};

export const ExamXRayPanel: React.FC<ExamXRayPanelProps> = ({
  readinessByExam,
  coreCommonTopics,
  divergenceAlerts,
  commonSisterExams,
  onRegisterExam,
}) => {
  return (
    <div className="space-y-6">
      {/* 1. Perfil das 3 Bancas */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {EXAMS.map((examId) => {
          const profile = EXAM_PROFILES[examId];
          const pct = readinessByExam[examId] ?? 0;
          return (
            <div
              key={examId}
              className="rounded-2xl p-5 bg-surface-light dark:bg-card-dark border border-border-light dark:border-border-dark shadow-sm dark:shadow-card-dark space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-display text-lg font-extrabold text-ink dark:text-[#F5F5F7]">
                    {profile.shortName}
                  </h3>
                  <p className="text-xs text-ink-secondary dark:text-text-muted-dark leading-snug">
                    {profile.difficulty}
                  </p>
                </div>
                <span className="font-display text-2xl font-extrabold tabular-nums text-primary-dark dark:text-primary-light">
                  {pct}%
                </span>
              </div>
              <div className="relative h-2 w-full rounded-full bg-surface-subtle dark:bg-surface-dark overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    pct >= 90 ? 'bg-[#059669] dark:bg-[#34D399]' : 'bg-primary'
                  }`}
                  style={{ width: `${pct}%` }}
                />
                <span
                  aria-hidden="true"
                  className="absolute top-0 bottom-0 left-[90%] w-0.5 bg-ink/40 dark:bg-white/60"
                />
              </div>
              <div className="flex items-center justify-between gap-2 pt-1">
                <p className="text-[11px] text-ink-secondary dark:text-text-muted-dark flex flex-wrap items-center gap-1.5">
                  <span>
                    Top 1: <strong className="text-ink dark:text-[#F5F5F7]">{profile.top10Absolute[0]?.label}</strong>
                  </span>
                  <PrevalenceBadge level="alta" short />
                </p>
                {onRegisterExam && (
                  <button
                    type="button"
                    onClick={() =>
                      onRegisterExam({
                        kind: 'prova_antiga',
                        institution: examId,
                        examId,
                        title: `Prova ${examId} ${new Date().getFullYear()}`,
                      })
                    }
                    className="shrink-0 px-2.5 py-1 rounded-lg bg-[#FFF1F2] dark:bg-[#300809] border border-primary/25 text-[11px] font-bold text-primary-dark dark:text-primary-light hover:brightness-95 transition-all"
                  >
                    Registrar Prova
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </section>

      {/* 2. Núcleo Comum das 3 Bancas */}
      <section className="rounded-2xl p-5 sm:p-6 bg-surface-light dark:bg-card-dark border border-border-light dark:border-border-dark shadow-sm dark:shadow-card-dark space-y-4">
        <div>
          <h3 className="font-display text-base font-bold text-ink dark:text-[#F5F5F7]">
            Núcleo Comum (SCMBH • FELUMA • PSU-MG)
          </h3>
          <p className="text-xs text-ink-secondary dark:text-text-muted-dark">
            Temas presentes em todas as bancas — maior retorno por hora estudada
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-border-light dark:border-border-dark text-[11px] uppercase tracking-wider text-ink-secondary dark:text-text-muted-dark">
                <th className="py-2 pr-3 font-bold">Tema</th>
                <th className="py-2 px-2 font-bold text-center">SCMBH</th>
                <th className="py-2 px-2 font-bold text-center">FELUMA</th>
                <th className="py-2 px-2 font-bold text-center">PSU-MG</th>
                <th className="py-2 pl-2 font-bold text-center">Geral</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-light/60 dark:divide-border-dark">
              {coreCommonTopics.map((topic) => (
                <tr key={topic.topicKey}>
                  <td className="py-2.5 pr-3">
                    <p className="font-bold text-ink dark:text-[#F5F5F7]">{topic.label}</p>
                    <p className="text-[11px] text-ink-secondary dark:text-text-muted-dark">{topic.area}</p>
                  </td>
                  <td className="py-2.5 px-2 text-center">
                    <PrevalenceBadge level={incidenceToPrevalenceLevel(topic.incidences.SCMBH)} short />
                  </td>
                  <td className="py-2.5 px-2 text-center">
                    <PrevalenceBadge level={incidenceToPrevalenceLevel(topic.incidences.FELUMA)} short />
                  </td>
                  <td className="py-2.5 px-2 text-center">
                    <PrevalenceBadge level={incidenceToPrevalenceLevel(topic.incidences['PSU-MG'])} short />
                  </td>
                  <td className="py-2.5 pl-2 text-center">
                    <PrevalenceBadge level={incidenceToPrevalenceLevel(topic.averageIncidence)} short />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 3. Alertas de Divergência entre Bancas */}
      <section className="rounded-2xl p-5 sm:p-6 bg-[#FFFBEB] dark:bg-[#2D2008]/70 border border-[#D97706]/35 space-y-4">
        <div className="flex items-start gap-2.5">
          <span className="material-symbols-outlined text-[#B45309] dark:text-[#FBBF24] shrink-0" aria-hidden="true">
            warning
          </span>
          <div>
            <h3 className="font-display text-base font-bold text-[#92400E] dark:text-[#FBBF24]">
              Alertas de Divergência entre Bancas
            </h3>
            <p className="text-xs text-[#92400E]/85 dark:text-[#FBBF24]/85">
              Não descarte estes temas ao prestar mais de uma banca — eles são Irrelevantes em uma prova, mas de Alta Prevalência em outra.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {divergenceAlerts.map((alert) => (
            <div
              key={alert.topicKey}
              className="rounded-xl p-4 bg-white dark:bg-card-dark border border-[#D97706]/25 space-y-2"
            >
              <h4 className="font-display text-sm font-bold text-ink dark:text-[#F5F5F7]">
                {alert.label}
              </h4>
              <p className="text-xs text-ink-secondary dark:text-text-secondary leading-relaxed">
                {alert.summary}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* 4. Destaques por Banca (sem %) */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {EXAMS.map((examId) => {
          const profile = EXAM_PROFILES[examId];
          return (
            <div
              key={examId}
              className="rounded-2xl p-5 bg-surface-light dark:bg-card-dark border border-border-light dark:border-border-dark shadow-sm dark:shadow-card-dark space-y-3"
            >
              <h3 className="font-display text-sm font-bold text-ink dark:text-[#F5F5F7]">
                Destaques da Banca — {profile.shortName}
              </h3>
              <ul className="space-y-2 text-xs">
                {profile.top10RelativeBoost.map((item) => (
                  <li key={item.topicKey} className="flex items-start justify-between gap-2">
                    <span className="text-ink-secondary dark:text-text-secondary leading-snug">
                      {item.label}
                    </span>
                    <PrevalenceBadge level="alta" short className="shrink-0" />
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </section>

      {/* 5. Temas Irrelevantes (economize energia) */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {EXAMS.map((examId) => {
          const profile = EXAM_PROFILES[examId];
          return (
            <div
              key={examId}
              className="rounded-2xl p-5 bg-surface-subtle/60 dark:bg-surface-dark border border-dashed border-border-light dark:border-border-dark space-y-3 opacity-90"
            >
              <h3 className="font-display text-sm font-bold text-ink-secondary dark:text-text-secondary">
                Temas Irrelevantes — {profile.shortName}
              </h3>
              <ul className="space-y-1.5 text-xs">
                {profile.bottom5Absolute.map((item) => (
                  <li key={item.topicKey} className="flex items-start justify-between gap-2">
                    <span className="text-ink-secondary dark:text-text-muted-dark leading-snug">
                      {item.label}
                    </span>
                    <PrevalenceBadge level="irrelevante" short className="shrink-0" />
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </section>

      {/* 6. Provas Irmãs Comuns para Simulados */}
      <section className="rounded-2xl p-5 sm:p-6 bg-surface-light dark:bg-card-dark border border-border-light dark:border-border-dark shadow-sm dark:shadow-card-dark space-y-4">
        <div>
          <h3 className="font-display text-base font-bold text-ink dark:text-[#F5F5F7]">
            Provas Irmãs Comuns para Simulados
          </h3>
          <p className="text-xs text-ink-secondary dark:text-text-muted-dark">
            Instituições com estilo parecido para treinar como se fosse o dia da prova
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {commonSisterExams.map((sister) => (
            <div
              key={sister.acronym}
              className="rounded-xl p-4 bg-surface-subtle/60 dark:bg-surface-dark border border-border-light dark:border-border-dark space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-display text-sm font-extrabold text-ink dark:text-[#F5F5F7]">
                  {sister.acronym}
                </span>
                <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-primary text-white tabular-nums">
                  {sister.exams.length}/3 bancas
                </span>
              </div>
              <p className="text-xs text-ink-secondary dark:text-text-secondary leading-snug">
                {sister.name}
              </p>
              <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                <span
                  className={`px-2 py-0.5 rounded-full font-bold border ${
                    sister.similarityLabel === 'Muito Alta'
                      ? 'bg-[#FFF1F2] dark:bg-[#300809] border-primary/30 text-primary-dark dark:text-primary-light'
                      : 'bg-[#FFFBEB] dark:bg-[#2D2008] border-[#D97706]/30 text-[#B45309] dark:text-[#FBBF24]'
                  }`}
                >
                  Similaridade {sister.similarityLabel}
                </span>
                {sister.exams.map((examId) => (
                  <span
                    key={examId}
                    className="px-2 py-0.5 rounded-md bg-surface-light dark:bg-card-dark border border-border-light dark:border-border-dark text-ink dark:text-[#F5F5F7] font-semibold"
                  >
                    {examId}
                  </span>
                ))}
              </div>
              {sister.note && (
                <p className="text-[11px] text-ink-secondary dark:text-text-muted-dark italic">
                  {sister.note}
                </p>
              )}
              {onRegisterExam && (
                <button
                  type="button"
                  onClick={() =>
                    onRegisterExam({
                      kind: 'prova_antiga',
                      institution: sister.acronym,
                      title: `${sister.acronym} ${new Date().getFullYear()}`,
                    })
                  }
                  className="w-full mt-1 py-1.5 px-3 rounded-lg bg-surface-light dark:bg-card-dark hover:bg-primary hover:text-white border border-border-light dark:border-border-dark hover:border-primary text-[11px] font-bold text-ink dark:text-[#F5F5F7] transition-colors"
                >
                  Registrar Prova
                </button>
              )}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
