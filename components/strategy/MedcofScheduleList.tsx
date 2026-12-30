import React, { useMemo, useState } from 'react';
import type { BlockSummary, EvaluatedLesson, PrevalenceLevel } from '../../lib/examIntelligence';
import { PrevalenceBadge } from './PrevalenceBadge';

interface MedcofScheduleListProps {
  lessons: EvaluatedLesson[];
  blockSummaries: BlockSummary[];
  currentBlock: number;
  onToggleComplete: (lessonId: string) => void;
  onQuickStudy: (lesson: EvaluatedLesson) => void;
  onAddToSrs: (lesson: EvaluatedLesson) => void;
  onOpenTheme: (themeId: string) => void;
}

const AREAS = [
  'Todas',
  'Clínica Médica',
  'Cirurgia Geral',
  'Ginecologia e Obstetrícia',
  'Pediatria',
  'Medicina Preventiva',
];

const RELEVANCES = ['Todas', 'Diamante', 'Alta', 'Média', 'Baixa', 'Geral'];
const PREVALENCE_FILTERS: Array<{ id: 'todas' | PrevalenceLevel; label: string }> = [
  { id: 'todas', label: 'Todas' },
  { id: 'alta', label: 'Alta' },
  { id: 'media', label: 'Média' },
  { id: 'baixa', label: 'Baixa' },
  { id: 'irrelevante', label: 'Irrelevante' },
];

