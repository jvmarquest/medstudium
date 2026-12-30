import React, { createContext, useCallback, useContext, useState } from 'react';

const SIDEBAR_COLLAPSED_KEY = 'medstudium_sidebar_collapsed';

interface AppShellContextValue {
  isDarkMode: boolean;
  toggleTheme: () => void;
  openHistory: () => void;
  sidebarCollapsed: boolean;
  toggleSidebar: () => void;
}

const AppShellContext = createContext<AppShellContextValue>({
  isDarkMode: true,
  toggleTheme: () => {},
  openHistory: () => {},
  sidebarCollapsed: false,
  toggleSidebar: () => {},
});

interface AppShellProviderProps {
  isDarkMode: boolean;
  toggleTheme: () => void;
  openHistory: () => void;
  children: React.ReactNode;
}

export const AppShellProvider: React.FC<AppShellProviderProps> = ({
  isDarkMode,
  toggleTheme,
  openHistory,
  children,
}) => {
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === 'true';
    } catch {
      return false;
    }
  });

  const toggleSidebar = useCallback(() => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(SIDEBAR_COLLAPSED_KEY, String(next));
      } catch {
        // ignora erro de acesso ao localStorage
      }
      return next;
    });
  }, []);

  return (
    <AppShellContext.Provider
      value={{
        isDarkMode,
        toggleTheme,
        openHistory,
        sidebarCollapsed,
        toggleSidebar,
      }}
    >
      {children}
    </AppShellContext.Provider>
  );
};

export const useAppShell = () => useContext(AppShellContext);
