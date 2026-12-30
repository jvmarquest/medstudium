import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { View } from '../types';
import { Header, Navbar } from '../components/Layout';
import { PageLayout } from '../components/PageLayout';
import { useUser } from '../contexts/UserContext';
import { openCustomerPortal } from '../lib/checkout';
import { isLocalMode } from '../supabase';
import { useToast } from '../components/Toast';

interface Props {
    onNavigate: (view: View) => void;
}

const ManageSubscription: React.FC<Props> = ({ onNavigate }) => {
    const { profile, loading: userLoading, isPremium } = useUser();
    const { showToast } = useToast();
    const [loading, setLoading] = useState(false);

    const handlePortalSession = async () => {
        if (isLocalMode) {
            showToast('O portal de cobrança Stripe exige conexão online (indisponível no Modo Local).', 'warning');
            return;
        }
        setLoading(true);
        try {
            await openCustomerPortal();
        } catch (err: any) {
            showToast(err?.message || 'Erro ao abrir gerenciamento de assinatura.', 'error');
        } finally {
            setLoading(false);
        }
    };

    const header = (
        <Header
            title="Gerenciar Assinatura"
            onBack={() => onNavigate(View.SETTINGS)}
            onCalendar={() => onNavigate(View.PLAN)}
        />
    );

    if (userLoading || !profile) {
        return (
            <PageLayout activeView={View.SETTINGS} onNavigate={onNavigate} header={header} bottomNav={<Navbar currentView={View.SETTINGS} onNavigate={onNavigate} />}>
                <div className="flex justify-center items-center h-64">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
                </div>
            </PageLayout>
        );
    }

    const p = (profile.plan || 'free').toLowerCase().trim();
    const status = profile.subscription_status;

    const planName = p === 'lifetime' ? 'Vitalício' : p === 'monthly' ? 'Mensal' : 'Gratuito';

    const statusLabel =
        status === 'active'
            ? 'Ativo'
            : status === 'trial'
                ? 'Em Teste'
                : status === 'canceled_pending'
                    ? 'Cancelamento agendado'
                    : status === 'canceled'
                        ? 'Cancelado'
                        : 'Gratuito';

    const statusColor =
        status === 'active'
            ? 'text-emerald-700 bg-emerald-100 dark:bg-emerald-900/30 dark:text-emerald-300'
            : status === 'trial'
                ? 'text-primary-dark bg-[#FFF1F2] dark:bg-[#300809] dark:text-primary-light'
                : status === 'canceled_pending' || status === 'canceled'
                    ? 'text-amber-700 bg-amber-100 dark:bg-amber-900/30 dark:text-amber-300'
                    : 'text-slate-600 bg-slate-100 dark:bg-slate-800 dark:text-slate-300';

    return (
        <PageLayout activeView={View.SETTINGS} onNavigate={onNavigate} header={header} bottomNav={<Navbar currentView={View.SETTINGS} onNavigate={onNavigate} />}>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 p-4 sm:p-6 lg:p-8 max-w-5xl mx-auto w-full items-start pb-10">
                {/* Current Plan Card */}
                <div className="lg:col-span-7 bg-surface-light dark:bg-card-dark rounded-2xl shadow-sm dark:shadow-card-dark border border-border-light dark:border-border-dark p-6">
                    <div className="flex items-center justify-between mb-2">
                        <h2 className="text-xl font-bold text-slate-900 dark:text-white">{planName}</h2>
                        <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${statusColor}`}>
                            {statusLabel}
                        </span>
                    </div>

                    {p === 'monthly' && (
                        <p className="text-sm text-slate-600 dark:text-slate-300 mb-4">
                            Renovação automática mensal.{' '}
                            {status === 'canceled_pending' && 'Cancelamento agendado para o fim do ciclo atual.'}
                        </p>
                    )}
                    {p === 'lifetime' && (
                        <p className="text-sm text-slate-600 dark:text-slate-300 mb-4">
                            Pagamento único, sem cobranças recorrentes, enquanto a plataforma estiver em operação.
                        </p>
                    )}
                    {p === 'free' && (
                        <p className="text-sm text-slate-600 dark:text-slate-300 mb-4">
                            Plano básico com até 10 temas ativos e exportação LGPD gratuita.
                        </p>
                    )}

                    {profile.current_period_end && (status === 'active' || status === 'canceled_pending') && (
                        <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
                            {status === 'canceled_pending' ? 'Acesso disponível até: ' : 'Próxima cobrança: '}
                            <strong>{new Date(profile.current_period_end).toLocaleDateString('pt-BR')}</strong>
                        </p>
                    )}

                    <div className="h-px bg-slate-100 dark:bg-slate-800 w-full my-4" />

                    <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-3">Ações</h3>
                    <div className="flex flex-col gap-3">
                        {isPremium ? (
                            <>
                                {p === 'monthly' && (
                                    <button
                                        type="button"
                                        onClick={handlePortalSession}
                                        disabled={loading || isLocalMode}
                                        className="w-full py-3 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-xl font-bold transition-colors disabled:opacity-50 shadow-sm"
                                    >
                                        {loading ? 'Abrindo portal...' : 'Gerenciar Assinatura no Portal Stripe'}
                                    </button>
                                )}

                                {p === 'lifetime' && (
                                    <div className="p-4 bg-[#ECFDF5] dark:bg-[#0B2922] rounded-xl border border-accent-dark/20 dark:border-accent/30">
                                        <p className="text-sm text-accent-dark dark:text-accent font-medium text-center">
                                            Plano vitalício não possui cobranças recorrentes.
                                        </p>
                                    </div>
                                )}
                            </>
                        ) : (
                            <button
                                type="button"
                                onClick={() => onNavigate(View.PREMIUM)}
                                className="w-full py-3 bg-primary text-white rounded-xl font-bold shadow-lg shadow-primary/20 hover:bg-primary-dark transition-colors"
                            >
                                Conhecer Planos Premium
                            </button>
                        )}
                    </div>
                </div>

                {/* Arrependimento 7 dias (CDC Art. 49) */}
                <div className="lg:col-span-5 bg-surface-subtle/60 dark:bg-surface-dark/80 rounded-2xl border border-border-light dark:border-border-dark p-5 sm:p-6 space-y-2.5 text-sm">
                    <h3 className="font-bold text-slate-900 dark:text-white flex items-center gap-2">
                        <span className="material-symbols-outlined text-accent-dark dark:text-accent text-xl" aria-hidden="true">verified_user</span>
                        Cancelamento vs. Arrependimento (7 dias — CDC)
                    </h3>
                    <p className="text-slate-600 dark:text-slate-300 text-xs sm:text-sm leading-relaxed">
                        <strong>Cancelamento mensal:</strong> interrompe renovações futuras e mantém acesso até o fim do ciclo já pago.
                    </p>
                    <p className="text-slate-600 dark:text-slate-300 text-xs sm:text-sm leading-relaxed">
                        <strong>Arrependimento (art. 49 do CDC):</strong> em até <strong>7 dias corridos</strong> do pagamento (mensal ou vitalício), você pode solicitar reembolso integral enviando e-mail para <strong>[E-MAIL SUPORTE]</strong> com o e-mail da conta e data da compra (resposta em até 5 dias úteis).
                    </p>
                    <Link to="/reembolso" className="inline-block text-xs font-bold text-primary-dark dark:text-primary-light hover:underline pt-1">
                        Ler Política de Cancelamento e Reembolso
                    </Link>
                </div>
            </div>
        </PageLayout>
    );
};

export default ManageSubscription;