export const MedcofScheduleList: React.FC<MedcofScheduleListProps> = ({
  lessons,
  blockSummaries,
  currentBlock,
  onToggleComplete,
  onQuickStudy,
  onAddToSrs,
  onOpenTheme,
}) => {
  const [search, setSearch] = useState('');
  const [blockFilter, setBlockFilter] = useState<string>('all');
  const [areaFilter, setAreaFilter] = useState('Todas');
  const [relevanceFilter, setRelevanceFilter] = useState('Todas');
  const [prevalenceFilter, setPrevalenceFilter] = useState<'todas' | PrevalenceLevel>('todas');
  const [expandedBlocks, setExpandedBlocks] = useState<number[]>([currentBlock, 1]);

  const toggleBlock = (blockNum: number) => {
    setExpandedBlocks((prev) =>
      prev.includes(blockNum) ? prev.filter((b) => b !== blockNum) : [...prev, blockNum]
    );
  };

  const filteredByBlock = useMemo(() => {
    const q = search.trim().toLowerCase();
    const hasActiveFilter =
      Boolean(q) ||
      blockFilter !== 'all' ||
      areaFilter !== 'Todas' ||
      relevanceFilter !== 'Todas' ||
      prevalenceFilter !== 'todas';

    const groups = new Map<number, EvaluatedLesson[]>();
    for (const lesson of lessons) {
      if (blockFilter !== 'all' && String(lesson.block) !== blockFilter) continue;
      if (areaFilter !== 'Todas' && lesson.area !== areaFilter) continue;
      if (relevanceFilter !== 'Todas' && lesson.relevance !== relevanceFilter) continue;
      if (prevalenceFilter !== 'todas' && lesson.prevalenceLevel !== prevalenceFilter) continue;
      if (q && !lesson.title.toLowerCase().includes(q) && !lesson.area.toLowerCase().includes(q)) {
        continue;
      }
      const list = groups.get(lesson.block) || [];
      list.push(lesson);
      groups.set(lesson.block, list);
    }

    return { groups, hasActiveFilter };
  }, [lessons, search, blockFilter, areaFilter, relevanceFilter, prevalenceFilter]);

  const summaryByBlock = useMemo(() => {
    const map = new Map<number, BlockSummary>();
    for (const s of blockSummaries) map.set(s.block, s);
    return map;
  }, [blockSummaries]);

  const visibleBlockNumbers = (Array.from(filteredByBlock.groups.keys()) as number[]).sort((a, b) => a - b);

  const clearFilters = () => {
    setSearch('');
    setBlockFilter('all');
    setAreaFilter('Todas');
    setRelevanceFilter('Todas');
    setPrevalenceFilter('todas');
  };

  return (
    <div className="space-y-4">
      {/* Filtros do Cronograma */}
      <div className="rounded-2xl bg-surface-light dark:bg-card-dark border border-border-light dark:border-border-dark p-4 space-y-3 shadow-sm dark:shadow-card-dark">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
          <label className="relative lg:col-span-2">
            <span className="sr-only">Buscar aula no cronograma</span>
            <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-lg text-ink-secondary dark:text-text-muted-dark" aria-hidden="true">
              search
            </span>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar aula ou área..."
              className="w-full h-10 pl-9 pr-3 rounded-xl text-sm bg-surface-subtle dark:bg-surface-dark border border-border-light dark:border-border-dark outline-none focus:border-primary"
            />
          </label>

          <label>
            <span className="sr-only">Filtrar por bloco</span>
            <select
              value={blockFilter}
              onChange={(e) => setBlockFilter(e.target.value)}
              className="w-full h-10 px-3 rounded-xl text-xs font-semibold bg-surface-subtle dark:bg-surface-dark border border-border-light dark:border-border-dark outline-none"
            >
              <option value="all">Todos os blocos (1–26)</option>
              {blockSummaries.map((b) => (
                <option key={b.block} value={String(b.block)}>
                  Bloco {b.block} ({b.progressPercent}%)
                </option>
              ))}
            </select>
          </label>

          <label>
            <span className="sr-only">Filtrar por grande área</span>
            <select
              value={areaFilter}
              onChange={(e) => setAreaFilter(e.target.value)}
              className="w-full h-10 px-3 rounded-xl text-xs font-semibold bg-surface-subtle dark:bg-surface-dark border border-border-light dark:border-border-dark outline-none"
            >
              {AREAS.map((area) => (
                <option key={area} value={area}>
                  {area === 'Todas' ? 'Todas as áreas' : area}
                </option>
              ))}
            </select>
          </label>

          <label>
            <span className="sr-only">Filtrar por relevância MedCof</span>
            <select
              value={relevanceFilter}
              onChange={(e) => setRelevanceFilter(e.target.value)}
              className="w-full h-10 px-3 rounded-xl text-xs font-semibold bg-surface-subtle dark:bg-surface-dark border border-border-light dark:border-border-dark outline-none"
            >
              {RELEVANCES.map((rel) => (
                <option key={rel} value={rel}>
                  {rel === 'Todas' ? 'Toda relevância' : rel}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div role="group" aria-label="Filtrar por prevalência" className="flex flex-wrap gap-1.5">
            {PREVALENCE_FILTERS.map((opt) => {
              const active = prevalenceFilter === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setPrevalenceFilter(opt.id)}
                  className={`px-3 py-1 rounded-full text-xs font-bold border transition-colors ${
                    active
                      ? 'bg-primary text-white border-primary'
                      : 'bg-surface-subtle dark:bg-surface-highlight text-ink-secondary dark:text-text-secondary border-border-light dark:border-border-dark'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          {filteredByBlock.hasActiveFilter && (
            <button
              type="button"
              onClick={clearFilters}
              className="text-xs font-bold text-primary-dark dark:text-primary-light hover:underline"
            >
              Limpar filtros
            </button>
          )}
        </div>
      </div>

      {/* Acordeões dos 26 Blocos */}
      {visibleBlockNumbers.length === 0 ? (
        <div className="text-center py-12 rounded-2xl bg-surface-light dark:bg-card-dark border border-dashed border-border-light dark:border-border-dark">
          <span className="material-symbols-outlined text-4xl text-ink-secondary dark:text-text-muted-dark mb-2" aria-hidden="true">
            filter_alt_off
          </span>
          <p className="text-sm font-bold text-ink dark:text-[#F5F5F7]">Nenhuma aula encontrada com estes filtros.</p>
          <button
            type="button"
            onClick={clearFilters}
            className="mt-3 px-4 py-2 rounded-xl bg-surface-subtle dark:bg-surface-highlight text-xs font-bold"
          >
            Limpar filtros
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {visibleBlockNumbers.map((blockNum) => {
            const blockLessons = filteredByBlock.groups.get(blockNum) || [];
            const summary = summaryByBlock.get(blockNum);
            const isExpanded = filteredByBlock.hasActiveFilter || expandedBlocks.includes(blockNum);
            const isCurrent = blockNum === currentBlock;

            return (
              <div
                key={blockNum}
                className={`rounded-2xl bg-surface-light dark:bg-card-dark border overflow-hidden shadow-sm dark:shadow-card-dark ${
                  isCurrent
                    ? 'border-primary/45'
                    : 'border-border-light dark:border-border-dark'
                }`}
              >
                <button
                  type="button"
                  aria-expanded={isExpanded}
                  onClick={() => toggleBlock(blockNum)}
                  className="w-full p-4 flex flex-col gap-2.5 text-left hover:bg-surface-subtle/50 dark:hover:bg-surface-highlight/40 transition-colors"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 w-full">
                    <div className="flex items-center gap-2">
                      <span className="font-display text-base font-extrabold text-ink dark:text-[#F5F5F7]">
                        Bloco {blockNum}
                      </span>
                      {isCurrent && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-primary text-white">
                          Atual
                        </span>
                      )}
                      {summary && summary.sTierCount > 0 && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#FFF1F2] dark:bg-[#300809] text-primary-dark dark:text-primary-light tabular-nums">
                          {summary.sTierCount} Alta Prev.
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-3 tabular-nums">
                      <span className="text-xs font-bold text-ink-secondary dark:text-text-secondary">
                        {summary ? `${summary.completedLessons}/${summary.totalLessons} • ${summary.progressPercent}%` : ''}
                      </span>
                      <span
                        className={`material-symbols-outlined text-xl text-ink-secondary dark:text-text-muted-dark transition-transform ${
                          isExpanded ? 'rotate-180' : ''
                        }`}
                        aria-hidden="true"
                      >
                        expand_more
                      </span>
                    </div>
                  </div>

                  {summary && (
                    <div className="h-1.5 w-full rounded-full bg-surface-subtle dark:bg-surface-dark overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${
                          summary.progressPercent >= 100
                            ? 'bg-[#059669] dark:bg-[#34D399]'
                            : 'bg-primary'
                        }`}
                        style={{ width: `${summary.progressPercent}%` }}
                      />
                    </div>
                  )}
                </button>

                {isExpanded && (
                  <div className="border-t border-border-light dark:border-border-dark divide-y divide-border-light/70 dark:divide-border-dark">
                    {blockLessons.map((lesson) => (
                      <div
                        key={lesson.id}
                        className="p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center gap-3"
                      >
                        <div className="flex items-start gap-3 flex-1 min-w-0">
                          <button
                            type="button"
                            aria-pressed={lesson.isCompleted}
                            aria-label={`${lesson.isCompleted ? 'Desmarcar' : 'Concluir'} aula ${lesson.title}`}
                            onClick={() => onToggleComplete(lesson.id)}
                            className={`mt-0.5 shrink-0 transition-colors ${
                              lesson.isCompleted
                                ? 'text-[#059669] dark:text-[#34D399]'
                                : 'text-ink-secondary dark:text-text-muted-dark hover:text-primary-dark dark:hover:text-primary-light'
                            }`}
                          >
                            <span className={`material-symbols-outlined text-xl ${lesson.isCompleted ? 'filled' : ''}`} aria-hidden="true">
                              {lesson.isCompleted ? 'check_circle' : 'radio_button_unchecked'}
                            </span>
                          </button>

                          <div className="flex-1 min-w-0 space-y-1">
                            <p
                              className={`text-sm font-bold leading-snug ${
                                lesson.isCompleted
                                  ? 'line-through text-ink-secondary dark:text-text-muted-dark'
                                  : 'text-ink dark:text-[#F5F5F7]'
                              }`}
                            >
                              {lesson.title}
                            </p>
                            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                              <PrevalenceBadge
                                level={lesson.prevalenceLevel}
                                short
                              />
                              <span className="text-ink-secondary dark:text-text-muted-dark">
                                {lesson.area}
                              </span>
                              {lesson.divergenceAlert && (
                                <span className="px-1.5 py-0.5 rounded bg-[#FFFBEB] dark:bg-[#2D2008] text-[#B45309] dark:text-[#FBBF24] font-bold">
                                  Divergência
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 pl-8 sm:pl-0 shrink-0">
                          {lesson.matchedTheme ? (
                            <button
                              type="button"
                              onClick={() => onOpenTheme(lesson.matchedTheme!.id)}
                              className="px-3 py-1.5 rounded-lg text-xs font-bold bg-surface-subtle dark:bg-surface-highlight text-ink dark:text-[#F5F5F7] border border-border-light dark:border-border-dark hover:border-primary/50"
                            >
                              Abrir no SRS
                            </button>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() => onAddToSrs(lesson)}
                                aria-label={`Personalizar e adicionar manualmente: ${lesson.title}`}
                                title="Abrir formulário manual pré-preenchido"
                                className="p-1.5 rounded-lg bg-surface-subtle dark:bg-surface-highlight text-ink-secondary dark:text-text-secondary border border-border-light dark:border-border-dark hover:text-primary-dark dark:hover:text-primary-light hover:border-primary/40 transition-colors"
                              >
                                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                                  edit_note
                                </span>
                              </button>
                              <button
                                type="button"
                                onClick={() => onQuickStudy(lesson)}
                                className="px-3 py-1.5 rounded-lg text-xs font-bold bg-primary hover:bg-primary-dark text-white transition-colors"
                              >
                                Estudar / Registrar
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
