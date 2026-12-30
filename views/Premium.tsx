import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase, isLocalMode } from '../supabase';
import { useUser } from '../contexts/UserContext';
import { Check } from 'lucide-react';
import { View } from '../types';
import { isUserPremium } from '../lib/premiumUtils';
import { startCheckout, activateFreePlan } from '../lib/checkout';
import { useToast } from '../components/Toast';

interface PremiumProps {
    onNavigate?: (view: View) => void;
    onBack?: () => void;
}

const Premium: React.FC<PremiumProps> = ({ onNavigate, onBack }) => {
    const { session, profile, loading: userLoading, refreshProfile } = useUser();
    const { showToast } = useToast();
    const [loading, setLoading] = useState<'monthly' | 'lifetime' | null>(null);
    const [freeLoading, setFreeLoading] = useState(false);

    React.useEffect(() => {
        if (!userLoading && isUserPremium(profile)) {
            if (onNavigate) {
                onNavigate(View.DASHBOARD);
            } else {
                window.location.href = '/inicio';
            }
        }
    }, [profile, userLoading, onNavigate]);

    const handleSubscribe = async (plan: 'monthly' | 'lifetime') => {
        if (!session?.user) return;
        if (isLocalMode) {
            showToast('Pagamentos via Stripe exigem conexão online (indisponíveis no Modo Local).', 'warning');
            return;
        }

        setLoading(plan);
        try {
            await startCheckout(plan);
        } catch (err: any) {
            showToast(err?.message || 'Falha ao iniciar o pagamento. Tente novamente.', 'error');
        } finally {
            setLoading(null);
        }
    };

    const handleFreePlan = async () => {
        if (!session?.user) return;
        setFreeLoading(true);
        try {
            const result = await activateFreePlan();
            if (!result.success) {
                showToast(result.error || 'Não foi possível ativar o período gratuito.', 'error');
                return;
            }
            await refreshProfile();
            showToast('Plano gratuito ativado!', 'success');
            if (onNavigate) {
                onNavigate(View.DASHBOARD);
            } else {
                window.location.href = '/inicio';
            }
        } catch (error: any) {
            showToast(error?.message || 'Erro ao ativar o plano gratuito. Tente novamente.', 'error');
        } finally {
            setFreeLoading(false);
        }
    };

    const handleLogout = async () => {
        await supabase.auth.signOut();
    };

    return (
        <div className="h-full w-full bg-background-light dark:bg-background-dark flex flex-col transition-colors duration-300 relative overflow-hidden">
            {/* Header */}
            <div className="flex-none w-full px-4 py-3 flex justify-center border-b border-slate-200 dark:border-slate-800 bg-background-light/80 dark:bg-background-dark/80 backdrop-blur-md z-10">
                <div className="w-full max-w-4xl flex justify-between items-center">
                    <div>
                        {onBack && (
                            <button
                                type="button"
                                onClick={onBack}
                                aria-label="Voltar"
                                className="text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white transition-colors flex items-center gap-2 text-sm font-semibold p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                                <span className="material-symbols-outlined text-lg" aria-hidden="true">arrow_back</span>
                                Voltar
                            </button>
                        )}
                    </div>
                    <button
                        type="button"
                        onClick={handleLogout}
                        className="text-slate-600 hover:text-red-500 text-sm font-semibold transition-colors flex items-center gap-2 p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                        <span className="material-symbols-outlined text-lg" aria-hidden="true">logout</span>
                        Sair
                    </button>
                </div>
            </div>

            {/* Content */}
            <div className="flex-1 overflow-y-auto px-4 py-8 sm:px-6 lg:px-8 flex flex-col items-center bg-clinical-grid">
                <div className="text-center mb-8 max-w-2xl">
                    <h1 className="font-display text-3xl font-extrabold text-ink dark:text-[#F5F5F7] sm:text-4xl tracking-[-0.02em]">
                        Escolha seu plano MedStudium
                    </h1>
                    <p className="mt-3 text-base sm:text-lg text-ink-secondary dark:text-text-secondary">
                        Desbloqueie temas e revisões ilimitados com transparência total.
                    </p>
                </div>

                {isLocalMode && (
                    <div className="w-full max-w-4xl mb-6 p-4 rounded-xl bg-[#FFFBEB] dark:bg-[#2D2008] border border-[#B45309]/30 dark:border-[#FBBF24]/30 text-sm text-[#B45309] dark:text-[#FBBF24] flex items-center gap-2.5">
                        <span className="material-symbols-outlined shrink-0" aria-hidden="true">storage</span>
                        <span>Você está no <strong>Modo Local</strong>. O checkout via Stripe exige conexão online com o servidor.</span>
                    </div>
                )}

                <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:max-w-4xl w-full">
                    {/* Monthly Plan */}
                    <div className="bg-surface-light dark:bg-card-dark rounded-2xl shadow-xl dark:shadow-card-dark overflow-hidden border border-border-light dark:border-border-dark flex flex-col">
                        <div className="p-8 flex-1">
                            <h2 className="font-display text-2xl font-bold text-ink dark:text-[#F5F5F7]">Mensal</h2>
                            <p className="mt-2 text-sm text-ink-secondary dark:text-text-secondary">Flexibilidade para seus estudos.</p>

                            <div className="mt-6">
                                <div className="flex items-baseline">
                                    <span className="font-display text-4xl sm:text-5xl font-extrabold tabular-nums text-ink dark:text-[#F5F5F7]">R$ 17,90</span>
                                    <span className="ml-2 text-ink-secondary dark:text-text-muted-dark">/mês</span>
                                </div>
                                <p className="mt-2 text-xs text-ink-secondary dark:text-text-muted-dark">
                                    Renovação automática mensal. Cancele quando quiser sem multa.
                                </p>
                            </div>

                            <ul className="mt-7 space-y-3.5 text-sm">
                                {['Sem limite de temas', 'Sem limite de novas revisões', 'Estatísticas avançadas por área', 'Suporte prioritário'].map((benefit) => (
                                    <li key={benefit} className="flex items-center">
                                        <Check className="h-5 w-5 text-[#047857] dark:text-[#34D399] mr-3 shrink-0" aria-hidden="true" />
                                        <span className="text-ink dark:text-[#F5F5F7]">{benefit}</span>
                                    </li>
                                ))}
                            </ul>
                        </div>
                        <div className="p-6 bg-surface-subtle/60 dark:bg-surface-dark flex flex-col items-center gap-3">
                            <button
                                type="button"
                                onClick={() => handleSubscribe('monthly')}
                                disabled={loading === 'monthly' || freeLoading || isLocalMode}
                                className="w-full bg-primary hover:bg-primary-dark text-white font-display rounded-xl px-4 py-3 font-bold transition-all shadow-glow-primary disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                {loading === 'monthly' ? 'Redirecionando...' : 'Assinar Plano Mensal'}
                            </button>
                            <p className="text-xs text-ink-secondary dark:text-text-muted-dark text-center">
                                Direito de arrependimento em até 7 dias corridos (CDC art. 49).
                            </p>
                        </div>
                    </div>

                    {/* Lifetime Plan */}
                    <div className="bg-surface-light dark:bg-card-dark rounded-2xl shadow-xl dark:shadow-card-dark overflow-hidden border-2 border-accent-dark dark:border-accent flex flex-col">
                        <div className="p-8 flex-1">
                            <div className="flex items-center justify-between gap-2">
                                <h2 className="font-display text-2xl font-bold text-ink dark:text-[#F5F5F7]">Vitalício</h2>
                                <span className="bg-[#FFF1F2] dark:bg-[#300809] text-accent-dark dark:text-accent border border-accent-dark/20 dark:border-accent/30 text-[11px] font-black px-2.5 py-0.5 rounded-full uppercase tracking-wider">
                                    Pagamento único
                                </span>
                            </div>
                            <p className="mt-2 text-sm text-ink-secondary dark:text-text-secondary">
                                Sem mensalidades recorrentes, enquanto a plataforma estiver em operação.
                            </p>

                            <div className="mt-6">
                                <div className="flex items-baseline">
                                    <span className="font-display text-4xl sm:text-5xl font-extrabold tabular-nums text-ink dark:text-[#F5F5F7]">R$ 237,90</span>
                                    <span className="ml-2 text-ink-secondary dark:text-text-muted-dark">único</span>
                                </div>
                                <p className="mt-2 text-xs text-ink-secondary dark:text-text-muted-dark">
                                    Sem renovação automática. Exportação integral de dados garantida.
                                </p>
                            </div>

                            <ul className="mt-7 space-y-3.5 text-sm">
                                {['Todas as vantagens do plano mensal', 'Sem renovação automática', 'Atualizações do plano inclusas'].map((benefit) => (
                                    <li key={benefit} className="flex items-center">
                                        <Check className="h-5 w-5 text-accent-dark dark:text-accent mr-3 shrink-0" aria-hidden="true" />
                                        <span className="text-ink dark:text-[#F5F5F7]">{benefit}</span>
                                    </li>
                                ))}
                            </ul>
                        </div>
                        <div className="p-6 bg-surface-subtle/60 dark:bg-surface-dark flex flex-col items-center gap-3">
                            <button
                                type="button"
                                onClick={() => handleSubscribe('lifetime')}
                                disabled={loading === 'lifetime' || freeLoading || isLocalMode}
                                className="w-full bg-accent-dark hover:bg-[#991B26] text-white dark:bg-accent dark:hover:bg-[#FB7185] font-display rounded-xl px-4 py-3 font-bold transition-all shadow-glow-accent disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                {loading === 'lifetime' ? 'Redirecionando...' : 'Comprar Plano Vitalício'}
                            </button>
                            <p className="text-xs text-ink-secondary dark:text-text-muted-dark text-center">
                                Direito de arrependimento em até 7 dias corridos (CDC art. 49).
                            </p>
                        </div>
                    </div>
                </div>

                {/* Transparência pré-checkout CDC */}
                <p className="mt-6 max-w-2xl text-center text-xs text-ink-secondary dark:text-text-muted-dark leading-relaxed">
                    Ao prosseguir para o pagamento via Stripe, você confirma ciência dos{' '}
                    <Link to="/termos" className="text-primary-dark dark:text-primary-light font-semibold hover:underline">Termos de Uso</Link>, da{' '}
                    <Link to="/privacidade" className="text-primary-dark dark:text-primary-light font-semibold hover:underline">Política de Privacidade</Link> e da{' '}
                    <Link to="/reembolso" className="text-primary-dark dark:text-primary-light font-semibold hover:underline">Política de Cancelamento e Reembolso</Link>.
                </p>
            </div>

            {/* Footer */}
            <div className="flex-none w-full p-5 text-center bg-surface-light/85 dark:bg-card-dark/85 backdrop-blur-xl border-t border-border-light dark:border-border-dark pb-safe">
                <button
                    type="button"
                    onClick={handleFreePlan}
                    disabled={freeLoading || loading !== null}
                    className="text-ink-secondary hover:text-primary-dark dark:text-text-secondary dark:hover:text-primary-light text-sm font-semibold transition-colors border-b border-transparent hover:border-primary-dark dark:hover:border-primary-light pb-0.5 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                    {freeLoading ? 'Ativando plano gratuito...' : 'Começar grátis (7 dias de teste / até 10 temas no plano gratuito)'}
                </button>
            </div>
        </div>
    );
};

export default Premium;
