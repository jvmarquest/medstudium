import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { View, Theme } from '../types';
import { Navbar, Header } from '../components/Layout';
import { PageLayout } from '../components/PageLayout';
import { supabase } from '../supabase';
import { useUser } from '../contexts/UserContext';
import { ModalBase } from '../components/ModalBase';
import { useToast } from '../components/Toast';
import {
  ALL_EXAMS,
  computeExamStrategy,
  getAutomaticExamDate,
  getThemeExamBadge,
  loadExamStrategy,
  resetScheduleProgress,
  resolveExamCalendar,
  saveExamStrategy,
  toggleLessonCompleted,
  type EvaluatedLesson,
  type ExamId,
  type StudentThemeRow,
} from '../lib/examIntelligence';
import { MEDCOF_TOTAL_BLOCKS } from '../lib/medcofSchedule';
import { ExamReadinessHero } from '../components/strategy/ExamReadinessHero';
import { StudyNextCard } from '../components/strategy/StudyNextCard';
import { MedcofScheduleList } from '../components/strategy/MedcofScheduleList';
import { ExamXRayPanel } from '../components/strategy/ExamXRayPanel';
import { GuidedStudyModal } from '../components/strategy/GuidedStudyModal';
import { PrevalenceBadge } from '../components/strategy/PrevalenceBadge';
import { UpgradeModal } from '../components/UpgradeModal';
import { subscribeStudyStoreUpdates } from '../lib/studySyncBus';

interface Props {
  onNavigate: (view: View, themeId?: string) => void;
  onBack: () => void;
  onHistory: () => void;
}

type PlanTab = 'rota' | 'cronograma' | 'raiox' | 'temas';
type RouteQuickFilter = 'todos' | 'alta' | 'media' | 'baixa' | 'irrelevante' | 'abaixo' | 'divergencia';

const getTodayLocalStr = () => {
  const localDate = new Date();
  localDate.setMinutes(localDate.getMinutes() - localDate.getTimezoneOffset());
  return localDate.toISOString().split('T')[0];
};

const formatLocalDate = (dateStr: string) => {
  return new Date(`${dateStr}T00:00:00`).toLocaleDateString('pt-BR', { day: 'numeric', month: 'numeric' });
};

const parseTabParam = (search: string): PlanTab => {
  const raw = new URLSearchParams(search).get('tab');
  if (raw === 'cronograma' || raw === 'raiox' || raw === 'temas' || raw === 'rota') {
    return raw;
  }
  return 'rota';
};

