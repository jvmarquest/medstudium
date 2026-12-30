import React, { useState, useEffect, useCallback } from 'react';
import { Routes, Route, useNavigate, useLocation, Navigate, useParams } from 'react-router-dom';
import { NetworkProvider } from './contexts/NetworkContext';
import { UserProvider, useUser } from './contexts/UserContext';
import { View } from './types';
import Premium from './views/Premium';
import Dashboard from './views/Dashboard';
import ReviewList from './views/ReviewList';
import Plan from './views/Plan';
import Analytics from './views/Analytics';
import Achievements from './views/Achievements';
import Settings from './views/Settings';
import FocusMode from './views/FocusMode';
import AddTheme from './views/AddTheme';
import ThemeDetails from './views/ThemeDetails';
import Auth from './views/Auth';
import Onboarding from './views/Onboarding';
import ManageSubscription from './views/ManageSubscription';
import LandingPage from './views/LandingPage';
import LegalPage from './views/LegalPage';
import { FreePlanBanner } from './components/FreePlanBanner';
import { LifetimeSuccessModal } from './components/LifetimeSuccessModal';
import { HistoryModal } from './components/HistoryModal';
import { ToastProvider, useToast } from './components/Toast';
import { supabase } from './supabase';
import { PlanProvider, usePlan } from './lib/planContext';
import { AppShellProvider } from './contexts/AppShellContext';

const DARK_MODE_KEY = 'medstudium_dark_mode';

// --- WRAPPERS FOR PARAMS ---
const ThemeDetailsWrapper: React.FC<{
  onNavigate: (view: View, themeId?: string) => void;
  onHistory: () => void;
}> = (props) => {
  const { id } = useParams();
  if (!id) return <Navigate to="/plano" replace />;
  return <ThemeDetails themeId={id} {...props} />;
};

const FocusModeWrapper: React.FC<{
  onNavigate: (view: View, themeId?: string) => void;
  onExit: () => void;
}> = (props) => {
  return <FocusMode {...props} />;
};

// --- AUTH GUARD ---
const RequireAuth: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { session, loading, profile, profileError, refreshProfile } = useUser();
  const location = useLocation();
  const [timedOut, setTimedOut] = useState(false);

  useEffect(() => {
    if (profile || !session || loading) {
      setTimedOut(false);
      return;
    }
    const timer = window.setTimeout(() => setTimedOut(true), 8000);
    return () => window.clearTimeout(timer);
  }, [profile, session, loading]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background-light dark:bg-background-dark">
        <div className="flex flex-col items-center gap-3">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary" />
          <p className="text-sm text-slate-500 dark:text-slate-400 font-medium">Carregando...</p>
        </div>
      </div>
    );
  }

  if (!session) {
    return <Navigate to="/entrar" state={{ from: location }} replace />;
  }

  if (!profile) {
    if (profileError || timedOut) {
      return (
        <div className="flex min-h-screen items-center justify-center p-6 bg-background-light dark:bg-background-dark">
          <div className="max-w-sm w-full bg-white dark:bg-surface-dark border border-slate-200 dark:border-slate-800 rounded-2xl p-6 text-center shadow-lg">
            <span className="material-symbols-outlined text-4xl text-amber-500 mb-3" aria-hidden="true">
              cloud_off
            </span>
            <h1 className="text-lg font-bold text-slate-900 dark:text-white mb-2">
              Não foi possível carregar seu perfil
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mb-5">
              {profileError || 'A conexão demorou mais que o esperado. Tente novamente.'}
            </p>
            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setTimedOut(false);
                  refreshProfile();
                }}
                className="w-full py-2.5 rounded-xl bg-primary hover:bg-primary-dark text-white font-bold text-sm transition-colors"
              >
                Tentar novamente
              </button>
              <button
                type="button"
                onClick={() => supabase.auth.signOut()}
                className="w-full py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold text-sm transition-colors"
              >
                Sair da conta
              </button>
            </div>
          </div>
        </div>
      );
    }

    return (
      <div className="flex min-h-screen items-center justify-center bg-background-light dark:bg-background-dark">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary" />
      </div>
    );
  }

  if (!profile.onboarding_completed && location.pathname !== '/boas-vindas') {
    return <Navigate to="/boas-vindas" replace />;
  }

  if (profile.onboarding_completed && location.pathname === '/boas-vindas') {
    return <Navigate to="/inicio" replace />;
  }

  return <>{children}</>;
};

