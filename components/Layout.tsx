import React from 'react';
import { View } from '../types';
import { useNetwork } from '../contexts/NetworkContext';
import { isLocalMode } from '../supabase';
import { useInDesktopShell } from './PageLayout';

interface NavProps {
  currentView: View;
  onNavigate: (view: View) => void;
}

export const Navbar: React.FC<NavProps> = ({ currentView, onNavigate }) => {
  const items = [
    { view: View.DASHBOARD, icon: 'home', label: 'Início' },
    { view: View.REVIEWS, icon: 'menu_book', label: 'Estudar' },
    { view: View.PLAN, icon: 'calendar_month', label: 'Cronograma' },
    { view: View.ANALYTICS, icon: 'bar_chart', label: 'Desempenho' },
    { view: View.SETTINGS, icon: 'settings', label: 'Ajustes' },
  ];

  return (
    <nav
      aria-label="Navegação principal"
      className="lg:hidden w-full h-[72px] bg-surface-light/95 dark:bg-card-dark/95 backdrop-blur-xl border-t border-border-light dark:border-border-dark"
    >
      <div className="max-w-6xl mx-auto h-full flex items-center justify-around px-2 pb-safe">
        {items.map((item) => {
          const isActive = currentView === item.view;
          if (item.view === View.PLAN) {
            return (
              <button
                key={item.view}
                type="button"
                onClick={() => onNavigate(item.view)}
                aria-label="Abrir Cronograma e Prioridades"
                aria-current={isActive ? 'page' : undefined}
                className="flex flex-col items-center justify-center w-20 h-full relative cursor-pointer group"
              >
                <span className="absolute -top-6 bg-surface-light dark:bg-card-dark p-1.5 rounded-full border-t border-border-light dark:border-border-dark">
                  <span className="flex items-center justify-center w-12 h-12 bg-gradient-to-br from-primary to-accent-mid text-white rounded-full shadow-glow-primary group-hover:brightness-110 transition-all">
                    <span className="material-symbols-outlined text-2xl" aria-hidden="true">
                      {item.icon}
                    </span>
                  </span>
                </span>
                <span className="text-[11px] font-bold text-primary-dark dark:text-primary-light mt-8 whitespace-nowrap">
                  {item.label}
                </span>
              </button>
            );
          }

          return (
            <button
              key={item.view}
              type="button"
              onClick={() => onNavigate(item.view)}
              aria-current={isActive ? 'page' : undefined}
              className={`flex flex-col items-center justify-center w-16 h-full transition-colors gap-1 ${
                isActive
                  ? 'text-primary-dark dark:text-primary-light'
                  : 'text-ink-secondary dark:text-text-secondary hover:text-primary-dark dark:hover:text-primary-light'
              }`}
            >
              <span
                className={`material-symbols-outlined text-2xl ${isActive ? 'filled' : ''}`}
                aria-hidden="true"
              >
                {item.icon}
              </span>
              <span className="text-[11px] font-medium">{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};

interface HeaderProps {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  onCalendar?: () => void;
  onInfo?: () => void;
  onHistory?: () => void;
  actions?: React.ReactNode;
}

export const Header: React.FC<HeaderProps> = ({
  title,
  subtitle,
  onBack,
  onCalendar,
  onInfo,
  onHistory,
  actions,
}) => {
  const { isOnline } = useNetwork();
  const inDesktopShell = useInDesktopShell();

  return (
    <header className="bg-surface-light/85 dark:bg-background-dark/85 backdrop-blur-xl border-b border-border-light dark:border-border-dark w-full relative">
      {!isOnline && (
        <div
          role="status"
          className="bg-[#B45309] text-white text-[11px] font-bold text-center py-1 px-4"
        >
          Sem conexão com a internet. Algumas funcionalidades podem estar limitadas.
        </div>
      )}
      <div className="flex items-center justify-between px-4 sm:px-6 lg:px-8 w-full mx-auto relative gap-3 h-16">
        {/* Left Side: Back + Logo (oculto no desktop shell) + Titles */}
        <div className="flex items-center gap-3 relative z-10 flex-1 min-w-0 h-full">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              aria-label="Voltar"
              className="p-2 -ml-2 rounded-xl text-ink dark:text-[#F5F5F7] hover:bg-surface-subtle dark:hover:bg-surface-highlight transition-colors shrink-0"
            >
              <span className="material-symbols-outlined text-2xl" aria-hidden="true">
                arrow_back
              </span>
            </button>
          )}

          <span
            className={`${
              inDesktopShell ? 'inline-flex lg:hidden' : 'inline-flex'
            } items-center h-8 sm:h-9 px-2 py-1 rounded-xl bg-[#1C1D21] dark:bg-transparent dark:px-0 dark:py-0 shrink-0`}
          >
            <img src="/logo.svg" className="h-full w-auto object-contain" alt="MedStudium" />
          </span>

          <div className="flex flex-col min-w-0">
            {subtitle && (
              <h2 className="text-[11px] font-medium text-ink-secondary dark:text-text-muted-dark uppercase tracking-wider truncate">
                {subtitle}
              </h2>
            )}
            <h1 className="font-display text-sm lg:text-lg font-extrabold text-ink dark:text-[#F5F5F7] leading-tight truncate">
              {title}
            </h1>
          </div>
        </div>

        {/* Right Side: LocalMode indicator + Custom Actions + Standard Actions */}
        <div className="flex items-center gap-1.5 sm:gap-2 relative z-10 shrink-0">
          {isLocalMode && (
            <span
              title="Dados salvos apenas neste navegador; pagamentos e nuvem indisponíveis."
              className={`${
                inDesktopShell ? 'hidden sm:inline-flex lg:hidden' : 'hidden sm:inline-flex'
              } items-center gap-1 px-2.5 py-1 mr-1 rounded-full bg-[#FFFBEB] dark:bg-[#2D2008] border border-[#B45309]/30 dark:border-[#FBBF24]/30 text-[#B45309] dark:text-[#FBBF24] text-[11px] font-bold`}
            >
              <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                storage
              </span>
              Modo Local
            </span>
          )}
          {actions}
          {onInfo && (
            <button
              type="button"
              onClick={onInfo}
              aria-label="Informações"
              className="inline-flex items-center gap-1.5 p-2 lg:px-3 lg:py-1.5 rounded-full lg:rounded-xl lg:border lg:border-border-light lg:dark:border-border-dark lg:bg-surface-subtle/60 lg:dark:bg-surface-highlight/60 text-ink-secondary dark:text-text-secondary hover:bg-surface-subtle dark:hover:bg-surface-highlight hover:text-ink dark:hover:text-[#F5F5F7] transition-colors"
            >
              <span className="material-symbols-outlined text-2xl lg:text-[18px]" aria-hidden="true">
                info
              </span>
              <span className="hidden lg:inline text-xs font-bold">Sobre</span>
            </button>
          )}
          {onHistory && (
            <button
              type="button"
              onClick={onHistory}
              aria-label="Histórico de temas adicionados"
              className="inline-flex items-center gap-1.5 p-2 lg:px-3 lg:py-1.5 rounded-full lg:rounded-xl lg:border lg:border-border-light lg:dark:border-border-dark lg:bg-surface-subtle/60 lg:dark:bg-surface-highlight/60 text-ink-secondary dark:text-text-secondary hover:bg-surface-subtle dark:hover:bg-surface-highlight hover:text-ink dark:hover:text-[#F5F5F7] transition-colors"
            >
              <span className="material-symbols-outlined text-2xl lg:text-[18px]" aria-hidden="true">
                history
              </span>
              <span className="hidden lg:inline text-xs font-bold">Histórico</span>
            </button>
          )}
          {onCalendar && (
            <button
              type="button"
              onClick={onCalendar}
              aria-label="Abrir plano de estudo"
              className="inline-flex items-center gap-1.5 p-2 lg:px-3 lg:py-1.5 rounded-full lg:rounded-xl lg:border lg:border-border-light lg:dark:border-border-dark lg:bg-surface-subtle/60 lg:dark:bg-surface-highlight/60 text-ink-secondary dark:text-text-secondary hover:bg-surface-subtle dark:hover:bg-surface-highlight hover:text-ink dark:hover:text-[#F5F5F7] transition-colors"
            >
              <span className="material-symbols-outlined text-2xl lg:text-[18px]" aria-hidden="true">
                calendar_month
              </span>
              <span className="hidden lg:inline text-xs font-bold">Cronograma</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
