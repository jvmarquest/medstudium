import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { View } from '../types';
import { supabase, isLocalMode } from '../supabase';
import { useAppShell } from '../contexts/AppShellContext';
import { recordUserConsent, LEGAL_DOCS_VERSION } from '../lib/lgpd';

interface Props {
  mode: View.LOGIN | View.SIGNUP | 'recovery';
  onAuthSuccess: () => void;
  onToggleMode: () => void;
  onBack?: () => void;
}

const mapAuthError = (rawMessage?: string): { message: string; isUnconfirmed?: boolean } => {
  const msg = (rawMessage || '').toLowerCase();
  if (msg.includes('email not confirmed')) {
    return {
      message: 'Seu e-mail ainda não foi confirmado. Verifique sua caixa de entrada ou reenvie o link abaixo.',
      isUnconfirmed: true,
    };
  }
  if (msg.includes('invalid login credentials')) {
    return { message: 'E-mail ou senha inválidos.' };
  }
  if (msg.includes('user already registered')) {
    return { message: 'Este e-mail já possui uma conta cadastrada. Tente entrar ou recuperar sua senha.' };
  }
  if (msg.includes('provider is not enabled') || msg.includes('unsupported provider')) {
    return {
      message: 'Login com Google ainda não está ativado neste projeto Supabase. Use e-mail e senha ou habilite o provedor Google no painel.',
    };
  }
  if (msg.includes('rate limit') || msg.includes('too many requests')) {
    return { message: 'Muitas tentativas. Aguarde alguns instantes e tente novamente.' };
  }
  if (msg.includes('password should be at least')) {
    return { message: 'A senha precisa ter pelo menos 8 caracteres.' };
  }
  if (msg.includes('same password') || msg.includes('different from the old password')) {
    return { message: 'A nova senha precisa ser diferente da senha atual.' };
  }
  if (msg.includes('network') || msg.includes('fetch')) {
    return { message: 'Erro de conexão. Verifique sua internet e tente novamente.' };
  }
  return { message: 'Não foi possível concluir a autenticação. Verifique seus dados e tente novamente.' };
};

const getPasswordStrength = (pass: string) => {
  if (!pass) return { score: 0, label: 'Vazia', isStrongEnough: false };
  const hasLower = /[a-z]/.test(pass);
  const hasUpper = /[A-Z]/.test(pass);
  const hasDigit = /\d/.test(pass);
  const hasSymbol = /[^a-zA-Z0-9]/.test(pass);
  const classes = [hasLower, hasUpper, hasDigit, hasSymbol].filter(Boolean).length;

  if (pass.length < 8) return { score: 1, label: 'Fraca (mín. 8 caracteres)', isStrongEnough: false };
  if (classes < 2) return { score: 2, label: 'Regular (misture letras e números)', isStrongEnough: false };
  if (classes === 2 || pass.length < 10) return { score: 3, label: 'Boa', isStrongEnough: true };
  return { score: 4, label: 'Forte', isStrongEnough: true };
};

