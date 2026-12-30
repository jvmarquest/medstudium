import React, { useMemo } from 'react';
import { View } from '../types';
import { useAppShell } from '../contexts/AppShellContext';
import { useUser } from '../contexts/UserContext';
import { isLocalMode } from '../supabase';
import { loadExamStrategy, resolveExamCalendar } from '../lib/examIntelligence';
import { MEDCOF_SCHEDULE } from '../lib/medcofSchedule';

interface DesktopSidebarProps {
  currentView: View;
  onNavigate: (view: View, themeId?: string) => void;
}

const NAV_ITEMS: Array<{ view: View; icon: string; label: string }> = [
  { view: View.DASHBOARD, icon: 'home', label: 'Início' },
  { view: View.REVIEWS, icon: 'menu_book', label: 'Estudar Hoje' },
  { view: View.PLAN, icon: 'calendar_month', label: 'Cronograma' },
  { view: View.ANALYTICS, icon: 'bar_chart', label: 'Desempenho' },
  { view: View.ACHIEVEMENTS, icon: 'workspace_premium', label: 'Conquistas' },
  { view: View.SETTINGS, icon: 'settings', label: 'Ajustes' },
];

export const DesktopSidebar: React.FC<DesktopSidebarProps> = ({ currentView, onNavigate }) => {
  const { isDarkMode, toggleTheme, openHistory, sidebarCollapsed, toggleSidebar } = useAppShell();
  const { profile, session, dataVersion } = useUser();

  const strategy = useMemo(() => loadExamStrategy(), [dataVersion]);
  const calendar = useMemo(() => resolveExamCalendar(strategy.selectedExams), [strategy.selectedExams]);
  const primaryExam = calendar.primaryExam;

  const totalLessons = MEDCOF_SCHEDULE.length;
  const completedLessons = strategy.completedLessonIds.length;
  const progressPercent = totalLessons > 0 ? Math.round((completedLessons / totalLessons) * 100) : 0;

  const userDisplay = useMemo(() => {
    const rawName =
      profile?.nome ||
      session?.user?.user_metadata?.full_name ||
      session?.user?.user_metadata?.name ||
      'Admin';
    const clean = rawName.replace(/^(Dr\.|Dra\.|Mr\.|Mrs\.|Ms\.)\s+/i, '').trim();
    const parts = clean.split(/\s+/).filter(Boolean);
    const prefix = profile?.sexo === 'F' ? 'Dra.' : 'Dr.';
    const shortName = parts.length >= 2 ? `${prefix} ${parts[0]} ${parts[1]}` : `${prefix} ${parts[0] || 'Usuário'}`;
    const initials =
      parts.length >= 2
        ? `${parts[0][0]}${parts[1][0]}`.toUpperCase()
        : (parts[0]?.slice(0, 2) || 'MS').toUpperCase();
    return { shortName, initials };
  }, [profile?.nome, profile?.sexo, session?.user?.user_metadata]);

  return (
    <aside
      aria-label="Menu lateral"
      className={`hidden lg:flex flex-col shrink-0 h-full border-r border-border-light dark:border-border-dark bg-surface-light dark:bg-surface-dark transition-[width] duration-200 select-none ${
        sidebarCollapsed ? 'w-[78px]' : 'w-[260px]'
      }`}
    >
      {/* Topo da sidebar: Logo + botão recolher/expandir */}
      <div
        className={`h-16 border-b border-border-light dark:border-border-dark flex items-center shrink-0 ${
          sidebarCollapsed ? 'justify-center px-2' : 'justify-between px-4'
        }`}
      >
        {sidebarCollapsed ? (
          <button
            type="button"
            onClick={toggleSidebar}
            title="Expandir menu"
            aria-label="Expandir menu"
            className="size-10 rounded-xl bg-primary hover:bg-primary-dark text-white flex items-center justify-center shadow-glow-primary transition-colors"
          >
            <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
              left_panel_open
            </span>
          </button>
        ) : (
          <>
            <button
              type="button"
              onClick={() => onNavigate(View.DASHBOARD)}
              className="inline-flex items-center h-9 px-2.5 py-1.5 rounded-xl bg-[#1C1D21] dark:bg-transparent dark:px-0 dark:py-0 min-w-0"
              aria-label="Ir para o início"
            >
              <img src="/logo.svg" className="h-full w-auto object-contain" alt="MedStudium" />
            </button>
            <button
              type="button"
              onClick={toggleSidebar}
              title="Recolher menu"
              aria-label="Recolher menu"
              className="p-2 rounded-xl text-ink-secondary dark:text-text-secondary hover:bg-surface-subtle dark:hover:bg-surface-highlight hover:text-ink dark:hover:text-white transition-colors"
            >
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                left_panel_close
              </span>
            </button>
          </>
        )}
      </div>

      {/* Navegação principal + Atalhos */}
      <div className="flex-1 overflow-y-auto overflow-x-hidden py-4 px-3 space-y-6">
        <nav aria-label="Navegação principal desktop" className="space-y-1">
          {!sidebarCollapsed && (
            <p className="px-3 pb-1.5 text-[10px] font-bold uppercase tracking-[0.08em] text-ink-secondary/80 dark:text-text-muted-dark">
              Menu
            </p>
          )}
          {NAV_ITEMS.map((item) => {
            const isActive = currentView === item.view;
            return (
              <button
                key={item.view}
                type="button"
                onClick={() => onNavigate(item.view)}
                aria-current={isActive ? 'page' : undefined}
                aria-label={item.label}
                title={sidebarCollapsed ? item.label : undefined}
                className={`relative w-full flex items-center rounded-xl transition-all border ${
                  sidebarCollapsed ? 'justify-center p-2.5' : 'gap-3 px-3 py-2.5'
                } ${
                  isActive
                    ? 'bg-[#FFF1F2] dark:bg-[#300809] text-primary-dark dark:text-primary-light border-primary/25 font-bold'
                    : 'border-transparent text-ink-secondary dark:text-text-secondary hover:bg-surface-subtle dark:hover:bg-surface-highlight hover:text-ink dark:hover:text-[#F5F5F7] font-medium'
                }`}
              >
                {isActive && !sidebarCollapsed && (
                  <span
                    className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-primary"
                    aria-hidden="true"
                  />
                )}
                <span
                  className={`material-symbols-outlined text-[22px] shrink-0 ${isActive ? 'filled' : ''}`}
                  aria-hidden="true"
                >
                  {item.icon}
                </span>
                {!sidebarCollapsed && (
                  <span className="text-sm truncate">{item.label}</span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Seção Atalhos */}
        <div className="space-y-1 pt-4 border-t border-border-light/70 dark:border-border-dark">
          {!sidebarCollapsed && (
            <p className="px-3 pb-1.5 text-[10px] font-bold uppercase tracking-[0.08em] text-ink-secondary/80 dark:text-text-muted-dark">
              Atalhos
            </p>
          )}
          <button
            type="button"
            onClick={() => onNavigate(View.FOCUS)}
            aria-label="Modo Foco"
            title={sidebarCollapsed ? 'Modo Foco' : undefined}
            className={`w-full flex items-center rounded-xl transition-colors text-ink-secondary dark:text-text-secondary hover:bg-surface-subtle dark:hover:bg-surface-highlight hover:text-ink dark:hover:text-[#F5F5F7] font-medium ${
              sidebarCollapsed ? 'justify-center p-2.5' : 'gap-3 px-3 py-2'
            }`}
          >
            <span className="material-symbols-outlined text-[20px] shrink-0" aria-hidden="true">
              timer
            </span>
            {!sidebarCollapsed && <span className="text-sm truncate">Modo Foco</span>}
          </button>
          <button
            type="button"
            onClick={() => onNavigate(View.ADD_THEME)}
            aria-current={currentView === View.ADD_THEME ? 'page' : undefined}
            aria-label="Novo Tema"
            title={sidebarCollapsed ? 'Novo Tema' : undefined}
            className={`w-full flex items-center rounded-xl transition-colors font-medium border ${
              sidebarCollapsed ? 'justify-center p-2.5' : 'gap-3 px-3 py-2'
            } ${
              currentView === View.ADD_THEME
                ? 'bg-[#FFF1F2] dark:bg-[#300809] text-primary-dark dark:text-primary-light border-primary/25 font-bold'
                : 'border-transparent text-ink-secondary dark:text-text-secondary hover:bg-surface-subtle dark:hover:bg-surface-highlight hover:text-ink dark:hover:text-[#F5F5F7]'
            }`}
          >
            <span className="material-symbols-outlined text-[20px] shrink-0" aria-hidden="true">
              add_circle
            </span>
            {!sidebarCollapsed && <span className="text-sm truncate">Novo Tema</span>}
          </button>
          <button
            type="button"
            onClick={openHistory}
            aria-label="Histórico"
            title={sidebarCollapsed ? 'Histórico' : undefined}
            className={`w-full flex items-center rounded-xl transition-colors text-ink-secondary dark:text-text-secondary hover:bg-surface-subtle dark:hover:bg-surface-highlight hover:text-ink dark:hover:text-[#F5F5F7] font-medium ${
              sidebarCollapsed ? 'justify-center p-2.5' : 'gap-3 px-3 py-2'
            }`}
          >
            <span className="material-symbols-outlined text-[20px] shrink-0" aria-hidden="true">
              history
            </span>
            {!sidebarCollapsed && <span className="text-sm truncate">Histórico</span>}
          </button>
        </div>

        {/* Widget compacto de prova (somente expandido) */}
        {!sidebarCollapsed && (
          <button
            type="button"
            onClick={() => onNavigate(View.PLAN)}
            className="w-full text-left rounded-2xl p-3.5 bg-surface-subtle/80 dark:bg-card-dark border border-border-light dark:border-border-dark hover:border-primary/40 transition-colors space-y-2.5"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-primary-dark dark:text-primary-light">
                <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                  event
                </span>
                {primaryExam.examId}
              </span>
              <span className="text-[11px] font-bold text-ink-secondary dark:text-text-muted-dark tabular-nums">
                {new Date(`${calendar.primaryExamDate}T00:00:00`).toLocaleDateString('pt-BR')}
              </span>
            </div>
            <p className="font-display text-sm font-extrabold text-ink dark:text-[#F5F5F7] tabular-nums">
              Faltam {primaryExam.daysRemaining} dias
            </p>
            <div className="space-y-1">
              <div className="h-1.5 w-full rounded-full bg-border-light/70 dark:bg-surface-highlight overflow-hidden">
                <div
                  className="h-full rounded-full bg-primary transition-all duration-500"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-[11px] text-ink-secondary dark:text-text-muted-dark tabular-nums">
                <span>Cronograma</span>
                <strong className="text-ink dark:text-[#F5F5F7]">
                  {completedLessons}/{totalLessons}
                </strong>
              </div>
            </div>
          </button>
        )}
      </div>

      {/* Rodapé: Usuário + Modo Local + Alternar Tema */}
      <div className="border-t border-border-light dark:border-border-dark p-3 space-y-2 shrink-0">
        <div
          className={`flex items-center ${
            sidebarCollapsed ? 'justify-center' : 'gap-2.5 px-1.5'
          }`}
          title={sidebarCollapsed ? userDisplay.shortName : undefined}
        >
          <span className="size-9 rounded-full bg-primary text-white font-display font-extrabold text-xs flex items-center justify-center shrink-0">
            {userDisplay.initials}
          </span>
          {!sidebarCollapsed && (
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-ink dark:text-[#F5F5F7] truncate">
                {userDisplay.shortName}
              </p>
              {isLocalMode && (
                <span className="inline-flex items-center gap-1 mt-0.5 px-1.5 py-0.5 rounded bg-[#FFFBEB] dark:bg-[#2D2008] border border-[#B45309]/30 dark:border-[#FBBF24]/30 text-[#B45309] dark:text-[#FBBF24] text-[10px] font-bold">
                  <span className="material-symbols-outlined text-[12px]" aria-hidden="true">
                    storage
                  </span>
                  Modo Local
                </span>
              )}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={toggleTheme}
          aria-label={isDarkMode ? 'Ativar modo claro' : 'Ativar modo escuro'}
          title={sidebarCollapsed ? (isDarkMode ? 'Modo Claro' : 'Modo Escuro') : undefined}
          className={`w-full flex items-center rounded-xl border border-border-light dark:border-border-dark bg-surface-subtle/60 dark:bg-card-dark hover:border-primary/40 text-ink-secondary dark:text-text-secondary hover:text-ink dark:hover:text-[#F5F5F7] transition-colors text-xs font-bold ${
            sidebarCollapsed ? 'justify-center p-2.5' : 'gap-2.5 px-3 py-2'
          }`}
        >
          <span className="material-symbols-outlined text-[18px] shrink-0" aria-hidden="true">
            {isDarkMode ? 'light_mode' : 'dark_mode'}
          </span>
          {!sidebarCollapsed && (
            <span>{isDarkMode ? 'Modo Claro' : 'Modo Escuro'}</span>
          )}
        </button>
      </div>
    </aside>
  );
};
