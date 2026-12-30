import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { View } from '../types';
import { Navbar, Header } from '../components/Layout';
import { PageLayout } from '../components/PageLayout';
import { supabase } from '../supabase';
import { useUser } from '../contexts/UserContext';
import { loadExamStrategy } from '../lib/examIntelligence';
import { loadMockExams, type MockExamEntry } from '../lib/mockExams';
import { MEDCOF_SCHEDULE } from '../lib/medcofSchedule';
import {
  computeAchievements,
  loadFocusSessions,
  type AchievementReviewRow,
  type AchievementThemeRow,
  type FocusSessionEntry,
} from '../lib/achievements';
import { subscribeStudyStoreUpdates } from '../lib/studySyncBus';

interface Props {
  onNavigate: (view: View) => void;
  onHistory: () => void;
}

type BadgeFilter = 'all' | 'earned' | 'in_progress';

const Achievements: React.FC<Props> = ({ onNavigate, onHistory }) => {
  const navigate = useNavigate();
  const { session, dataVersion } = useUser();

  const [themes, setThemes] = useState<AchievementThemeRow[]>([]);
  const [reviews, setReviews] = useState<AchievementReviewRow[]>([]);
  const [strategyState, setStrategyState] = useState(() => loadExamStrategy());
  const [mockExams, setMockExams] = useState<MockExamEntry[]>(() => loadMockExams());
  const [focusSessions, setFocusSessions] = useState<FocusSessionEntry[]>(() => loadFocusSessions());
  const [badgeFilter, setBadgeFilter] = useState<BadgeFilter>('all');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchData = useCallback(async (userId: string) => {
    try {
      setLoading(true);
      setError(null);

      // Mesma estratégia de queries simples de views/Analytics.tsx
      const { data: themesData, error: themesError } = await supabase
        .from('themes')
        .select(
          'id, nome, especialidade, grande_area, total_questoes, acertos, taxa_acerto, dificuldade, srs_level, proxima_revisao, data_estudo_inicial, created_at'
        )
        .eq('user_id', userId);

      if (themesError) throw themesError;

      const themesList = (themesData || []) as AchievementThemeRow[];
      setThemes(themesList);

      const { data: reviewsData, error: reviewsError } = await supabase
        .from('reviews')
        .select('id, theme_id, data_realizada, taxa_acerto')
        .eq('user_id', userId)
        .not('data_realizada', 'is', null);

      if (reviewsError) throw reviewsError;
      setReviews((reviewsData || []) as AchievementReviewRow[]);
    } catch {
      setError('Não foi possível carregar suas conquistas agora.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const syncStores = () => {
      setStrategyState(loadExamStrategy());
      setMockExams(loadMockExams());
      setFocusSessions(loadFocusSessions());
    };
    syncStores();
    return subscribeStudyStoreUpdates(syncStores);
  }, [dataVersion]);

  useEffect(() => {
    setStrategyState(loadExamStrategy());
    setMockExams(loadMockExams());
    setFocusSessions(loadFocusSessions());

    const userId = session?.user?.id;
    if (userId) {
      void fetchData(userId);
      return;
    }

    supabase.auth.getSession().then(({ data: { session: currentSession } }) => {
      if (currentSession?.user?.id) {
        void fetchData(currentSession.user.id);
      } else {
        setLoading(false);
      }
    });
  }, [session?.user?.id, dataVersion, fetchData]);

  const summary = useMemo(
    () =>
      computeAchievements({
        themes,
        reviews,
        completedLessonIds: strategyState.completedLessonIds,
        mockExams,
        focusSessions,
        targetAccuracy: strategyState.targetAccuracy,
      }),
    [
      themes,
      reviews,
      strategyState.completedLessonIds,
      strategyState.targetAccuracy,
      mockExams,
      focusSessions,
    ]
  );

  const visibleBadges = useMemo(() => {
    if (badgeFilter === 'earned') return summary.badges.filter((b) => b.earned);
    if (badgeFilter === 'in_progress') return summary.badges.filter((b) => !b.earned);
    return summary.badges;
  }, [summary.badges, badgeFilter]);

  const handleRetry = () => {
    const userId = session?.user?.id;
    if (userId) {
      void fetchData(userId);
    } else {
      supabase.auth.getSession().then(({ data: { session: currentSession } }) => {
        if (currentSession?.user?.id) void fetchData(currentSession.user.id);
      });
    }
  };

  return (
    <PageLayout
      activeView={View.ACHIEVEMENTS}
      onNavigate={onNavigate}
      header={
        <Header
          title="Conquistas"
          subtitle="Seu progresso real"
          onBack={() => onNavigate(View.DASHBOARD)}
          onHistory={onHistory}
        />
      }
      bottomNav={<Navbar currentView={View.ACHIEVEMENTS} onNavigate={onNavigate} />}
    >
      <div className="flex flex-col gap-6 p-4 sm:p-6 lg:p-8 w-full max-w-[1360px] mx-auto pb-10">
        {loading ? (
          <div className="flex flex-col gap-6 animate-pulse" aria-label="Carregando conquistas">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-7 h-52 rounded-2xl bg-surface-subtle dark:bg-card-dark border border-border-light dark:border-border-dark" />
              <div className="lg:col-span-5 h-52 rounded-2xl bg-surface-subtle dark:bg-card-dark border border-border-light dark:border-border-dark" />
            </div>
            <div className="flex gap-2">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-9 w-28 rounded-full bg-surface-subtle dark:bg-card-dark" />
              ))}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <div key={i} className="h-44 rounded-2xl bg-surface-subtle dark:bg-card-dark border border-border-light dark:border-border-dark" />
              ))}
            </div>
          </div>
        ) : error ? (
          <div className="rounded-2xl p-8 text-center bg-surface-light dark:bg-card-dark border border-border-light dark:border-border-dark shadow-sm space-y-4">
            <span className="material-symbols-outlined text-4xl text-primary-dark dark:text-primary-light" aria-hidden="true">
              error
            </span>
            <div className="space-y-1">
              <h2 className="font-display text-lg font-extrabold text-ink dark:text-[#F5F5F7]">
                {error}
              </h2>
              <p className="text-sm text-ink-secondary dark:text-text-muted-dark">
                Verifique sua conexão ou o status do banco local e tente novamente.
              </p>
            </div>
            <button
              type="button"
              onClick={handleRetry}
              className="px-5 py-2.5 rounded-xl bg-primary hover:bg-primary-dark text-white font-display font-bold text-xs shadow-glow-primary transition-colors"
            >
              Tentar novamente
            </button>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              {/* Card Nível de Residência */}
              <section className="lg:col-span-7 bg-gradient-to-br from-[#1C1D21] via-[#2A0A0E] to-[#300809] rounded-2xl p-6 sm:p-7 text-white shadow-card-dark border border-primary/25 flex flex-col justify-between gap-6 relative overflow-hidden">
                <div
                  className="absolute -top-20 -right-20 size-52 rounded-full bg-primary/20 blur-3xl pointer-events-none"
                  aria-hidden="true"
                />
                <div className="relative z-10 flex justify-between items-start gap-4">
                  <div className="space-y-2">
                    <p className="text-[#F5F5F7]/75 text-xs font-bold uppercase tracking-wider">
                      Nível de Residência
                    </p>
                    <h2 className="font-display text-3xl sm:text-4xl font-black leading-tight">
                      {summary.levelTitle}
                    </h2>
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/10 border border-white/15 text-[11px] font-bold tabular-nums">
                        <span className="material-symbols-outlined text-[14px] text-[#FF5C6C]" aria-hidden="true">
                          military_tech
                        </span>
                        {summary.earnedCount} de {summary.totalBadges} conquistadas
                      </span>
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/10 border border-white/15 text-[11px] font-bold tabular-nums">
                        <span className="material-symbols-outlined text-[14px] text-[#FBBF24]" aria-hidden="true">
                          local_fire_department
                        </span>
                        {summary.currentStreakDays}{' '}
                        {summary.currentStreakDays === 1 ? 'dia seguido' : 'dias seguidos'}
                      </span>
                    </div>
                  </div>
                  <div className="size-16 rounded-full bg-white/15 flex items-center justify-center backdrop-blur-sm border border-white/25 shrink-0">
                    <span className="material-symbols-outlined text-4xl" aria-hidden="true">
                      workspace_premium
                    </span>
                  </div>
                </div>

                <div className="relative z-10 space-y-2.5">
                  <div className="flex justify-between text-xs font-bold tabular-nums">
                    <span>
                      {summary.nextLevelXp !== null
                        ? `XP: ${summary.totalXp.toLocaleString('pt-BR')} / ${summary.nextLevelXp.toLocaleString('pt-BR')}`
                        : `XP: ${summary.totalXp.toLocaleString('pt-BR')} • Nível Máximo`}
                    </span>
                    <span>{summary.levelProgressPercent}%</span>
                  </div>
                  <div className="h-2.5 w-full bg-white/20 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-primary rounded-full transition-all duration-500"
                      style={{ width: `${summary.levelProgressPercent}%` }}
                    />
                  </div>
                  <p className="text-[11px] text-[#B4B6C0] leading-relaxed">
                    XP real: <strong className="text-white/90">+2</strong> por questão,{' '}
                    <strong className="text-white/90">+25</strong> por revisão,{' '}
                    <strong className="text-white/90">+30</strong> por aula MedCof,{' '}
                    <strong className="text-white/90">+60</strong> por tema dominado,{' '}
                    <strong className="text-white/90">+100</strong> por simulado e{' '}
                    <strong className="text-white/90">+1</strong> por min no Modo Foco.
                  </p>
                </div>
              </section>

              {/* Card Estatísticas de Carreira */}
              <section className="lg:col-span-5 bg-surface-light dark:bg-card-dark rounded-2xl p-6 border border-border-light dark:border-border-dark shadow-sm dark:shadow-card-dark flex flex-col justify-between gap-4">
                <h3 className="font-display text-xs font-extrabold uppercase tracking-wider text-ink-secondary dark:text-text-muted-dark">
                  Estatísticas de Carreira
                </h3>
                <div className="divide-y divide-border-light/60 dark:divide-border-dark">
                  {[
                    {
                      label: 'Questões Resolvidas',
                      val: summary.totalQuestions.toLocaleString('pt-BR'),
                      icon: 'quiz',
                      hint: null,
                    },
                    {
                      label: 'Horas de Foco',
                      val: summary.formattedFocusTime,
                      icon: 'timer',
                      hint:
                        summary.totalFocusMinutes === 0
                          ? { label: 'Iniciar foco', action: () => onNavigate(View.FOCUS) }
                          : null,
                    },
                    {
                      label: 'Temas Dominados',
                      val: String(summary.masteredThemes),
                      icon: 'task_alt',
                      hint: null,
                    },
                    {
                      label: 'Aulas MedCof',
                      val: `${summary.completedLessons}/${MEDCOF_SCHEDULE.length}`,
                      icon: 'menu_book',
                      hint: null,
                    },
                    {
                      label: 'Revisões Concluídas',
                      val: String(summary.completedReviews),
                      icon: 'replay',
                      hint: null,
                    },
                    {
                      label: 'Simulados Realizados',
                      val: String(summary.totalMockExams),
                      icon: 'assignment_turned_in',
                      hint:
                        summary.totalMockExams === 0
                          ? {
                              label: 'Registrar simulado',
                              action: () => navigate('/desempenho?tab=simulados'),
                            }
                          : null,
                    },
                  ].map((stat) => (
                    <div
                      key={stat.label}
                      className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="material-symbols-outlined text-[20px] text-ink-secondary dark:text-text-muted-dark shrink-0"
                          aria-hidden="true"
                        >
                          {stat.icon}
                        </span>
                        <div className="min-w-0">
                          <span className="text-sm font-medium text-ink-secondary dark:text-text-secondary block truncate">
                            {stat.label}
                          </span>
                          {stat.hint && (
                            <button
                              type="button"
                              onClick={stat.hint.action}
                              className="text-[11px] font-bold text-primary-dark dark:text-primary-light hover:underline"
                            >
                              {stat.hint.label} →
                            </button>
                          )}
                        </div>
                      </div>
                      <span className="font-display text-base font-extrabold tabular-nums text-ink dark:text-[#F5F5F7] shrink-0">
                        {stat.val}
                      </span>
                    </div>
                  ))}
                </div>
              </section>
            </div>

            {/* Seção Medalhas de Honra */}
            <section className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <h3 className="font-display text-base font-extrabold flex items-center gap-2">
                  <span
                    className="material-symbols-outlined text-primary-dark dark:text-primary-light"
                    aria-hidden="true"
                  >
                    military_tech
                  </span>
                  Medalhas de Honra
                </h3>

                <div role="group" aria-label="Filtrar medalhas" className="flex flex-wrap gap-1.5">
                  {[
                    { id: 'all' as const, label: `Todas (${summary.totalBadges})` },
                    { id: 'earned' as const, label: `Conquistadas (${summary.earnedCount})` },
                    {
                      id: 'in_progress' as const,
                      label: `Em andamento (${summary.totalBadges - summary.earnedCount})`,
                    },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      aria-pressed={badgeFilter === opt.id}
                      onClick={() => setBadgeFilter(opt.id)}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-bold border transition-colors tabular-nums ${
                        badgeFilter === opt.id
                          ? 'bg-primary text-white border-primary shadow-glow-primary'
                          : 'bg-surface-subtle dark:bg-surface-highlight text-ink-secondary dark:text-text-secondary border-border-light dark:border-border-dark hover:border-border-dark-strong'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {visibleBadges.length === 0 ? (
                <div className="rounded-2xl p-8 text-center bg-surface-light dark:bg-card-dark border border-dashed border-border-light dark:border-border-dark text-sm text-ink-secondary dark:text-text-muted-dark">
                  {badgeFilter === 'earned'
                    ? 'Você ainda não desbloqueou nenhuma medalha. Continue estudando para conquistar a primeira!'
                    : 'Parabéns! Você conquistou todas as medalhas disponíveis.'}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {visibleBadges.map((badge) => (
                    <article
                      key={badge.id}
                      className={`flex flex-col justify-between p-5 rounded-2xl border transition-all gap-4 ${
                        badge.earned
                          ? 'bg-surface-light dark:bg-card-dark border-primary/30 shadow-sm dark:shadow-card-dark'
                          : 'bg-surface-subtle/50 dark:bg-surface-dark/70 border-dashed border-border-light dark:border-border-dark'
                      }`}
                    >
                      <div className="flex flex-col items-center text-center gap-2.5">
                        <div
                          className={`size-14 rounded-full flex items-center justify-center ${
                            badge.earned
                              ? 'bg-[#FFF1F2] dark:bg-[#300809] text-primary-dark dark:text-primary-light'
                              : 'bg-surface-subtle dark:bg-surface-highlight text-ink-secondary dark:text-text-muted-dark opacity-75'
                          }`}
                        >
                          <span
                            className={`material-symbols-outlined text-3xl ${badge.earned ? 'filled' : ''}`}
                            aria-hidden="true"
                          >
                            {badge.icon}
                          </span>
                        </div>
                        <div className="space-y-1">
                          <h4 className="font-display text-sm font-extrabold text-ink dark:text-[#F5F5F7] leading-tight">
                            {badge.title}
                          </h4>
                          <p className="text-xs text-ink-secondary dark:text-text-muted-dark leading-snug">
                            {badge.description}
                          </p>
                        </div>
                      </div>

                      <div className="space-y-2 pt-2 border-t border-border-light/60 dark:border-border-dark">
                        <div className="h-1.5 w-full rounded-full bg-surface-subtle dark:bg-surface-highlight overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-500 ${
                              badge.earned
                                ? 'bg-[#059669] dark:bg-[#34D399]'
                                : 'bg-primary'
                            }`}
                            style={{ width: `${badge.progressPercent}%` }}
                          />
                        </div>
                        <div className="flex items-center justify-between gap-2 text-[11px] font-bold tabular-nums">
                          <span className="text-ink-secondary dark:text-text-muted-dark">
                            {badge.progressLabel}
                          </span>
                          {badge.earned ? (
                            <span className="px-2 py-0.5 rounded-full bg-[#ECFDF5] dark:bg-[#0B2922] text-[#047857] dark:text-[#34D399]">
                              {badge.earnedDate ? `Conquistada • ${badge.earnedDate}` : 'Conquistada'}
                            </span>
                          ) : (
                            <span className="text-primary-dark dark:text-primary-light">
                              {badge.progressPercent}%
                            </span>
                          )}
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </PageLayout>
  );
};

export default Achievements;