const Auth: React.FC<Props> = ({ mode, onAuthSuccess, onToggleMode, onBack }) => {
  const { isDarkMode, toggleTheme } = useAppShell();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [termsAccepted, setTermsAccepted] = useState(false);

  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [showResendButton, setShowResendButton] = useState(false);

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [verificationSent, setVerificationSent] = useState(false);
  const [forgotMode, setForgotMode] = useState(false);
  const [recoveryEmailSent, setRecoveryEmailSent] = useState(false);
  const [passwordUpdated, setPasswordUpdated] = useState(false);

  const passwordStrength = getPasswordStrength(password);
  const isRecovery = mode === 'recovery';
  const isLogin = mode === View.LOGIN && !forgotMode;
  const isSignup = mode === View.SIGNUP && !forgotMode;

  const clearFeedback = () => {
    setError(null);
    setSuccessMsg(null);
    setShowResendButton(false);
  };

  const handleSwitchTab = (target: View.LOGIN | View.SIGNUP) => {
    clearFeedback();
    setForgotMode(false);
    setRecoveryEmailSent(false);
    setVerificationSent(false);
    if (mode !== target) {
      onToggleMode();
    }
  };

  const handleResendConfirmation = async () => {
    if (!email.trim()) {
      setError('Informe seu e-mail para reenviar o link de confirmação.');
      return;
    }
    setResending(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const { error: resendError } = await supabase.auth.resend({
        type: 'signup',
        email: email.trim(),
        options: {
          emailRedirectTo: `${window.location.origin}/inicio`,
        },
      });
      if (resendError) throw resendError;
      setSuccessMsg('Novo link de confirmação enviado! Verifique sua caixa de entrada e spam.');
    } catch (err: any) {
      setError(mapAuthError(err?.message).message);
    } finally {
      setResending(false);
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) {
      setError('Informe o e-mail cadastrado na sua conta.');
      return;
    }
    setLoading(true);
    clearFeedback();
    try {
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${window.location.origin}/redefinir-senha`,
      });
      if (resetError) throw resetError;
      setRecoveryEmailSent(true);
    } catch (err: any) {
      setError(mapAuthError(err?.message).message);
    } finally {
      setLoading(false);
    }
  };

  const handleRecoverySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearFeedback();

    if (!passwordStrength.isStrongEnough) {
      setError('Use uma senha com pelo menos 8 caracteres, misturando letras e números ou símbolos.');
      return;
    }
    if (password !== confirmPassword) {
      setError('As senhas não coincidem.');
      return;
    }

    setLoading(true);
    try {
      const { error: updateError } = await supabase.auth.updateUser({ password });
      if (updateError) throw updateError;
      setPasswordUpdated(true);
      setSuccessMsg('Senha atualizada com sucesso!');
    } catch (err: any) {
      setError(mapAuthError(err?.message).message);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearFeedback();

    if (isSignup) {
      if (!fullName.trim()) {
        setError('Informe seu nome completo.');
        return;
      }
      if (!passwordStrength.isStrongEnough) {
        setError('Use uma senha com pelo menos 8 caracteres, misturando letras e números ou símbolos.');
        return;
      }
      if (password !== confirmPassword) {
        setError('As senhas não coincidem.');
        return;
      }
      if (!termsAccepted) {
        setError('Você precisa aceitar os Termos de Uso e a Política de Privacidade.');
        return;
      }
    }

    setLoading(true);
    try {
      if (isSignup) {
        const consentTimestamp = new Date().toISOString();
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/inicio`,
            data: {
              full_name: fullName.trim(),
              terms_accepted_at: consentTimestamp,
              terms_version: LEGAL_DOCS_VERSION,
              privacy_version: LEGAL_DOCS_VERSION,
            },
          },
        });
        if (signUpError) throw signUpError;

        if (data.session) {
          recordUserConsent({
            termsVersion: LEGAL_DOCS_VERSION,
            privacyVersion: LEGAL_DOCS_VERSION,
            source: 'signup',
            accepted: true,
          }).catch(() => {});
        }

        if (data.user && !data.session) {
          setVerificationSent(true);
          setLoading(false);
          return;
        }

        onAuthSuccess();
      } else {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (signInError) throw signInError;
        onAuthSuccess();
      }
    } catch (err: any) {
      const mapped = mapAuthError(err?.message);
      setError(mapped.message);
      setShowResendButton(Boolean(mapped.isUnconfirmed));
      setLoading(false);
    }
  };

  const handleLocalAdminLogin = async () => {
    setLoading(true);
    clearFeedback();
    try {
      const { error: localError } = await supabase.auth.signInWithPassword({
        email: 'admin@medstudium.local',
        password: 'admin',
      });
      if (localError) throw localError;
      onAuthSuccess();
    } catch (err: any) {
      setError(mapAuthError(err?.message).message);
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setLoading(true);
    clearFeedback();
    try {
      const { error: oauthError } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${window.location.origin}/inicio`,
        },
      });
      if (oauthError) throw oauthError;
    } catch (err: any) {
      setError(mapAuthError(err?.message).message);
      setLoading(false);
    }
  };

  const renderStrengthMeter = () => {
    if (!password) return null;
    return (
      <div className="mt-2 space-y-1">
        <div className="flex gap-1" aria-hidden="true">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className={`h-1 flex-1 rounded-full transition-colors ${
                passwordStrength.score >= i
                  ? passwordStrength.score <= 1
                    ? 'bg-red-500'
                    : passwordStrength.score === 2
                      ? 'bg-amber-500'
                      : passwordStrength.score === 3
                        ? 'bg-primary'
                        : 'bg-[#059669]'
                  : 'bg-border-light dark:bg-surface-highlight'
              }`}
            />
          ))}
        </div>
        <p className="text-xs text-ink-secondary dark:text-text-muted-dark">
          Força da senha: <strong className="text-ink dark:text-[#F5F5F7]">{passwordStrength.label}</strong>
        </p>
      </div>
    );
  };

  return (
    <div className="min-h-full w-full grid grid-cols-1 lg:grid-cols-12 bg-background-light dark:bg-background-dark text-ink dark:text-[#F5F5F7] overflow-y-auto">
      {/* PAINEL ESQUERDO (Desktop): Identidade MedCof & Benefícios Reais */}
      <aside className="hidden lg:flex lg:col-span-5 relative flex-col justify-between p-10 xl:p-12 bg-gradient-to-br from-[#111215] via-[#22070B] to-[#300809] text-[#F5F5F7] overflow-hidden border-r border-primary/20">
        <div className="absolute inset-0 bg-clinical-grid opacity-60 pointer-events-none" aria-hidden="true" />
        <div
          className="absolute -top-24 -right-24 size-72 rounded-full bg-primary/20 blur-3xl pointer-events-none"
          aria-hidden="true"
        />
        <div
          className="absolute -bottom-28 -left-20 size-72 rounded-full bg-accent/15 blur-3xl pointer-events-none"
          aria-hidden="true"
        />

        {/* Topo: Logo */}
        <div className="relative z-10 flex items-center justify-between">
          <div className="inline-flex items-center h-10">
            <img src="/logo.svg" className="h-full w-auto object-contain" alt="MedStudium" />
          </div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-[11px] font-bold uppercase tracking-wider text-[#FF5C6C]">
            <span className="size-1.5 rounded-full bg-primary" aria-hidden="true" />
            Rota 90% MG
          </span>
        </div>

        {/* Centro: Título + 3 benefícios reais */}
        <div className="relative z-10 space-y-8 my-auto py-10">
          <div className="space-y-4">
            <h2 className="font-display text-3xl xl:text-4xl font-extrabold leading-[1.12] tracking-[-0.02em] text-white">
              Sua rota estratégica rumo aos{' '}
              <span className="text-[#FF5C6C]">90%</span> na residência médica.
            </h2>
            <p className="text-sm xl:text-base text-[#B4B6C0] leading-relaxed max-w-md">
              Organize aulas, revisões e simulados em um único lugar com foco nas bancas de Minas Gerais e sincronização segura na nuvem.
            </p>
          </div>

          <div className="space-y-3.5">
            {[
              {
                icon: 'calendar_month',
                title: 'Cronograma MedCof + Prioridades MG',
                desc: 'As 407 aulas organizadas por relevância nas provas SCMBH, FELUMA e PSU-MG.',
              },
              {
                icon: 'psychology',
                title: 'Repetição Espaçada SRS Automática',
                desc: 'Revisões inteligentes ajustadas à data oficial de cada prova e ao seu desempenho.',
              },
              {
                icon: 'cloud_done',
                title: 'Nuvem Supabase & Privacidade LGPD',
                desc: 'Seu progresso salvo com segurança por conta individual, isolamento RLS e exportação livre.',
              },
            ].map((item) => (
              <div
                key={item.title}
                className="flex items-start gap-3.5 p-4 rounded-2xl bg-white/5 border border-white/10 backdrop-blur-sm"
              >
                <span className="size-10 rounded-xl bg-primary/20 border border-primary/30 text-[#FF5C6C] flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                    {item.icon}
                  </span>
                </span>
                <div className="space-y-0.5 min-w-0">
                  <h3 className="font-display text-sm font-bold text-white">{item.title}</h3>
                  <p className="text-xs text-[#B4B6C0] leading-relaxed">{item.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Rodapé de segurança */}
        <div className="relative z-10 flex items-center justify-between gap-4 pt-6 border-t border-white/10 text-xs text-[#8E919E]">
          <span className="inline-flex items-center gap-1.5">
            <span className="material-symbols-outlined text-[16px] text-[#34D399]" aria-hidden="true">
              verified_user
            </span>
            Autenticação criptografada via Supabase Auth
          </span>
          <div className="flex items-center gap-3">
            <Link to="/termos" className="hover:text-white transition-colors">Termos</Link>
            <Link to="/privacidade" className="hover:text-white transition-colors">LGPD</Link>
          </div>
        </div>
      </aside>

      {/* PAINEL DIREITO: Barra superior limpa + Card de Autenticação */}
      <div className="lg:col-span-7 flex flex-col min-h-full bg-background-light dark:bg-background-dark bg-clinical-grid">
        {/* Barra superior */}
        <header className="flex items-center justify-between px-4 sm:px-8 h-16 shrink-0 border-b border-border-light/70 dark:border-border-dark bg-surface-light/80 dark:bg-background-dark/80 backdrop-blur-xl">
          <div className="flex items-center gap-3">
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                aria-label="Voltar"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-ink dark:text-[#F5F5F7] hover:bg-surface-subtle dark:hover:bg-surface-highlight transition-colors text-xs font-bold"
              >
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  arrow_back
                </span>
                <span className="hidden sm:inline">Voltar</span>
              </button>
            )}
            <span className="lg:hidden inline-flex items-center h-8 px-2 py-1 rounded-xl bg-[#1C1D21] dark:bg-transparent dark:px-0 dark:py-0">
              <img src="/logo.svg" className="h-full w-auto object-contain" alt="MedStudium" />
            </span>
          </div>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDarkMode ? 'Ativar modo claro' : 'Ativar modo escuro'}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-border-light dark:border-border-dark bg-surface-subtle/70 dark:bg-card-dark hover:border-primary/40 text-xs font-bold text-ink-secondary dark:text-text-secondary hover:text-ink dark:hover:text-[#F5F5F7] transition-colors"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              {isDarkMode ? 'light_mode' : 'dark_mode'}
            </span>
            <span className="hidden sm:inline">{isDarkMode ? 'Modo Claro' : 'Modo Escuro'}</span>
          </button>
        </header>

        {/* Conteúdo centralizado */}
        <main className="flex-1 flex items-center justify-center p-4 sm:p-8 lg:p-10">
          <div className="w-full max-w-[480px] bg-surface-light dark:bg-card-dark border border-border-light dark:border-border-dark rounded-3xl p-6 sm:p-8 shadow-xl dark:shadow-card-dark">
            {/* Abas pill Entrar | Criar Conta */}
            {!isRecovery && !forgotMode && !verificationSent && (
              <div
                role="tablist"
                aria-label="Modo de autenticação"
                className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-surface-subtle dark:bg-surface-dark border border-border-light/70 dark:border-border-dark mb-6"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={isLogin}
                  onClick={() => handleSwitchTab(View.LOGIN)}
                  className={`py-2.5 rounded-xl font-display text-sm font-bold transition-all ${
                    isLogin
                      ? 'bg-primary text-white shadow-glow-primary'
                      : 'text-ink-secondary dark:text-text-secondary hover:text-ink dark:hover:text-[#F5F5F7]'
                  }`}
                >
                  Entrar
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={isSignup}
                  onClick={() => handleSwitchTab(View.SIGNUP)}
                  className={`py-2.5 rounded-xl font-display text-sm font-bold transition-all ${
                    isSignup
                      ? 'bg-primary text-white shadow-glow-primary'
                      : 'text-ink-secondary dark:text-text-secondary hover:text-ink dark:hover:text-[#F5F5F7]'
                  }`}
                >
                  Criar Conta
                </button>
              </div>
            )}

            {/* Título & subtítulo */}
            <div className="flex flex-col items-center text-center pb-5">
              <h1 className="font-display text-2xl sm:text-[28px] font-extrabold tracking-[-0.02em] leading-tight">
                {passwordUpdated
                  ? 'Senha redefinida!'
                  : isRecovery
                    ? 'Definir nova senha'
                    : recoveryEmailSent
                      ? 'Link enviado!'
                      : forgotMode
                        ? 'Recuperar senha'
                        : verificationSent
                          ? 'Confirme seu e-mail'
                          : isLogin
                            ? 'Bem-vindo(a) de volta'
                            : 'Crie sua conta grátis'}
              </h1>
              <p className="text-ink-secondary dark:text-text-muted-dark text-sm pt-2 max-w-sm leading-relaxed">
                {passwordUpdated
                  ? 'Sua nova senha já está ativa. Acesse sua conta para continuar estudando.'
                  : isRecovery
                    ? 'Escolha uma nova senha forte para proteger sua conta MedStudium.'
                    : recoveryEmailSent
                      ? `Enviamos instruções de redefinição para ${email}. Verifique sua caixa de entrada e spam.`
                      : forgotMode
                        ? 'Informe o e-mail da sua conta e enviaremos um link seguro para criar uma nova senha.'
                        : verificationSent
                          ? `Enviamos um link de confirmação para ${email}. Clique no link para ativar seu acesso.`
                          : isLogin
                            ? 'Entre para sincronizar seu cronograma, revisões e simulados.'
                            : 'Comece do zero com acompanhamento completo rumo aos 90%.'}
              </p>
            </div>

            {/* Alertas globais */}
            {error && (
              <div
                role="alert"
                className="mb-4 p-3.5 rounded-xl bg-[#FEF2F2] text-[#B91C1C] text-xs sm:text-sm font-medium border border-primary/30 dark:bg-[#2D1216] dark:text-[#FCA5A5] dark:border-primary/40 space-y-2.5"
              >
                <div className="flex items-start gap-2">
                  <span className="material-symbols-outlined text-[18px] shrink-0 mt-0.5" aria-hidden="true">
                    error
                  </span>
                  <span className="leading-snug">{error}</span>
                </div>
                {showResendButton && (
                  <button
                    type="button"
                    onClick={handleResendConfirmation}
                    disabled={resending}
                    className="w-full py-2 px-3 rounded-lg bg-primary hover:bg-primary-dark text-white text-xs font-bold transition-colors disabled:opacity-60"
                  >
                    {resending ? 'Reenviando...' : 'Reenviar e-mail de confirmação'}
                  </button>
                )}
              </div>
            )}

            {successMsg && (
              <div
                role="status"
                className="mb-4 p-3.5 rounded-xl bg-[#ECFDF5] text-[#047857] text-xs sm:text-sm font-medium border border-[#059669]/30 dark:bg-[#0B2922] dark:text-[#34D399] flex items-start gap-2"
              >
                <span className="material-symbols-outlined text-[18px] shrink-0 mt-0.5" aria-hidden="true">
                  check_circle
                </span>
                <span className="leading-snug">{successMsg}</span>
              </div>
            )}

            {/* FLUXO 1: Confirmação de e-mail enviada (Cadastro) */}
            {verificationSent ? (
              <div className="flex flex-col gap-4 mt-2">
                <div className="flex justify-center my-3">
                  <div className="bg-[#FFF1F2] dark:bg-[#300809] border border-primary/25 p-5 rounded-full">
                    <span className="material-symbols-outlined text-primary-dark dark:text-primary-light text-5xl" aria-hidden="true">
                      mark_email_read
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleResendConfirmation}
                  disabled={resending}
                  className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl h-12 px-5 bg-surface-subtle dark:bg-surface-highlight border border-border-light dark:border-border-dark hover:border-primary/40 text-ink dark:text-[#F5F5F7] text-sm font-bold transition-colors disabled:opacity-60"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">forward_to_inbox</span>
                  {resending ? 'Reenviando link...' : 'Reenviar link de confirmação'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setVerificationSent(false);
                    clearFeedback();
                    onToggleMode();
                  }}
                  className="flex w-full cursor-pointer items-center justify-center rounded-xl h-12 px-5 bg-primary hover:bg-primary-dark text-white font-display text-sm font-bold transition-colors shadow-glow-primary"
                >
                  Voltar para Entrar
                </button>
              </div>
            ) : /* FLUXO 2: Senha redefinida com sucesso */ passwordUpdated ? (
              <button
                type="button"
                onClick={onAuthSuccess}
                className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl h-12 px-5 bg-primary hover:bg-primary-dark text-white font-display text-sm font-bold transition-colors shadow-glow-primary mt-2"
              >
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">arrow_forward</span>
                Ir para o MedStudium
              </button>
            ) : /* FLUXO 3: Redefinição de senha (recovery) */ isRecovery ? (
              <form className="flex flex-col gap-4" onSubmit={handleRecoverySubmit}>
                <label className="flex flex-col w-full">
                  <span className="text-xs font-bold uppercase tracking-wider text-ink-secondary dark:text-text-muted-dark pb-1.5">
                    Nova Senha
                  </span>
                  <div className="flex w-full items-stretch rounded-xl overflow-hidden border border-border-light dark:border-border-dark bg-surface-subtle/50 dark:bg-surface-dark focus-within:border-primary focus-within:ring-1 focus-within:ring-primary transition-all">
                    <input
                      className="flex-1 min-w-0 bg-transparent border-0 focus:ring-0 h-12 px-4 text-sm text-ink dark:text-[#F5F5F7] placeholder:text-ink-secondary/60"
                      placeholder="Mínimo de 8 caracteres"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((s) => !s)}
                      aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                      className="px-3.5 text-ink-secondary dark:text-text-muted-dark hover:text-primary-dark dark:hover:text-primary-light"
                    >
                      <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                        {showPassword ? 'visibility_off' : 'visibility'}
                      </span>
                    </button>
                  </div>
                  {renderStrengthMeter()}
                </label>

                <label className="flex flex-col w-full">
                  <span className="text-xs font-bold uppercase tracking-wider text-ink-secondary dark:text-text-muted-dark pb-1.5">
                    Confirmar Nova Senha
                  </span>
                  <div className="flex w-full items-stretch rounded-xl overflow-hidden border border-border-light dark:border-border-dark bg-surface-subtle/50 dark:bg-surface-dark focus-within:border-primary focus-within:ring-1 focus-within:ring-primary transition-all">
                    <input
                      className="flex-1 min-w-0 bg-transparent border-0 focus:ring-0 h-12 px-4 text-sm text-ink dark:text-[#F5F5F7] placeholder:text-ink-secondary/60"
                      placeholder="Repita a nova senha"
                      type={showConfirmPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword((s) => !s)}
                      aria-label={showConfirmPassword ? 'Ocultar confirmação' : 'Mostrar confirmação'}
                      className="px-3.5 text-ink-secondary dark:text-text-muted-dark hover:text-primary-dark dark:hover:text-primary-light"
                    >
                      <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                        {showConfirmPassword ? 'visibility_off' : 'visibility'}
                      </span>
                    </button>
                  </div>
                </label>

                <button
                  type="submit"
                  disabled={loading}
                  className="flex w-full cursor-pointer items-center justify-center rounded-xl h-12 px-5 bg-primary hover:bg-primary-dark text-white font-display text-sm font-bold transition-all shadow-glow-primary mt-2 disabled:opacity-60"
                >
                  {loading ? 'Salvando...' : 'Salvar Nova Senha'}
                </button>
              </form>
            ) : /* FLUXO 4: Esqueci minha senha */ forgotMode ? (
              recoveryEmailSent ? (
                <div className="flex flex-col gap-4 mt-2">
                  <div className="flex justify-center my-3">
                    <div className="bg-[#ECFDF5] dark:bg-[#0B2922] border border-[#059669]/30 p-5 rounded-full">
                      <span className="material-symbols-outlined text-[#047857] dark:text-[#34D399] text-5xl" aria-hidden="true">
                        mark_email_unread
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setForgotMode(false);
                      setRecoveryEmailSent(false);
                      clearFeedback();
                    }}
                    className="flex w-full cursor-pointer items-center justify-center rounded-xl h-12 px-5 bg-primary hover:bg-primary-dark text-white font-display text-sm font-bold transition-colors shadow-glow-primary"
                  >
                    Voltar para Entrar
                  </button>
                </div>
              ) : (
                <form className="flex flex-col gap-4" onSubmit={handleForgotSubmit}>
                  <label className="flex flex-col w-full">
                    <span className="text-xs font-bold uppercase tracking-wider text-ink-secondary dark:text-text-muted-dark pb-1.5">
                      E-mail cadastrado
                    </span>
                    <div className="flex w-full items-stretch rounded-xl overflow-hidden border border-border-light dark:border-border-dark bg-surface-subtle/50 dark:bg-surface-dark focus-within:border-primary focus-within:ring-1 focus-within:ring-primary transition-all">
                      <input
                        className="flex-1 min-w-0 bg-transparent border-0 focus:ring-0 h-12 px-4 text-sm text-ink dark:text-[#F5F5F7] placeholder:text-ink-secondary/60"
                        placeholder="seu@email.com"
                        type="email"
                        autoComplete="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        required
                      />
                      <span className="flex items-center pr-3.5 text-ink-secondary dark:text-text-muted-dark" aria-hidden="true">
                        <span className="material-symbols-outlined text-[20px]">mail</span>
                      </span>
                    </div>
                  </label>

                  <button
                    type="submit"
                    disabled={loading}
                    className="flex w-full cursor-pointer items-center justify-center rounded-xl h-12 px-5 bg-primary hover:bg-primary-dark text-white font-display text-sm font-bold transition-all shadow-glow-primary mt-1 disabled:opacity-60"
                  >
                    {loading ? 'Enviando...' : 'Enviar link de recuperação'}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setForgotMode(false);
                      clearFeedback();
                    }}
                    className="text-xs font-bold text-ink-secondary dark:text-text-secondary hover:text-primary-dark dark:hover:text-primary-light py-1"
                  >
                    Voltar para Entrar
                  </button>
                </form>
              )
            ) : (
              /* FLUXO 5: Login & Cadastro */
              <>
                {isLocalMode && (
                  <div className="mb-5 p-4 rounded-xl bg-[#FFFBEB] dark:bg-[#2D2008] border border-[#B45309]/30 dark:border-[#FBBF24]/30 flex flex-col gap-3">
                    <div className="flex items-start gap-2.5">
                      <span className="material-symbols-outlined text-[#B45309] dark:text-[#FBBF24] text-xl shrink-0 mt-0.5" aria-hidden="true">
                        admin_panel_settings
                      </span>
                      <p className="text-xs text-[#92400E] dark:text-[#FDE68A] leading-snug">
                        <strong>Modo Local Admin ativo</strong> — dados salvos localmente neste navegador.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleLocalAdminLogin}
                      disabled={loading}
                      className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl h-11 px-4 bg-primary hover:bg-primary-dark text-white text-sm font-bold transition-colors shadow-glow-primary disabled:opacity-60"
                    >
                      <span className="material-symbols-outlined text-[18px]" aria-hidden="true">login</span>
                      <span>Entrar como Admin (Modo Local)</span>
                    </button>
                  </div>
                )}

                <form className="flex flex-col gap-4" onSubmit={handleSubmit}>
                  {isSignup && (
                    <label className="flex flex-col w-full">
                      <span className="text-xs font-bold uppercase tracking-wider text-ink-secondary dark:text-text-muted-dark pb-1.5">
                        Nome Completo
                      </span>
                      <div className="flex w-full items-stretch rounded-xl overflow-hidden border border-border-light dark:border-border-dark bg-surface-subtle/50 dark:bg-surface-dark focus-within:border-primary focus-within:ring-1 focus-within:ring-primary transition-all">
                        <input
                          className="flex-1 min-w-0 bg-transparent border-0 focus:ring-0 h-12 px-4 text-sm text-ink dark:text-[#F5F5F7] placeholder:text-ink-secondary/60"
                          placeholder="Dr.(a) João Silva"
                          autoComplete="name"
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          required={isSignup}
                        />
                        <span className="flex items-center pr-3.5 text-ink-secondary dark:text-text-muted-dark" aria-hidden="true">
                          <span className="material-symbols-outlined text-[20px]">person</span>
                        </span>
                      </div>
                    </label>
                  )}

                  <label className="flex flex-col w-full">
                    <span className="text-xs font-bold uppercase tracking-wider text-ink-secondary dark:text-text-muted-dark pb-1.5">
                      E-mail
                    </span>
                    <div className="flex w-full items-stretch rounded-xl overflow-hidden border border-border-light dark:border-border-dark bg-surface-subtle/50 dark:bg-surface-dark focus-within:border-primary focus-within:ring-1 focus-within:ring-primary transition-all">
                      <input
                        className="flex-1 min-w-0 bg-transparent border-0 focus:ring-0 h-12 px-4 text-sm text-ink dark:text-[#F5F5F7] placeholder:text-ink-secondary/60"
                        placeholder="seu@email.com"
                        type="email"
                        autoComplete="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        required
                      />
                      <span className="flex items-center pr-3.5 text-ink-secondary dark:text-text-muted-dark" aria-hidden="true">
                        <span className="material-symbols-outlined text-[20px]">mail</span>
                      </span>
                    </div>
                  </label>

                  <label className="flex flex-col w-full">
                    <div className="flex items-center justify-between pb-1.5">
                      <span className="text-xs font-bold uppercase tracking-wider text-ink-secondary dark:text-text-muted-dark">
                        Senha
                      </span>
                      {isLogin && (
                        <button
                          type="button"
                          onClick={() => {
                            clearFeedback();
                            setForgotMode(true);
                          }}
                          className="text-xs font-bold text-primary-dark dark:text-primary-light hover:underline"
                        >
                          Esqueci minha senha?
                        </button>
                      )}
                    </div>
                    <div className="flex w-full items-stretch rounded-xl overflow-hidden border border-border-light dark:border-border-dark bg-surface-subtle/50 dark:bg-surface-dark focus-within:border-primary focus-within:ring-1 focus-within:ring-primary transition-all">
                      <input
                        className="flex-1 min-w-0 bg-transparent border-0 focus:ring-0 h-12 px-4 text-sm text-ink dark:text-[#F5F5F7] placeholder:text-ink-secondary/60"
                        placeholder="••••••••"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete={isLogin ? 'current-password' : 'new-password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((s) => !s)}
                        aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                        className="px-3.5 text-ink-secondary dark:text-text-muted-dark hover:text-primary-dark dark:hover:text-primary-light"
                      >
                        <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                          {showPassword ? 'visibility_off' : 'visibility'}
                        </span>
                      </button>
                    </div>
                    {isSignup && renderStrengthMeter()}
                  </label>

                  {isSignup && (
                    <label className="flex flex-col w-full">
                      <span className="text-xs font-bold uppercase tracking-wider text-ink-secondary dark:text-text-muted-dark pb-1.5">
                        Confirmar Senha
                      </span>
                      <div className="flex w-full items-stretch rounded-xl overflow-hidden border border-border-light dark:border-border-dark bg-surface-subtle/50 dark:bg-surface-dark focus-within:border-primary focus-within:ring-1 focus-within:ring-primary transition-all">
                        <input
                          className="flex-1 min-w-0 bg-transparent border-0 focus:ring-0 h-12 px-4 text-sm text-ink dark:text-[#F5F5F7] placeholder:text-ink-secondary/60"
                          placeholder="••••••••"
                          type={showConfirmPassword ? 'text' : 'password'}
                          autoComplete="new-password"
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          required
                        />
                        <button
                          type="button"
                          onClick={() => setShowConfirmPassword((s) => !s)}
                          aria-label={showConfirmPassword ? 'Ocultar confirmação de senha' : 'Mostrar confirmação de senha'}
                          className="px-3.5 text-ink-secondary dark:text-text-muted-dark hover:text-primary-dark dark:hover:text-primary-light"
                        >
                          <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                            {showConfirmPassword ? 'visibility_off' : 'visibility'}
                          </span>
                        </button>
                      </div>
                    </label>
                  )}

                  {isSignup && (
                    <label className="flex items-start gap-2.5 pt-1 cursor-pointer">
                      <div className="relative flex items-center pt-0.5">
                        <input
                          className="peer h-4 w-4 cursor-pointer appearance-none rounded border border-border-light dark:border-border-dark-strong bg-surface-subtle dark:bg-surface-dark transition-all checked:border-primary checked:bg-primary hover:border-primary"
                          type="checkbox"
                          checked={termsAccepted}
                          onChange={(e) => setTermsAccepted(e.target.checked)}
                        />
                        <span
                          className="material-symbols-outlined absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pt-0.5 text-white opacity-0 peer-checked:opacity-100 pointer-events-none text-[14px]"
                          aria-hidden="true"
                        >
                          check
                        </span>
                      </div>
                      <span className="text-ink-secondary dark:text-text-secondary text-xs leading-relaxed flex-1">
                        Li e concordo com os{' '}
                        <Link className="text-primary-dark dark:text-primary-light hover:underline font-semibold" to="/termos">
                          Termos de Uso
                        </Link>{' '}
                        e a{' '}
                        <Link className="text-primary-dark dark:text-primary-light hover:underline font-semibold" to="/privacidade">
                          Política de Privacidade (LGPD)
                        </Link>
                        .
                      </span>
                    </label>
                  )}

                  <button
                    type="submit"
                    disabled={loading}
                    className="flex w-full cursor-pointer items-center justify-center rounded-xl h-12 px-5 bg-primary hover:bg-primary-dark text-white font-display text-sm font-bold transition-all shadow-glow-primary mt-1 disabled:opacity-60"
                  >
                    {loading ? 'Carregando...' : isLogin ? 'Entrar na Conta' : 'Criar Conta Grátis'}
                  </button>

                  <div className="relative flex py-1.5 items-center">
                    <div className="flex-grow border-t border-border-light dark:border-border-dark" />
                    <span className="flex-shrink-0 mx-3 text-ink-secondary dark:text-text-muted-dark text-xs font-medium">
                      Ou {isLogin ? 'entre' : 'cadastre-se'} com
                    </span>
                    <div className="flex-grow border-t border-border-light dark:border-border-dark" />
                  </div>

                  <button
                    type="button"
                    onClick={handleGoogleLogin}
                    disabled={loading}
                    className="flex w-full cursor-pointer items-center justify-center gap-3 rounded-xl h-12 px-5 bg-surface-light dark:bg-surface-dark border border-border-light dark:border-border-dark text-ink dark:text-[#F5F5F7] text-sm font-bold hover:bg-surface-subtle dark:hover:bg-surface-highlight transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
                  >
                    <svg fill="none" height="18" viewBox="0 0 24 24" width="18" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                      <path d="M23.766 12.2764C23.766 11.4607 23.6999 10.6406 23.5588 9.83807H12.24V14.4591H18.7217C18.4528 15.9494 17.5885 17.2678 16.323 18.1056V21.1039H20.19C22.4608 19.0139 23.766 15.9274 23.766 12.2764Z" fill="#4285F4" />
                      <path d="M12.2401 24.0008C15.4766 24.0008 18.2059 22.9382 20.1945 21.1039L16.3275 18.1055C15.2517 18.8375 13.8627 19.252 12.2445 19.252C9.11388 19.252 6.45946 17.1399 5.50705 14.3003H1.5166V17.3912C3.55371 21.4434 7.7029 24.0008 12.2401 24.0008Z" fill="#34A853" />
                      <path d="M5.50253 14.3003C5.00236 12.8199 5.00236 11.1799 5.50253 9.69951V6.60861H1.51649C-0.18551 10.0056 -0.18551 13.9945 1.51649 17.3915L5.50253 14.3003Z" fill="#FBBC05" />
                      <path d="M12.2401 4.74966C13.9509 4.7232 15.6044 5.36697 16.8434 6.54867L20.2695 3.12262C18.1001 1.0855 15.2208 -0.034466 12.2401 0.000808666C7.7029 0.000808666 3.55371 2.55822 1.5166 6.60861L5.50264 9.69951C6.45064 6.86248 9.10947 4.74966 12.2401 4.74966Z" fill="#EA4335" />
                    </svg>
                    <span>Continuar com Google</span>
                  </button>

                  <p className="text-[11px] text-center text-ink-secondary dark:text-text-muted-dark leading-relaxed pt-1">
                    Ao continuar com Google, você declara ciência dos{' '}
                    <Link to="/termos" className="text-primary-dark dark:text-primary-light hover:underline">Termos de Uso</Link> e da{' '}
                    <Link to="/privacidade" className="text-primary-dark dark:text-primary-light hover:underline">Política de Privacidade</Link>.
                    Plataforma exclusivamente educacional.
                  </p>
                </form>
              </>
            )}
          </div>
        </main>
      </div>
    </div>
  );
};

export default Auth;
