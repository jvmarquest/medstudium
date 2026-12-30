import React, { createContext, useContext } from 'react';
import { View } from '../types';
import { DesktopSidebar } from './DesktopSidebar';

export const InDesktopShellContext = createContext<boolean>(false);

export const useInDesktopShell = () => useContext(InDesktopShellContext);

interface PageLayoutProps {
  header?: React.ReactNode;
  children: React.ReactNode;
  bottomNav?: React.ReactNode;
  activeView?: View;
  onNavigate?: (view: View, themeId?: string) => void;
}

export const PageLayout: React.FC<PageLayoutProps> = ({
  header,
  children,
  bottomNav,
  activeView,
  onNavigate,
}) => {
  const hasDesktopShell = activeView !== undefined && onNavigate !== undefined;

  if (hasDesktopShell) {
    return (
      <InDesktopShellContext.Provider value={true}>
        <div className="flex h-full w-full bg-background-light dark:bg-background-dark overflow-hidden">
          <DesktopSidebar currentView={activeView} onNavigate={onNavigate} />
          <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
            {header && <div className="flex-none z-40">{header}</div>}
            <main className="flex-1 overflow-y-auto overflow-x-hidden relative w-full min-h-0">
              <div className={`min-h-full ${bottomNav ? 'pb-[72px] lg:pb-0' : ''}`}>
                {children}
              </div>
            </main>
            {bottomNav && <div className="flex-none z-50 lg:hidden">{bottomNav}</div>}
          </div>
        </div>
      </InDesktopShellContext.Provider>
    );
  }

  return (
    <div className="flex flex-col h-full w-full bg-background-light dark:bg-background-dark overflow-hidden">
      {header && <div className="flex-none z-50">{header}</div>}
      <main className="flex-1 overflow-y-auto overflow-x-hidden relative w-full min-h-0">
        <div className={`min-h-full ${bottomNav ? 'pb-[72px]' : ''}`}>
          {children}
        </div>
      </main>
      {bottomNav && <div className="flex-none z-50">{bottomNav}</div>}
    </div>
  );
};