const Plan: React.FC<Props> = ({ onNavigate, onBack, onHistory }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const { session, profile, dataVersion, refreshProfile, refreshUserData } = useUser();
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState<PlanTab>(() => parseTabParam(location.search));
  const [strategyState, setStrategyState] = useState(() => loadExamStrategy());
  const [routeFilter, setRouteFilter] = useState<RouteQuickFilter>('todos');
  const [showAllQueue, setShowAllQueue] = useState(false);
  const [guidedLesson, setGuidedLesson] = useState<EvaluatedLesson | null>(null);
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);

  const [rawThemes, setRawThemes] = useState<StudentThemeRow[]>([]);
  const [themes, setThemes] = useState<Theme[]>([]);
  const [filteredThemes, setFilteredThemes] = useState<Theme[]>([]);
  const [loading, setLoading] = useState(true);

  const [searchTerm, setSearchTerm] = useState('');
  const [activeFilter, setActiveFilter] = useState('Todas');
  const [userSpecialties, setUserSpecialties] = useState<string[]>([]);

  const [editingTheme, setEditingTheme] = useState<Theme | null>(null);
  const [editForm, setEditForm] = useState({ name: '', specialty: '', nextReview: '' });
  const [saving, setSaving] = useState(false);
  const [menuOpenId, setMenuOpenId] = useState<string | null>(null);
  const [deletingThemeId, setDeletingThemeId] = useState<string | null>(null);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const menuContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setActiveTab(parseTabParam(location.search));
  }, [location.search]);

  const handleTabChange = (nextTab: PlanTab) => {
    setActiveTab(nextTab);
    navigate(`/plano?tab=${nextTab}`, { replace: true });
  };

  const fetchThemes = async () => {
    setLoading(true);
    if (!session) {
      setLoading(false);
      return;
    }

    try {
      const { data, error } = await supabase
        .from('themes')
        .select('*')
        .eq('user_id', session.user.id);

      if (error) throw error;

      const list = (data || []) as any[];
      setRawThemes(list as StudentThemeRow[]);
      setThemes(
        list.map((t) => ({
          id: t.id,
          name: t.nome,
          specialty: t.especialidade,
          area: t.grande_area,
          accuracy: t.taxa_acerto,
          lastReview: t.ultima_revisao || null,
          nextReview: t.proxima_revisao,
          srsLevel: t.srs_level,
          difficulty: t.dificuldade as 'Fácil' | 'Médio' | 'Difícil',
          retentionRate: t.taxa_acerto,
          questionsTotal: t.total_questoes,
          questionsCorrect: t.acertos,
          imageUrl: t.image_url,
        }))
      );
    } catch {
      showToast('Erro ao carregar plano de estudo.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setStrategyState(loadExamStrategy());
    return subscribeStudyStoreUpdates(() => {
      setStrategyState(loadExamStrategy());
    });
  }, [dataVersion]);

  useEffect(() => {
    fetchThemes();
  }, [session, dataVersion]);

  useEffect(() => {
    const specs = profile?.especialidades || session?.user.user_metadata?.specialties || [];
    setUserSpecialties(specs);
    if (activeFilter !== 'Todas' && !specs.includes(activeFilter)) {
      setActiveFilter('Todas');
    }
  }, [profile, session, activeFilter]);

  useEffect(() => {
    if (!menuOpenId) return;
    const handleOutside = (e: MouseEvent) => {
      if (menuContainerRef.current && !menuContainerRef.current.contains(e.target as Node)) {
        setMenuOpenId(null);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpenId(null);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [menuOpenId]);

  useEffect(() => {
    let result = [...themes];
    const todayStr = getTodayLocalStr();

    if (searchTerm) {
      const lower = searchTerm.toLowerCase();
      result = result.filter(
        (t) =>
          t.name.toLowerCase().includes(lower) ||
          (t.specialty && t.specialty.toLowerCase().includes(lower))
      );
    }

    const normalize = (text: string) =>
      text
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .trim();

    if (activeFilter !== 'Todas') {
      const normalizedFilter = normalize(activeFilter);
      result = result.filter((t) => t.area && normalize(t.area) === normalizedFilter);
    }

    const isLate = (t: Theme) => Boolean(t.nextReview && t.nextReview < todayStr);
    const diffWeight: Record<string, number> = { Difícil: 3, Médio: 2, Fácil: 1 };

    result.sort((a, b) => {
      const lateA = isLate(a);
      const lateB = isLate(b);
      if (lateA && !lateB) return -1;
      if (!lateA && lateB) return 1;

      const dateA = a.nextReview || '9999-12-31';
      const dateB = b.nextReview || '9999-12-31';
      if (dateA !== dateB) return dateA.localeCompare(dateB);

      return (diffWeight[b.difficulty] || 0) - (diffWeight[a.difficulty] || 0);
    });

    setFilteredThemes(result);
  }, [themes, searchTerm, activeFilter]);

  const strategySummary = useMemo(
    () =>
      computeExamStrategy({
        themes: rawThemes,
        selectedExams: strategyState.selectedExams,
        currentBlock: strategyState.currentBlock,
        completedLessonIds: strategyState.completedLessonIds,
        lessonThemeLinks: strategyState.lessonThemeLinks,
        targetAccuracy: strategyState.targetAccuracy,
      }),
    [rawThemes, strategyState]
  );

  const filteredQueue = useMemo(() => {
    const queue = strategySummary.studyNextQueue.filter((lesson) => {
      if (routeFilter === 'alta') return lesson.prevalenceLevel === 'alta';
      if (routeFilter === 'media') return lesson.prevalenceLevel === 'media';
      if (routeFilter === 'baixa') return lesson.prevalenceLevel === 'baixa';
      if (routeFilter === 'irrelevante') return lesson.prevalenceLevel === 'irrelevante';
      if (routeFilter === 'abaixo') {
        return lesson.matchedTheme !== null && lesson.gapTo90 !== null && lesson.gapTo90 > 0;
      }
      if (routeFilter === 'divergencia') return lesson.divergenceAlert;
      return true;
    });
    return showAllQueue ? queue : queue.slice(0, 12);
  }, [strategySummary.studyNextQueue, routeFilter, showAllQueue]);

  const totalQueueCount = useMemo(
    () =>
      strategySummary.studyNextQueue.filter((lesson) => {
        if (routeFilter === 'alta') return lesson.prevalenceLevel === 'alta';
        if (routeFilter === 'media') return lesson.prevalenceLevel === 'media';
        if (routeFilter === 'baixa') return lesson.prevalenceLevel === 'baixa';
        if (routeFilter === 'irrelevante') return lesson.prevalenceLevel === 'irrelevante';
        if (routeFilter === 'abaixo') {
          return lesson.matchedTheme !== null && lesson.gapTo90 !== null && lesson.gapTo90 > 0;
        }
        if (routeFilter === 'divergencia') return lesson.divergenceAlert;
        return true;
      }).length,
    [strategySummary.studyNextQueue, routeFilter]
  );

  const syncExamDateInBackground = async (nextExams: ExamId[]) => {
    if (!session?.user?.id) return;
    const autoDate = getAutomaticExamDate(nextExams);
    try {
      const { error } = await supabase
        .from('user_preferences')
        .update({ data_prova: autoDate })
        .eq('user_id', session.user.id);
      if (error) {
        showToast('Não foi possível sincronizar a data da prova.', 'warning');
        return;
      }
      await refreshProfile();
    } catch {
      showToast('Não foi possível sincronizar a data da prova.', 'warning');
    }
  };

  const handleToggleExam = (examId: ExamId) => {
    const current = strategyState.selectedExams;
    const isSelected = current.includes(examId);
    if (isSelected && current.length === 1) {
      showToast('Mantenha pelo menos 1 banca selecionada.', 'warning');
      return;
    }
    const nextExams = isSelected ? current.filter((e) => e !== examId) : [...current, examId];
    setStrategyState(saveExamStrategy({ ...strategyState, selectedExams: nextExams }));
    syncExamDateInBackground(nextExams);
  };

  const handleSelectAllExams = () => {
    const all = [...ALL_EXAMS];
    setStrategyState(saveExamStrategy({ ...strategyState, selectedExams: all }));
    syncExamDateInBackground(all);
  };

  const resolvedCalendar = useMemo(
    () => resolveExamCalendar(strategyState.selectedExams),
    [strategyState.selectedExams]
  );

  const handleChangeCurrentBlock = (blockNum: number) => {
    setStrategyState(saveExamStrategy({ ...strategyState, currentBlock: blockNum }));
  };

  const handleToggleLessonComplete = (lessonId: string) => {
    const updated = toggleLessonCompleted(lessonId);
    setStrategyState(updated);
  };

  const handleResetProgress = () => {
    const updated = resetScheduleProgress();
    setStrategyState(updated);
    setConfirmResetOpen(false);
    showToast('Progresso do cronograma zerado para 0%.', 'info');
  };

  const handleAddLessonToSrs = (lesson: EvaluatedLesson) => {
    navigate('/novo-tema', {
      state: {
        nome: lesson.title,
        grande_area: lesson.area,
        especialidade: lesson.area,
        lessonId: lesson.id,
      },
    });
  };

  const handleDelete = (themeId: string) => {
    setMenuOpenId(null);
    setDeletingThemeId(themeId);
  };

  const confirmDelete = async () => {
    if (!deletingThemeId || !session) return;
    try {
      const { error: historyError } = await supabase
        .from('theme_reviews')
        .delete()
        .eq('theme_id', deletingThemeId)
        .eq('user_id', session.user.id);
      if (historyError) throw historyError;

      const { error: reviewsError } = await supabase
        .from('reviews')
        .delete()
        .eq('theme_id', deletingThemeId)
        .eq('user_id', session.user.id);
      if (reviewsError) throw reviewsError;

      const { error } = await supabase
        .from('themes')
        .delete()
        .eq('id', deletingThemeId)
        .eq('user_id', session.user.id);
      if (error) throw error;

      showToast('Tema excluído com sucesso.', 'success');
      fetchThemes();
    } catch {
      showToast('Erro ao apagar tema. Tente novamente.', 'error');
    } finally {
      setDeletingThemeId(null);
    }
  };

  const handleEdit = (theme: Theme) => {
    setMenuOpenId(null);
    setEditForm({
      name: theme.name,
      specialty: theme.specialty,
      nextReview: theme.nextReview || '',
    });
    setEditingTheme(theme);
  };

  const handleUpdate = async () => {
    if (!editingTheme || !session) return;
    if (!editForm.name.trim()) {
      showToast('Informe o nome do tema.', 'warning');
      return;
    }
    setSaving(true);
    try {
      const { error } = await supabase
        .from('themes')
        .update({
          nome: editForm.name.trim(),
          especialidade: editForm.specialty.trim(),
          proxima_revisao: editForm.nextReview || null,
        })
        .eq('id', editingTheme.id)
        .eq('user_id', session.user.id);

      if (error) throw error;
      setEditingTheme(null);
      showToast('Tema atualizado!', 'success');
      fetchThemes();
    } catch {
      showToast('Erro ao atualizar tema.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const getDifficultyBadge = (level: string) => {
    const colors: Record<string, string> = {
      Fácil: 'bg-[#ECFDF5] dark:bg-[#0B2922] text-[#047857] dark:text-[#34D399]',
      Médio: 'bg-[#FFFBEB] dark:bg-[#2D2008] text-[#B45309] dark:text-[#FBBF24]',
      Difícil: 'bg-[#FFF1F2] dark:bg-[#300809] text-primary-dark dark:text-primary-light',
    };
    return (
      <span className={`text-[11px] px-2 py-0.5 rounded font-bold uppercase tracking-wider ${colors[level] || 'bg-surface-subtle text-ink-secondary'}`}>
        {level}
      </span>
    );
  };

  const todayStr = getTodayLocalStr();
  const lateThemes = filteredThemes.filter((t) => t.nextReview && t.nextReview < todayStr);
  const onTimeThemes = filteredThemes.filter((t) => !t.nextReview || t.nextReview >= todayStr);
  const totalLateCount = themes.filter((t) => t.nextReview && t.nextReview < todayStr).length;

  const renderThemeCard = (theme: Theme, isLate: boolean) => {
    const badge = getThemeExamBadge(
      {
        id: theme.id,
        nome: theme.name,
        especialidade: theme.specialty,
        grande_area: theme.area,
        total_questoes: theme.questionsTotal,
        acertos: theme.questionsCorrect,
        taxa_acerto: theme.accuracy,
        dificuldade: theme.difficulty,
        srs_level: theme.srsLevel,
        proxima_revisao: theme.nextReview,
      },
      strategyState.selectedExams,
      undefined,
      strategyState.lessonThemeLinks
    );

    return (
      <div
        key={theme.id}
        className="relative bg-surface-light dark:bg-card-dark rounded-2xl overflow-visible shadow-sm dark:shadow-card-dark border border-border-light dark:border-border-dark"
      >
        <div className="flex-1 p-5">
          <div className="flex justify-between items-start mb-3 gap-2">
            <div className="flex flex-wrap gap-1.5">
              <span
                className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-bold tracking-wider uppercase ${
                  isLate
                    ? 'bg-[#FFF1F2] dark:bg-[#300809] text-primary-dark dark:text-primary-light'
                    : 'bg-surface-subtle dark:bg-surface-highlight text-ink-secondary dark:text-text-secondary'
                }`}
              >
                {isLate ? 'ATRASADO' : 'EM DIA'}
              </span>
              {badge && (
                <PrevalenceBadge
                  level={badge.prevalenceLevel}
                  label={badge.prevalenceLabel}
                  short
                />
              )}
              <span className="text-[11px] px-2 py-0.5 bg-surface-subtle dark:bg-surface-highlight rounded text-ink-secondary dark:text-text-secondary font-bold uppercase tracking-wider">
                {theme.specialty}
              </span>
              {getDifficultyBadge(theme.difficulty)}
            </div>
            <div className="relative" ref={menuOpenId === theme.id ? menuContainerRef : undefined}>
              <button
                type="button"
                aria-label={`Mais opções para ${theme.name}`}
                aria-expanded={menuOpenId === theme.id}
                onClick={(e) => {
                  e.stopPropagation();
                  setMenuOpenId(menuOpenId === theme.id ? null : theme.id);
                }}
                className="p-1 rounded-full text-ink-secondary dark:text-text-muted-dark hover:text-ink dark:hover:text-white hover:bg-surface-subtle dark:hover:bg-surface-highlight transition-colors"
              >
                <span className="material-symbols-outlined" aria-hidden="true">more_vert</span>
              </button>
              {menuOpenId === theme.id && (
                <div
                  role="menu"
                  className="absolute right-0 top-9 w-36 bg-surface-light dark:bg-surface-dark rounded-xl shadow-xl border border-border-light dark:border-border-dark z-20 py-1"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => handleEdit(theme)}
                    className="w-full text-left px-4 py-2 text-sm text-ink dark:text-[#F5F5F7] hover:bg-surface-subtle dark:hover:bg-surface-highlight flex items-center gap-2"
                  >
                    <span className="material-symbols-outlined text-base" aria-hidden="true">edit</span> Editar
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => handleDelete(theme.id)}
                    className="w-full text-left px-4 py-2 text-sm text-primary-dark dark:text-primary-light hover:bg-[#FFF1F2] dark:hover:bg-[#300809] flex items-center gap-2"
                  >
                    <span className="material-symbols-outlined text-base" aria-hidden="true">delete</span> Excluir
                  </button>
                </div>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigate(View.THEME_DETAILS, theme.id)}
            className="text-left w-full font-display text-lg font-bold leading-tight mb-2 text-ink dark:text-[#F5F5F7] hover:text-primary-dark dark:hover:text-primary-light transition-colors"
          >
            {theme.name}
          </button>

          {theme.questionsTotal > 0 && (
            <p className="text-xs font-semibold tabular-nums mb-3">
              {theme.accuracy >= strategyState.targetAccuracy ? (
                <span className="text-[#047857] dark:text-[#34D399]">
                  ✓ {theme.accuracy}% (na meta {strategyState.targetAccuracy}%)
                </span>
              ) : (
                <span className="text-[#B45309] dark:text-[#FBBF24]">
                  Meta {strategyState.targetAccuracy}%: faltam +{strategyState.targetAccuracy - theme.accuracy} pts (atual {theme.accuracy}%)
                </span>
              )}
            </p>
          )}

          <div className="flex items-center justify-between mt-3 gap-2">
            <div className="flex items-center gap-1.5 text-ink-secondary dark:text-text-muted-dark text-xs tabular-nums">
              <span className="material-symbols-outlined text-sm" aria-hidden="true">calendar_today</span>
              <span>Próxima: {theme.nextReview ? formatLocalDate(theme.nextReview) : 'Sem data'}</span>
            </div>
            <button
              type="button"
              onClick={() => onNavigate(View.THEME_DETAILS, theme.id)}
              className={`text-xs font-bold px-4 py-2 rounded-xl transition-colors ${
                isLate
                  ? 'bg-primary text-white hover:bg-primary-dark shadow-glow-primary'
                  : 'bg-surface-subtle dark:bg-surface-highlight text-ink dark:text-[#F5F5F7] hover:border-primary/40 border border-border-light dark:border-border-dark'
              }`}
            >
              {isLate ? 'Estudar' : 'Revisar'}
            </button>
          </div>
        </div>
      </div>
    );
  };

  const tabItems: Array<{ id: PlanTab; label: string; badge?: number }> = [
    { id: 'rota', label: 'Prioridades' },
    { id: 'cronograma', label: 'Cronograma MedCof' },
    { id: 'raiox', label: 'Bancas MG' },
    { id: 'temas', label: 'Meus Temas', badge: totalLateCount > 0 ? totalLateCount : undefined },
  ];

  const customHeader = (
    <div className="flex flex-col">
      <Header
        title="Cronograma & Prioridades"
        subtitle={`Meta ${strategyState.targetAccuracy}% • MedCof 2026`}
        onBack={onBack}
        onHistory={onHistory}
      />

      {/* Sub-abas pill estilo MedCof */}
      <div
        role="tablist"
        aria-label="Modos do Plano de Estudo"
        className="border-b border-border-light dark:border-border-dark bg-surface-light/90 dark:bg-background-dark/90"
      >
        <div className="flex gap-2 px-4 sm:px-6 lg:px-8 py-3 overflow-x-auto no-scrollbar max-w-[1440px] mx-auto w-full">
        {tabItems.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => handleTabChange(tab.id)}
              className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold whitespace-nowrap border transition-all shrink-0 ${
                isActive
                  ? 'bg-primary text-white border-primary shadow-glow-primary'
                  : 'bg-surface-subtle dark:bg-surface-highlight text-ink-secondary dark:text-text-secondary border-border-light dark:border-border-dark hover:border-border-dark-strong'
              }`}
            >
              <span>{tab.label}</span>
              {tab.badge !== undefined && (
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold tabular-nums ${
                    isActive ? 'bg-white/25 text-white' : 'bg-primary text-white'
                  }`}
                >
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
        </div>
      </div>

      {/* Filtros extras apenas quando em Meus Temas */}
      {activeTab === 'temas' && (
        <div className="bg-surface-light/80 dark:bg-background-dark/80 border-b border-border-light dark:border-border-dark">
          <div className="px-4 sm:px-6 lg:px-8 pt-3 pb-2 w-full max-w-[1440px] mx-auto flex items-center gap-2">
            <label className="relative flex items-center flex-1">
              <span className="sr-only">Pesquisar temas</span>
              <div className="absolute left-3 text-ink-secondary dark:text-text-muted-dark" aria-hidden="true">
                <span className="material-symbols-outlined text-xl">search</span>
              </div>
              <input
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full h-10 pl-10 pr-4 rounded-xl border border-border-light dark:border-border-dark bg-surface-subtle dark:bg-surface-dark focus:border-primary text-sm placeholder:text-ink-secondary/70 outline-none"
                placeholder="Pesquisar meus temas..."
                type="text"
              />
            </label>
            <button
              type="button"
              onClick={() => onNavigate(View.ADD_THEME)}
              className="shrink-0 h-10 px-3 rounded-xl border border-border-light dark:border-border-dark bg-surface-subtle dark:bg-surface-highlight hover:border-primary/50 text-xs font-bold text-ink dark:text-[#F5F5F7] inline-flex items-center gap-1 transition-colors whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">add</span>
              Tema manual
            </button>
          </div>
          <div className="flex gap-2 px-4 sm:px-6 lg:px-8 pb-3 overflow-x-auto no-scrollbar w-full max-w-[1440px] mx-auto">
            <button
              type="button"
              onClick={() => setActiveFilter('Todas')}
              className={`flex h-8 shrink-0 items-center justify-center rounded-full px-3.5 text-xs font-bold border transition-colors ${
                activeFilter === 'Todas'
                  ? 'bg-primary text-white border-primary'
                  : 'bg-surface-subtle dark:bg-card-dark text-ink-secondary dark:text-text-secondary border-border-light dark:border-border-dark'
              }`}
            >
              Todas
            </button>
            {userSpecialties.map((spec) => (
              <button
                key={spec}
                type="button"
                onClick={() => setActiveFilter(activeFilter === spec ? 'Todas' : spec)}
                className={`flex h-8 shrink-0 items-center justify-center rounded-full px-3.5 text-xs font-bold border transition-colors ${
                  activeFilter === spec
                    ? 'bg-primary text-white border-primary'
                    : 'bg-surface-subtle dark:bg-card-dark text-ink-secondary dark:text-text-secondary border-border-light dark:border-border-dark'
                }`}
              >
                {spec}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );

  const allSelected = strategyState.selectedExams.length === ALL_EXAMS.length;

  return (
    <PageLayout
      header={customHeader}
      activeView={View.PLAN}
      onNavigate={onNavigate}
      bottomNav={<Navbar currentView={View.PLAN} onNavigate={onNavigate} />}
    >
      <div className="flex flex-col gap-6 px-4 sm:px-6 lg:px-8 py-6 pb-10 min-h-full bg-background-light dark:bg-background-dark text-ink dark:text-[#F5F5F7] w-full max-w-[1440px] mx-auto">
        {activeTab === 'rota' && (
          <>
            {/* Controles compactos: Bancas-alvo + Bloco atual */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div role="group" aria-label="Bancas-alvo" className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  aria-pressed={allSelected}
                  onClick={handleSelectAllExams}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold border transition-colors ${
                    allSelected
                      ? 'bg-primary text-white border-primary'
                      : 'bg-surface-subtle dark:bg-surface-highlight text-ink-secondary dark:text-text-secondary border-border-light dark:border-border-dark'
                  }`}
                >
                  Todas
                </button>
                {ALL_EXAMS.map((examId) => {
                  const selected = strategyState.selectedExams.includes(examId);
                  return (
                    <button
                      key={examId}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => handleToggleExam(examId)}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-bold border transition-colors ${
                        selected
                          ? 'bg-[#FFF1F2] dark:bg-[#300809] text-primary-dark dark:text-primary-light border-primary/40'
                          : 'bg-surface-subtle dark:bg-surface-highlight text-ink-secondary dark:text-text-secondary border-border-light dark:border-border-dark'
                      }`}
                    >
                      {examId}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-2 self-start sm:self-auto">
                <label htmlFor="current-block-select" className="text-xs font-semibold text-ink-secondary dark:text-text-muted-dark whitespace-nowrap">
                  Bloco atual:
                </label>
                <select
                  id="current-block-select"
                  value={strategyState.currentBlock}
                  onChange={(e) => handleChangeCurrentBlock(Number(e.target.value))}
                  className="h-9 px-3 rounded-xl text-xs font-bold bg-surface-subtle dark:bg-surface-highlight border border-border-light dark:border-border-dark outline-none focus:border-primary"
                >
                  {Array.from({ length: MEDCOF_TOTAL_BLOCKS }, (_, i) => i + 1).map((b) => (
                    <option key={b} value={b}>
                      Bloco {b}
                    </option>
                  ))}
                </select>
                <span className="hidden md:inline text-[11px] text-ink-secondary dark:text-text-muted-dark tabular-nums">
                  Próxima: {resolvedCalendar.primaryExam.examId}{' '}
                  {new Date(`${resolvedCalendar.primaryExamDate}T00:00:00`).toLocaleDateString('pt-BR')}
                </span>
              </div>
            </div>

            {/* Hero Card Prontidão para 90% */}
            <ExamReadinessHero
              summary={strategySummary}
              onResetProgress={() => setConfirmResetOpen(true)}
            />

            {/* Lista "O Que Estudar Agora" */}
            <section className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                  <h2 className="font-display text-lg font-extrabold text-ink dark:text-[#F5F5F7]">
                    O Que Estudar Agora
                  </h2>
                  <p className="text-xs text-ink-secondary dark:text-text-muted-dark">
                    Priorizado pela prevalência nas suas bancas, bloco atual e seu desempenho rumo a {strategyState.targetAccuracy}%
                  </p>
                </div>

                <div role="group" aria-label="Filtrar por prevalência" className="flex flex-wrap gap-1.5">
                  {[
                    { id: 'todos' as const, label: 'Todas' },
                    { id: 'alta' as const, label: 'Alta' },
                    { id: 'media' as const, label: 'Média' },
                    { id: 'baixa' as const, label: 'Baixa' },
                    { id: 'irrelevante' as const, label: 'Irrelevante' },
                    { id: 'abaixo' as const, label: `Abaixo de ${strategyState.targetAccuracy}%` },
                    { id: 'divergencia' as const, label: 'Divergências' },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      aria-pressed={routeFilter === opt.id}
                      onClick={() => {
                        setRouteFilter(opt.id);
                        setShowAllQueue(false);
                      }}
                      className={`px-3 py-1 rounded-full text-xs font-bold border transition-colors ${
                        routeFilter === opt.id
                          ? 'bg-primary text-white border-primary'
                          : 'bg-surface-subtle dark:bg-surface-highlight text-ink-secondary dark:text-text-secondary border-border-light dark:border-border-dark'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {filteredQueue.length === 0 ? (
                <div className="text-center py-10 rounded-2xl bg-surface-light dark:bg-card-dark border border-dashed border-border-light dark:border-border-dark">
                  <p className="text-sm font-semibold text-ink-secondary dark:text-text-secondary">
                    Nenhum tópico encontrado neste filtro.
                  </p>
                  <button
                    type="button"
                    onClick={() => setRouteFilter('todos')}
                    className="mt-3 text-xs font-bold text-primary-dark dark:text-primary-light hover:underline"
                  >
                    Mostrar todos
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-2 2xl:grid-cols-3 gap-4">
                  {filteredQueue.map((lesson) => (
                    <StudyNextCard
                      key={lesson.id}
                      lesson={lesson}
                      targetAccuracy={strategyState.targetAccuracy}
                      onToggleComplete={handleToggleLessonComplete}
                      onQuickStudy={(l) => setGuidedLesson(l)}
                      onAddToSrs={handleAddLessonToSrs}
                      onOpenTheme={(themeId) => onNavigate(View.THEME_DETAILS, themeId)}
                    />
                  ))}
                </div>
              )}

              {totalQueueCount > 12 && (
                <div className="flex justify-center pt-2">
                  <button
                    type="button"
                    onClick={() => setShowAllQueue((v) => !v)}
                    className="px-5 py-2.5 rounded-full text-xs font-bold bg-surface-subtle dark:bg-surface-highlight border border-border-light dark:border-border-dark-strong hover:border-primary/50 transition-colors"
                  >
                    {showAllQueue ? 'Mostrar menos' : `Ver mais (${totalQueueCount - 12} restantes)`}
                  </button>
                </div>
              )}
            </section>
          </>
        )}

        {activeTab === 'cronograma' && (
          <MedcofScheduleList
            lessons={strategySummary.lessons}
            blockSummaries={strategySummary.blockSummaries}
            currentBlock={strategyState.currentBlock}
            onToggleComplete={handleToggleLessonComplete}
            onQuickStudy={(l) => setGuidedLesson(l)}
            onAddToSrs={handleAddLessonToSrs}
            onOpenTheme={(themeId) => onNavigate(View.THEME_DETAILS, themeId)}
          />
        )}

        {activeTab === 'raiox' && (
          <ExamXRayPanel
            readinessByExam={strategySummary.readinessByExam}
            coreCommonTopics={strategySummary.coreCommonTopics}
            divergenceAlerts={strategySummary.divergenceAlerts}
            commonSisterExams={strategySummary.commonSisterExams}
            onRegisterExam={(preset) =>
              navigate('/desempenho?tab=simulados', { state: { mockExamPreset: preset } })
            }
          />
        )}

        {activeTab === 'temas' && (
          loading ? (
            <div className="flex flex-col items-center justify-center py-20">
              <span className="material-symbols-outlined animate-spin text-primary-dark dark:text-primary-light text-4xl mb-2" aria-hidden="true">progress_activity</span>
              <p className="text-ink-secondary dark:text-text-secondary">Carregando seus temas...</p>
            </div>
          ) : filteredThemes.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 text-center">
              <span className="material-symbols-outlined text-ink-secondary/40 text-6xl mb-4" aria-hidden="true">
                {searchTerm || activeFilter !== 'Todas' ? 'filter_alt_off' : 'menu_book'}
              </span>
              <p className="text-ink-secondary dark:text-text-secondary font-medium mb-4">
                {searchTerm || activeFilter !== 'Todas'
                  ? 'Nenhum tema encontrado com os filtros aplicados.'
                  : 'Nenhum tema cadastrado no SRS ainda.'}
              </p>
              {searchTerm || activeFilter !== 'Todas' ? (
                <button
                  type="button"
                  onClick={() => {
                    setSearchTerm('');
                    setActiveFilter('Todas');
                  }}
                  className="px-4 py-2 rounded-xl bg-surface-subtle dark:bg-surface-highlight text-ink dark:text-[#F5F5F7] font-bold text-sm"
                >
                  Limpar filtros
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onNavigate(View.ADD_THEME)}
                  className="px-5 py-2.5 rounded-full bg-primary hover:bg-primary-dark text-white font-bold text-sm shadow-glow-primary"
                >
                  Cadastrar primeiro tema
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-8">
              {lateThemes.length > 0 && (
                <section className="space-y-4">
                  <div className="flex items-center gap-2 px-1">
                    <span className="w-1 h-5 bg-primary rounded-full" aria-hidden="true" />
                    <h2 className="text-sm font-bold text-ink-secondary dark:text-text-muted-dark uppercase tracking-widest">Atrasados</h2>
                  </div>
                  <div className="grid grid-cols-1 lg:grid-cols-2 2xl:grid-cols-3 gap-4">
                    {lateThemes.map((t) => renderThemeCard(t, true))}
                  </div>
                </section>
              )}

              {onTimeThemes.length > 0 && (
                <section className="space-y-4">
                  <div className="flex items-center gap-2 px-1">
                    <span className="w-1 h-5 bg-[#059669] dark:bg-[#34D399] rounded-full" aria-hidden="true" />
                    <h2 className="text-sm font-bold text-ink-secondary dark:text-text-muted-dark uppercase tracking-widest">Em Dia</h2>
                  </div>
                  <div className="grid grid-cols-1 lg:grid-cols-2 2xl:grid-cols-3 gap-4">
                    {onTimeThemes.map((t) => renderThemeCard(t, false))}
                  </div>
                </section>
              )}
            </div>
          )
        )}
      </div>

      {/* Modal Zerar Progresso do Cronograma */}
      <ModalBase
        isOpen={confirmResetOpen}
        onClose={() => setConfirmResetOpen(false)}
        title="Zerar Progresso do Cronograma?"
      >
        <div className="p-6 space-y-4 text-sm text-ink-secondary dark:text-text-secondary">
          <p>
            Isso desmarca todas as aulas concluídas do cronograma MedCof e reinicia seu progresso para 0%, sem apagar seus temas cadastrados ou simulados.
          </p>
          <div className="flex gap-3 pt-1">
            <button
              type="button"
              onClick={() => setConfirmResetOpen(false)}
              className="flex-1 py-2.5 rounded-xl bg-surface-subtle dark:bg-surface-highlight text-ink dark:text-[#F5F5F7] font-bold"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={handleResetProgress}
              className="flex-1 py-2.5 rounded-xl bg-primary hover:bg-primary-dark text-white font-bold"
            >
              Zerar para 0%
            </button>
          </div>
        </div>
      </ModalBase>

      {/* Modal Editar Tema */}
      <ModalBase
        isOpen={Boolean(editingTheme)}
        onClose={() => setEditingTheme(null)}
        title="Editar Tema"
      >
        <div className="p-5 flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="edit-theme-name" className="text-xs font-bold text-ink-secondary dark:text-text-muted-dark uppercase">Nome do Tema</label>
            <input
              id="edit-theme-name"
              type="text"
              value={editForm.name}
              onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
              className="w-full p-3 rounded-xl bg-surface-subtle dark:bg-surface-dark border border-border-light dark:border-border-dark outline-none font-medium text-ink dark:text-[#F5F5F7]"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="edit-theme-spec" className="text-xs font-bold text-ink-secondary dark:text-text-muted-dark uppercase">Especialidade</label>
            <input
              id="edit-theme-spec"
              type="text"
              value={editForm.specialty}
              onChange={(e) => setEditForm({ ...editForm, specialty: e.target.value })}
              className="w-full p-3 rounded-xl bg-surface-subtle dark:bg-surface-dark border border-border-light dark:border-border-dark outline-none font-medium text-ink dark:text-[#F5F5F7]"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="edit-theme-date" className="text-xs font-bold text-ink-secondary dark:text-text-muted-dark uppercase">Próxima Revisão</label>
            <input
              id="edit-theme-date"
              type="date"
              value={editForm.nextReview}
              onChange={(e) => setEditForm({ ...editForm, nextReview: e.target.value })}
              className="w-full p-3 rounded-xl bg-surface-subtle dark:bg-surface-dark border border-border-light dark:border-border-dark outline-none font-medium text-ink dark:text-[#F5F5F7]"
            />
          </div>

          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={() => setEditingTheme(null)}
              className="flex-1 py-3 rounded-xl font-bold text-ink-secondary dark:text-text-secondary hover:bg-surface-subtle dark:hover:bg-surface-highlight transition-colors"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={handleUpdate}
              disabled={saving}
              className="flex-1 py-3 rounded-xl font-bold text-white bg-primary hover:bg-primary-dark transition-colors disabled:opacity-70 flex justify-center items-center"
            >
              {saving ? <span className="material-symbols-outlined animate-spin text-xl" aria-hidden="true">progress_activity</span> : 'Salvar'}
            </button>
          </div>
        </div>
      </ModalBase>

      {/* Modal Excluir Tema */}
      <ModalBase
        isOpen={Boolean(deletingThemeId)}
        onClose={() => setDeletingThemeId(null)}
        title="Excluir Tema?"
      >
        <div className="p-6 text-center">
          <div className="flex items-center justify-center w-12 h-12 mx-auto bg-[#FFF1F2] dark:bg-[#300809] rounded-full mb-4">
            <span className="material-symbols-outlined text-primary-dark dark:text-primary-light text-2xl" aria-hidden="true">delete</span>
          </div>
          <p className="text-sm text-ink-secondary dark:text-text-secondary mb-6">
            Tem certeza que deseja apagar este tema e seu histórico de revisões? Esta ação não pode ser desfeita.
          </p>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => setDeletingThemeId(null)}
              className="flex-1 px-4 py-2.5 bg-surface-subtle dark:bg-surface-highlight text-ink dark:text-[#F5F5F7] font-bold rounded-lg transition-colors"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={confirmDelete}
              className="flex-1 px-4 py-2.5 bg-primary hover:bg-primary-dark text-white font-bold rounded-lg transition-colors"
            >
              Excluir
            </button>
          </div>
        </div>
      </ModalBase>
      {/* Modal de Estudo Guiado em 1 clique */}
      <GuidedStudyModal
        isOpen={Boolean(guidedLesson)}
        onClose={() => setGuidedLesson(null)}
        lesson={guidedLesson}
        targetAccuracy={strategyState.targetAccuracy}
        examDate={profile?.data_prova || null}
        onLimitReached={() => setShowUpgradeModal(true)}
        onCompleted={async (res) => {
          if (res.strategyState) setStrategyState(res.strategyState);
          await refreshUserData();
          await fetchThemes();
        }}
      />

      <UpgradeModal
        isOpen={showUpgradeModal}
        onClose={() => setShowUpgradeModal(false)}
        onNavigate={onNavigate}
        title="Limite de Temas Atingido"
        description="No plano gratuito você pode criar até 10 temas ativos. Faça upgrade para registrar temas ilimitados."
      />
    </PageLayout>
  );
};

export default Plan;