const AppContent: React.FC = () => {
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [isDarkMode, setIsDarkMode] = useState<boolean>(() => {
    try {
      const saved = window.localStorage.getItem(DARK_MODE_KEY);
      if (saved === 'true' || saved === 'false') return saved === 'true';
    } catch {
      // ignora erro de acesso ao localStorage
    }
    return true;
  });

  const { loading: userLoading, refreshUserData, session } = useUser();
  const { loading: planLoading } = usePlan();

  const [loadingAuth, setLoadingAuth] = useState<boolean>(true);
  const [showLifetimeModal, setShowLifetimeModal] = useState(false);
  const [successPlanType, setSuccessPlanType] = useState<'monthly' | 'lifetime' | 'free'>('lifetime');
  const [showHistory, setShowHistory] = useState(false);

  // Timeout global de segurança para inicialização
  useEffect(() => {
    if (!loadingAuth) return;
    const timeout = window.setTimeout(() => setLoadingAuth(false), 10000);
    return () => window.clearTimeout(timeout);
  }, [loadingAuth]);

  useEffect(() => {
    supabase.auth.getSession().then(() => setLoadingAuth(false));
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event: string) => {
      setLoadingAuth(false);
      if (event === 'PASSWORD_RECOVERY') {
        navigate('/redefinir-senha', { replace: true });
      }
    });
    return () => subscription.unsubscribe();
  }, [navigate]);

  // Persistir preferência de tema
  useEffect(() => {
    if (isDarkMode) document.documentElement.classList.add('dark');
    else document.documentElement.classList.remove('dark');
    try {
      window.localStorage.setItem(DARK_MODE_KEY, String(isDarkMode));
    } catch {
      // ignora erro de escrita no localStorage
    }
  }, [isDarkMode]);

  // Billing redirects sem alert() nativo
  useEffect(() => {
    const path = window.location.pathname;
    if (path === '/billing/success') {
      navigate('/inicio', { replace: true });
      const handleBillingSuccess = async () => {
        try {
          await supabase.auth.refreshSession();
          let syncAttempts = 0;
          while (syncAttempts < 10) {
            await refreshUserData();
            const { data: { user } } = await supabase.auth.getUser();
            if (user) {
              const { data: p } = await supabase
                .from('profiles')
                .select('plan, is_premium')
                .eq('id', user.id)
                .maybeSingle();
              if (p && (p.plan === 'monthly' || p.plan === 'lifetime' || p.is_premium)) {
                setSuccessPlanType((p.plan as 'monthly' | 'lifetime' | 'free') || 'monthly');
                setShowLifetimeModal(true);
                return;
              }
            }
            syncAttempts++;
            await new Promise((r) => window.setTimeout(r, 2000));
          }
          showToast('Pagamento recebido! A atualização do plano pode levar alguns instantes.', 'info', 6000);
        } catch {
          showToast('Não foi possível confirmar o pagamento agora. Tente sincronizar em Configurações.', 'error', 6000);
        }
      };
      handleBillingSuccess();
    } else if (path === '/billing/cancel') {
      navigate('/inicio', { replace: true });
      showToast('Pagamento cancelado. Nenhuma cobrança foi realizada.', 'info', 5000);
    }
  }, [navigate, refreshUserData, showToast]);

  const navigateTo = useCallback(
    (view: View, themeId?: string) => {
      switch (view) {
        case View.LOGIN: navigate('/entrar'); break;
        case View.SIGNUP: navigate('/cadastro'); break;
        case View.DASHBOARD: navigate('/inicio'); break;
        case View.REVIEWS: navigate('/revisoes'); break;
        case View.PLAN: navigate('/plano'); break;
        case View.ANALYTICS: navigate('/desempenho'); break;
        case View.ACHIEVEMENTS: navigate('/conquistas'); break;
        case View.SETTINGS: navigate('/configuracoes'); break;
        case View.MANAGE_SUBSCRIPTION: navigate('/assinatura'); break;
        case View.ADD_THEME: navigate('/novo-tema'); break;
        case View.THEME_DETAILS: themeId ? navigate(`/tema/${themeId}`) : navigate('/plano'); break;
        case View.ONBOARDING: navigate('/boas-vindas'); break;
        case View.PREMIUM: navigate('/premium'); break;
        case View.LANDING: navigate('/'); break;
        case View.FOCUS: themeId ? navigate(`/foco/${themeId}`) : navigate('/foco'); break;
        default: navigate('/inicio');
      }
    },
    [navigate]
  );

  const handleGoBack = useCallback(() => {
    if (window.history.length > 1) navigate(-1);
    else navigate('/inicio');
  }, [navigate]);

  if (loadingAuth || userLoading || planLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background-light dark:bg-background-dark">
        <div className="flex flex-col items-center gap-4">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary" />
          <p className="text-sm text-slate-500 dark:text-slate-400 font-medium">Carregando...</p>
        </div>
      </div>
    );
  }

  return (
    <AppShellProvider
      isDarkMode={isDarkMode}
      toggleTheme={() => setIsDarkMode((d) => !d)}
      openHistory={() => setShowHistory(true)}
    >
      <div className="flex flex-col h-[100dvh] w-full overflow-hidden bg-background-light dark:bg-background-dark pt-safe">
        <FreePlanBanner onNavigate={navigateTo} />
        <LifetimeSuccessModal
          isOpen={showLifetimeModal}
          planType={successPlanType}
          onClose={() => {
            setShowLifetimeModal(false);
            navigate('/inicio');
          }}
        />

        <div className="flex-1 min-h-0">
          <Routes>
            {/* Public Routes */}
            <Route path="/" element={!session ? <LandingPage onNavigate={navigateTo} /> : <Navigate to="/inicio" />} />
            <Route path="/entrar" element={!session ? <Auth mode={View.LOGIN} onAuthSuccess={() => navigate('/inicio')} onToggleMode={() => navigate('/cadastro')} onBack={() => navigate('/')} /> : <Navigate to="/inicio" />} />
            <Route path="/cadastro" element={!session ? <Auth mode={View.SIGNUP} onAuthSuccess={() => navigate('/inicio')} onToggleMode={() => navigate('/entrar')} onBack={() => navigate('/')} /> : <Navigate to="/inicio" />} />
            <Route path="/redefinir-senha" element={<Auth mode="recovery" onAuthSuccess={() => navigate('/inicio')} onToggleMode={() => navigate('/entrar')} onBack={() => navigate('/entrar')} />} />
            <Route path="/termos" element={<LegalPage doc="termos" />} />
            <Route path="/privacidade" element={<LegalPage doc="privacidade" />} />
            <Route path="/reembolso" element={<LegalPage doc="reembolso" />} />

            {/* Protected Routes */}
            <Route path="/inicio" element={<RequireAuth><Dashboard onNavigate={navigateTo} onHistory={() => setShowHistory(true)} /></RequireAuth>} />
            <Route path="/revisoes" element={<RequireAuth><ReviewList onNavigate={navigateTo} onHistory={() => setShowHistory(true)} /></RequireAuth>} />
            <Route path="/plano" element={<RequireAuth><Plan onNavigate={navigateTo} onBack={handleGoBack} onHistory={() => setShowHistory(true)} /></RequireAuth>} />
            <Route path="/desempenho" element={<RequireAuth><Analytics onNavigate={navigateTo} onHistory={() => setShowHistory(true)} /></RequireAuth>} />
            <Route path="/simulados" element={<Navigate to="/desempenho?tab=simulados" replace />} />
            <Route path="/conquistas" element={<RequireAuth><Achievements onNavigate={navigateTo} onHistory={() => setShowHistory(true)} /></RequireAuth>} />
            <Route path="/configuracoes" element={<RequireAuth><Settings onNavigate={navigateTo} isDarkMode={isDarkMode} onToggleTheme={() => setIsDarkMode((d) => !d)} onHistory={() => setShowHistory(true)} /></RequireAuth>} />
            <Route path="/assinatura" element={<RequireAuth><ManageSubscription onNavigate={navigateTo} /></RequireAuth>} />
            <Route path="/novo-tema" element={<RequireAuth><AddTheme onNavigate={navigateTo} onBack={handleGoBack} onHistory={() => setShowHistory(true)} /></RequireAuth>} />
            <Route path="/tema/:id" element={<RequireAuth><ThemeDetailsWrapper onNavigate={navigateTo} onHistory={() => setShowHistory(true)} /></RequireAuth>} />

            {/* Onboarding & Premium */}
            <Route path="/boas-vindas" element={<RequireAuth><Onboarding onNavigate={navigateTo} /></RequireAuth>} />
            <Route path="/premium" element={<RequireAuth><Premium onNavigate={navigateTo} onBack={handleGoBack} /></RequireAuth>} />

            {/* Focus Mode */}
            <Route path="/foco/:id" element={<RequireAuth><FocusModeWrapper onNavigate={navigateTo} onExit={handleGoBack} /></RequireAuth>} />
            <Route path="/foco" element={<RequireAuth><FocusModeWrapper onNavigate={navigateTo} onExit={handleGoBack} /></RequireAuth>} />

            {/* Catch All */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </div>

        <HistoryModal isOpen={showHistory} onClose={() => setShowHistory(false)} />
      </div>
    </AppShellProvider>
  );
};

const App: React.FC = () => {
  return (
    <ToastProvider>
      <NetworkProvider>
        <UserProvider>
          <PlanProvider>
            <AppContent />
          </PlanProvider>
        </UserProvider>
      </NetworkProvider>
    </ToastProvider>
  );
};

export default App;
