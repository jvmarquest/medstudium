import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { View } from '../types';
import { supabase, isLocalMode } from '../supabase';
import { PageLayout } from '../components/PageLayout';
import { recordUserConsent, LEGAL_DOCS_VERSION } from '../lib/lgpd';

interface Props {
  mode: View.LOGIN | View.SIGNUP;
  onAuthSuccess: () => void;
  onToggleMode: () => void;
  onBack?: () => void;
}

const mapAuthError = (rawMessage?: string): string => {
  const msg = (rawMessage || '').toLowerCase();
  if (msg.includes('invalid login credentials')) return 'E-mail ou senha inválidos.';
  if (msg.includes('user already registered')) return 'Este e-mail já possui uma conta cadastrada.';
  if (msg.includes('email not confirmed')) return 'Confirme seu e-mail antes de entrar.';
  if (msg.includes('rate limit') || msg.includes('too many requests')) return 'Muitas tentativas. Aguarde alguns instantes e tente novamente.';
  if (msg.includes('password should be at least')) return 'A senha precisa ter pelo menos 8 caracteres.';
  if (msg.includes('network') || msg.includes('fetch')) return 'Erro de conexão. Verifique sua internet e tente novamente.';
  return 'Não foi possível concluir a autenticação. Verifique seus dados e tente novamente.';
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
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [verificationSent, setVerificationSent] = useState(false);

  const passwordStrength = getPasswordStrength(password);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    if (mode === View.SIGNUP) {
      if (!fullName.trim()) {
        setError('Informe seu nome completo.');
        setLoading(false);
        return;
      }
      if (!passwordStrength.isStrongEnough) {
        setError('Use uma senha com pelo menos 8 caracteres, misturando letras e números ou símbolos.');
        setLoading(false);
        return;
      }
      if (password !== confirmPassword) {
        setError('As senhas não coincidem.');
        setLoading(false);
        return;
      }
      if (!termsAccepted) {
        setError('Você precisa aceitar os Termos de Uso e a Política de Privacidade.');
        setLoading(false);
        return;
      }
    }

    try {
      if (mode === View.SIGNUP) {
        const consentTimestamp = new Date().toISOString();
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: {
              full_name: fullName.trim(),
              terms_accepted_at: consentTimestamp,
              terms_version: LEGAL_DOCS_VERSION,
              privacy_version: LEGAL_DOCS_VERSION,
            },
          },
        });
        if (signUpError) throw signUpError;

        // Registrar evidência LGPD (falha graciosa se offline ou aguardando confirmação de e-mail)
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
      setError(mapAuthError(err?.message));
      setLoading(false);
    }
  };

  const handleLocalAdminLogin = async () => {
    setLoading(true);
    setError(null);
    try {
      const { error: localError } = await supabase.auth.signInWithPassword({
        email: 'admin@medstudium.local',
        password: 'admin',
      });
      if (localError) throw localError;
      onAuthSuccess();
    } catch (err: any) {
      setError(mapAuthError(err?.message));
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setLoading(true);
    setError(null);
    try {
      const { error: oauthError } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: window.location.origin,
        },
      });
      if (oauthError) throw oauthError;
    } catch (err: any) {
      setError(mapAuthError(err?.message));
      setLoading(false);
    }
  };

  const header = (
    <div className="flex items-center justify-between px-4 bg-surface-light/85 dark:bg-background-dark/85 backdrop-blur-xl relative h-16 lg:h-20 shrink-0 border-b border-border-light dark:border-border-dark">
      <div className="relative z-10 w-12">
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            aria-label="Voltar"
            className="flex size-11 shrink-0 items-center justify-center rounded-full text-ink dark:text-[#F5F5F7] hover:bg-surface-subtle dark:hover:bg-surface-highlight transition-colors"
          >
            <span className="material-symbols-outlined text-2xl" aria-hidden="true">arrow_back</span>
          </button>
        )}
      </div>

      <div className="absolute inset-y-0 left-1/2 -translate-x-1/2 flex items-center justify-center z-20 pointer-events-none">
        <span className="inline-flex items-center h-9 sm:h-10 px-2.5 py-1.5 rounded-xl bg-[#1C1D21] dark:bg-transparent dark:px-0 dark:py-0">
          <img src="/logo.svg" className="h-full w-auto object-contain" alt="MedStudium" />
        </span>
      </div>

      <div className="w-12" aria-hidden="true" />
    </div>
  );

  return (
    <PageLayout header={header}>
      <div className="flex flex-col min-h-full bg-background-light dark:bg-background-dark bg-clinical-grid text-ink dark:text-[#F5F5F7] px-4 py-8 sm:py-12">
        <div className="flex flex-col flex-1 w-full max-w-[460px] mx-auto bg-surface-light dark:bg-card-dark border border-border-light dark:border-border-dark rounded-3xl p-6 sm:p-8 shadow-xl dark:shadow-card-dark my-auto">
          <div className="flex flex-col items-center pb-6">
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-[-0.02em] leading-tight text-center">
              {verificationSent
                ? 'Verifique seu email'
                : mode === View.LOGIN
                  ? 'Bem-vindo(a)'
                  : 'Crie sua conta'}
            </h1>
            <p className="text-slate-500 dark:text-slate-400 text-base font-normal leading-normal pt-2 text-center max-w-xs">
              {verificationSent
                ? `Enviamos um link de confirmação para ${email}. Verifique sua caixa de entrada para ativar sua conta.`
                : mode === View.LOGIN
                  ? 'Continue sua jornada de estudos.'
                  : 'Organize seus estudos e revisões rumo à residência médica.'}
            </p>
          </div>

          {verificationSent ? (
            <div className="flex flex-col gap-5 mt-4">
              <div className="flex justify-center my-4">
                <div className="bg-primary/10 dark:bg-primary-light/10 p-6 rounded-full">
                  <span className="material-symbols-outlined text-primary-dark dark:text-primary-light text-6xl" aria-hidden="true">mark_email_read</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setVerificationSent(false);
                  onToggleMode();
                }}
                className="flex w-full cursor-pointer items-center justify-center rounded-xl h-12 px-5 bg-primary hover:bg-primary-dark text-white text-base font-bold transition-colors shadow-glow-primary"
              >
                Voltar para Login
              </button>
            </div>
          ) : (
            <>
              {isLocalMode && (
                <div className="mb-6 p-4 rounded-xl bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-700/50 flex flex-col gap-3">
                  <div className="flex items-start gap-2.5">
                    <span className="material-symbols-outlined text-amber-600 dark:text-amber-400 text-xl shrink-0 mt-0.5" aria-hidden="true">
                      admin_panel_settings
                    </span>
                    <p className="text-sm text-amber-900 dark:text-amber-100 leading-snug">
                      <strong>Modo Local Admin ativo</strong> — Supabase desconectado. Os dados ficam salvos localmente neste navegador.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleLocalAdminLogin}
                    disabled={loading}
                    className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl h-12 px-5 bg-primary hover:bg-primary-dark text-white text-base font-bold transition-colors shadow-glow-primary disabled:opacity-70"
                  >
                    <span className="material-symbols-outlined text-xl" aria-hidden="true">login</span>
                    <span>Entrar como Admin (Modo Local)</span>
                  </button>
                </div>
              )}

              {error && (
                <div
                  role="alert"
                  className="mb-4 p-3 rounded-lg bg-red-50 text-red-700 text-sm font-medium border border-red-200 dark:bg-red-900/20 dark:text-red-300 dark:border-red-900/40"
                >
                  {error}
                </div>
              )}

              <form className="flex flex-col gap-5" onSubmit={handleSubmit}>
                {mode === View.SIGNUP && (
                  <label className="flex flex-col w-full">
                    <span className="text-sm font-medium leading-normal pb-2">Nome Completo</span>
                    <div className="flex w-full items-stretch rounded-xl overflow-hidden shadow-sm transition-all focus-within:ring-2 focus-within:ring-primary/50">
                      <input
                        className="flex w-full min-w-0 flex-1 border border-slate-200 dark:border-slate-700 bg-white dark:bg-surface-dark focus:outline-0 focus:border-primary h-14 px-[15px] rounded-l-xl border-r-0 text-base"
                        placeholder="Dr.(a) João Silva"
                        autoComplete="name"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        required={mode === View.SIGNUP}
                      />
                      <div className="flex border border-slate-200 dark:border-slate-700 border-l-0 bg-white dark:bg-surface-dark items-center justify-center pr-[15px] rounded-r-xl">
                        <span className="material-symbols-outlined text-slate-400 dark:text-slate-500 text-2xl" aria-hidden="true">person</span>
                      </div>
                    </div>
                  </label>
                )}

                <label className="flex flex-col w-full">
                  <span className="text-sm font-medium leading-normal pb-2">E-mail</span>
                  <div className="flex w-full items-stretch rounded-xl overflow-hidden shadow-sm transition-all focus-within:ring-2 focus-within:ring-primary/50">
                    <input
                      className="flex w-full min-w-0 flex-1 border border-slate-200 dark:border-slate-700 bg-white dark:bg-surface-dark focus:outline-0 focus:border-primary h-14 px-[15px] rounded-l-xl border-r-0 text-base"
                      placeholder="Informe seu email"
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                    />
                    <div className="flex border border-slate-200 dark:border-slate-700 border-l-0 bg-white dark:bg-surface-dark items-center justify-center pr-[15px] rounded-r-xl">
                      <span className="material-symbols-outlined text-slate-400 dark:text-slate-500 text-2xl" aria-hidden="true">mail</span>
                    </div>
                  </div>
                </label>

                <label className="flex flex-col w-full">
                  <span className="text-sm font-medium leading-normal pb-2">Senha</span>
                  <div className="flex w-full items-stretch rounded-xl overflow-hidden shadow-sm transition-all focus-within:ring-2 focus-within:ring-primary/50">
                    <input
                      className="flex w-full min-w-0 flex-1 border border-slate-200 dark:border-slate-700 bg-white dark:bg-surface-dark focus:outline-0 focus:border-primary h-14 px-[15px] rounded-l-xl border-r-0 text-base"
                      placeholder="••••••••"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete={mode === View.LOGIN ? 'current-password' : 'new-password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                      className="flex border border-border-light dark:border-border-dark border-l-0 bg-surface-subtle/60 dark:bg-surface-dark items-center justify-center pr-[15px] rounded-r-xl cursor-pointer hover:text-primary-dark dark:hover:text-primary-light"
                    >
                      <span className="material-symbols-outlined text-slate-400 dark:text-slate-500 text-2xl" aria-hidden="true">
                        {showPassword ? 'visibility_off' : 'visibility'}
                      </span>
                    </button>
                  </div>
                  {mode === View.SIGNUP && password && (
                    <>
                      <div className="flex gap-1 mt-2" aria-hidden="true">
                        {[1, 2, 3, 4].map((i) => (
                          <div
                            key={i}
                            className={`h-1 flex-1 rounded-full ${
                              passwordStrength.score >= i
                                ? passwordStrength.score <= 1
                                  ? 'bg-red-500'
                                  : passwordStrength.score === 2
                                    ? 'bg-amber-500'
                                    : passwordStrength.score === 3
                                      ? 'bg-primary'
                                      : 'bg-emerald-500'
                                : 'bg-slate-200 dark:bg-slate-700'
                            }`}
                          />
                        ))}
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                        Força da senha: {passwordStrength.label}
                      </p>
                    </>
                  )}
                </label>

                {mode === View.SIGNUP && (
                  <label className="flex flex-col w-full">
                    <span className="text-sm font-medium leading-normal pb-2">Confirmar Senha</span>
                    <div className="flex w-full items-stretch rounded-xl overflow-hidden shadow-sm transition-all focus-within:ring-2 focus-within:ring-primary/50">
                      <input
                        className="flex w-full min-w-0 flex-1 border border-slate-200 dark:border-slate-700 bg-white dark:bg-surface-dark focus:outline-0 focus:border-primary h-14 px-[15px] rounded-l-xl border-r-0 text-base"
                        placeholder="••••••••"
                        type={showConfirmPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                        aria-label={showConfirmPassword ? 'Ocultar confirmação de senha' : 'Mostrar confirmação de senha'}
                        className="flex border border-border-light dark:border-border-dark border-l-0 bg-surface-subtle/60 dark:bg-surface-dark items-center justify-center pr-[15px] rounded-r-xl cursor-pointer hover:text-primary-dark dark:hover:text-primary-light"
                      >
                        <span className="material-symbols-outlined text-slate-400 dark:text-slate-500 text-2xl" aria-hidden="true">
                          {showConfirmPassword ? 'visibility_off' : 'visibility'}
                        </span>
                      </button>
                    </div>
                  </label>
                )}

                {mode === View.SIGNUP && (
                  <label className="flex items-start gap-3 mt-1 cursor-pointer group">
                    <div className="relative flex items-center pt-0.5">
                      <input
                        className="peer h-5 w-5 cursor-pointer appearance-none rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-surface-dark transition-all checked:border-primary checked:bg-primary hover:border-primary"
                        type="checkbox"
                        checked={termsAccepted}
                        onChange={(e) => setTermsAccepted(e.target.checked)}
                      />
                      <span
                        className="material-symbols-outlined absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pt-0.5 text-white opacity-0 peer-checked:opacity-100 pointer-events-none text-[16px]"
                        aria-hidden="true"
                      >
                        check
                      </span>
                    </div>
                    <span className="text-slate-600 dark:text-slate-300 text-sm leading-normal flex-1">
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
                  className="flex w-full cursor-pointer items-center justify-center rounded-xl h-12 px-5 bg-primary hover:bg-primary-dark text-white font-display text-base font-bold transition-all shadow-glow-primary mt-2 disabled:opacity-70"
                >
                  <span className="truncate">{loading ? 'Carregando...' : mode === View.LOGIN ? 'Entrar' : 'Criar Conta'}</span>
                </button>

                <div className="relative flex py-2 items-center">
                  <div className="flex-grow border-t border-slate-200 dark:border-slate-700" />
                  <span className="flex-shrink-0 mx-4 text-slate-500 dark:text-slate-400 text-sm">
                    Ou {mode === View.LOGIN ? 'entre' : 'cadastre-se'} com
                  </span>
                  <div className="flex-grow border-t border-slate-200 dark:border-slate-700" />
                </div>

                <button
                  type="button"
                  onClick={handleGoogleLogin}
                  disabled={loading}
                  className="flex w-full cursor-pointer items-center justify-center gap-3 rounded-xl h-12 px-5 bg-white dark:bg-surface-dark border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-white text-base font-bold hover:bg-slate-50 dark:hover:bg-[#202b40] transition-colors disabled:opacity-70 disabled:cursor-not-allowed"
                >
                  <svg fill="none" height="20" viewBox="0 0 24 24" width="20" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                    <path d="M23.766 12.2764C23.766 11.4607 23.6999 10.6406 23.5588 9.83807H12.24V14.4591H18.7217C18.4528 15.9494 17.5885 17.2678 16.323 18.1056V21.1039H20.19C22.4608 19.0139 23.766 15.9274 23.766 12.2764Z" fill="#4285F4" />
                    <path d="M12.2401 24.0008C15.4766 24.0008 18.2059 22.9382 20.1945 21.1039L16.3275 18.1055C15.2517 18.8375 13.8627 19.252 12.2445 19.252C9.11388 19.252 6.45946 17.1399 5.50705 14.3003H1.5166V17.3912C3.55371 21.4434 7.7029 24.0008 12.2401 24.0008Z" fill="#34A853" />
                    <path d="M5.50253 14.3003C5.00236 12.8199 5.00236 11.1799 5.50253 9.69951V6.60861H1.51649C-0.18551 10.0056 -0.18551 13.9945 1.51649 17.3915L5.50253 14.3003Z" fill="#FBBC05" />
                    <path d="M12.2401 4.74966C13.9509 4.7232 15.6044 5.36697 16.8434 6.54867L20.2695 3.12262C18.1001 1.0855 15.2208 -0.034466 12.2401 0.000808666C7.7029 0.000808666 3.55371 2.55822 1.5166 6.60861L5.50264 9.69951C6.45064 6.86248 9.10947 4.74966 12.2401 4.74966Z" fill="#EA4335" />
                  </svg>
                  <span className="truncate">Continuar com Google</span>
                </button>

                <p className="text-[11px] text-center text-slate-500 dark:text-slate-400 leading-relaxed">
                  Ao continuar com Google, você declara ciência dos{' '}
                  <Link to="/termos" className="text-primary-dark dark:text-primary-light hover:underline">Termos de Uso</Link> e da{' '}
                  <Link to="/privacidade" className="text-primary-dark dark:text-primary-light hover:underline">Política de Privacidade</Link>.
                  Uso exclusivamente educacional — não substitui orientação médica.
                </p>
              </form>

              <div className="flex justify-center pt-6">
                <p className="text-ink-secondary dark:text-text-secondary text-sm font-medium text-center">
                  {mode === View.LOGIN ? 'Não tem uma conta?' : 'Já tem uma conta?'}
                  <button onClick={onToggleMode} type="button" className="text-primary-dark dark:text-primary-light font-bold ml-2 hover:underline">
                    {mode === View.LOGIN ? 'Cadastre-se' : 'Entrar'}
                  </button>
                </p>
              </div>
            </>
          )}
        </div>
      </div>
    </PageLayout>
  );
};

export default Auth;
