import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useUser } from '../contexts/UserContext';
import { isUserPremium } from '../lib/premiumUtils';
import { View } from '../types';
import { supabase, isLocalMode } from '../supabase';
import { extractFunctionErrorMessage } from '../lib/checkout';
import { ModalBase } from './ModalBase';

interface Props {
    onNavigate: (view: View) => void;
}

export const SubscriptionStatusCard: React.FC<Props> = ({ onNavigate }) => {
    const { profile, loading: userLoading, refreshProfile } = useUser();
    const [showCancelModal, setShowCancelModal] = useState(false);
    const [showSuccessModal, setShowSuccessModal] = useState(false);
    const [showErrorModal, setShowErrorModal] = useState(false);
    const [errorMessage, setErrorMessage] = useState('');
    const [processing, setProcessing] = useState(false);
    const [protocolCode, setProtocolCode] = useState('');

    const handleCancelSubscription = async () => {
        if (isLocalMode) {
            setErrorMessage('O cancelamento de assinatura online exige conexão com o servidor Stripe.');
            setShowCancelModal(false);
            setShowErrorModal(true);
            return;
        }

        setProcessing(true);
        try {
            const { data, error } = await supabase.functions.invoke('cancel-subscription');
            if (error) {
                throw new Error(
                    await extractFunctionErrorMessage(
                        error,
                        'Erro ao cancelar assinatura. Tente novamente.'
                    )
                );
            }
            if (data && !data.success) {
                throw new Error(data.error || 'Erro ao cancelar assinatura. Tente novamente.');
            }

            const ref = data?.protocol || `MS-${Date.now().toString(36).toUpperCase()}`;
            setProtocolCode(ref);
            await refreshProfile();
            setShowCancelModal(false);
            setShowSuccessModal(true);
        } catch (err: any) {
            const msg = await extractFunctionErrorMessage(
                err,
                'Erro ao cancelar assinatura. Tente novamente.'
            );
            setErrorMessage(msg);
            setShowCancelModal(false);
            setShowErrorModal(true);
        } finally {
            setProcessing(false);
        }
    };

    const statusData = useMemo(() => {
        if (userLoading || !profile) return null;

        const isPremium = isUserPremium(profile);
        const plan = profile.plan;
        const status = profile.subscription_status;
        const isTrial = status === 'trial';

        let title = 'Plano Gratuito';
        let statusLabel = 'Ativo';
        let statusColor = 'text-[#047857] bg-[#ECFDF5] dark:bg-[#0B2922] dark:text-[#34D399]';
        let buttonText = 'Fazer Upgrade';
        let buttonAction = () => onNavigate(View.PREMIUM);
        let showButton = true;
        let infoText = '';

        if (isPremium) {
            if (plan === 'lifetime') {
                title = 'Plano Vitalício';
                statusLabel = 'Vitalício';
                showButton = false;
                infoText = 'Pagamento único sem renovação automática.';
            } else if (plan === 'monthly') {
                title = 'Plano Mensal';

                if (status === 'canceled_pending') {
                    statusLabel = 'Cancelamento agendado';
                    statusColor = 'text-[#B45309] bg-[#FFFBEB] dark:bg-[#2D2008] dark:text-[#FBBF24]';
                    showButton = false;
                    infoText = 'Acesso Premium mantido até o fim do ciclo atual.';
                } else if (status === 'active') {
                    statusLabel = 'Ativo';
                    buttonText = 'Cancelar Assinatura';
                    buttonAction = () => setShowCancelModal(true);
                }
            }
        } else if (isTrial) {
            title = 'Teste Gratuito';
            statusLabel = 'Em Teste';
            statusColor = 'text-primary-dark bg-[#FFF1F2] dark:bg-[#300809] dark:text-primary-light';
            buttonText = 'Assinar Agora';
            buttonAction = () => onNavigate(View.PREMIUM);
        } else if (status === 'expired') {
            statusLabel = 'Expirado';
            statusColor = 'text-[#B91C1C] bg-[#FEF2F2] dark:bg-[#2D1216] dark:text-[#F87171]';
        } else if (status === 'canceled') {
            statusLabel = 'Cancelado';
            statusColor = 'text-slate-600 bg-slate-100 dark:bg-slate-800 dark:text-slate-300';
        }

        const benefits = isPremium
            ? [
                'Temas ilimitados',
                'Revisões ilimitadas',
                'Estatísticas avançadas por área',
                'Exportação LGPD gratuita',
            ]
            : [
                'Até 10 temas ativos',
                'SRS com ajuste à data da prova',
                'Dashboard diário',
                'Exportação LGPD gratuita',
            ];

        let dateLabel: string | null = null;
        if (isTrial && profile.trial_expires_at) {
            const date = new Date(profile.trial_expires_at).toLocaleDateString('pt-BR');
            dateLabel = `Teste até ${date}`;
        } else if (profile.current_period_end && (status === 'canceled_pending' || status === 'active')) {
            const date = new Date(profile.current_period_end).toLocaleDateString('pt-BR');
            dateLabel = status === 'canceled_pending' ? `Expira em ${date}` : `Renova em ${date}`;
        }

        return {
            title,
            statusLabel,
            statusColor,
            benefits,
            buttonText,
            buttonAction,
            showButton,
            dateLabel,
            infoText,
        };
    }, [profile, userLoading, onNavigate]);

    if (!statusData) return null;

    return (
        <div>
            <h3 className="text-ink-secondary dark:text-text-muted-dark text-[11px] font-bold uppercase tracking-[0.08em] px-2 pb-2 pt-4">Meu Plano</h3>
            <div className="flex flex-col overflow-hidden rounded-2xl bg-surface-light dark:bg-surface-dark shadow-sm dark:shadow-card-dark border border-border-light dark:border-border-dark">
                <div className="p-4">
                    <div className="flex items-start justify-between gap-3 mb-4">
                        <div>
                            <h4 className="text-lg font-bold text-slate-900 dark:text-white">{statusData.title}</h4>
                            <div className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold mt-1 ${statusData.statusColor}`}>
                                {statusData.statusLabel}
                            </div>
                        </div>
                        {statusData.dateLabel && (
                            <span className="text-xs text-slate-600 dark:text-slate-300 font-medium bg-slate-100 dark:bg-slate-800 px-2.5 py-1 rounded-lg shrink-0">
                                {statusData.dateLabel}
                            </span>
                        )}
                    </div>

                    <div className="space-y-2 mb-5">
                        {statusData.benefits.map((benefit) => (
                            <div key={benefit} className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300">
                                <span className="material-symbols-outlined text-base text-accent-dark dark:text-accent" aria-hidden="true">check_circle</span>
                                <span>{benefit}</span>
                            </div>
                        ))}
                    </div>

                    {statusData.infoText && (
                        <p className="text-xs text-slate-600 dark:text-slate-300 mb-4 bg-slate-50 dark:bg-slate-800/60 p-2.5 rounded-lg">
                            {statusData.infoText}
                        </p>
                    )}

                    <div className="flex flex-col gap-2">
                        {statusData.showButton && (
                            <button
                                type="button"
                                onClick={statusData.buttonAction}
                                className={`w-full py-2.5 rounded-lg font-bold text-sm transition-colors flex items-center justify-center ${
                                    statusData.buttonText.includes('Cancelar')
                                        ? 'bg-red-50 text-red-700 hover:bg-red-100 dark:bg-red-900/20 dark:text-red-300 dark:hover:bg-red-900/30'
                                        : 'bg-slate-100 text-slate-900 hover:bg-slate-200 dark:bg-slate-800 dark:text-white dark:hover:bg-slate-700'
                                }`}
                            >
                                {statusData.buttonText}
                            </button>
                        )}
                        <div className="flex items-center justify-between pt-2 text-xs">
                            <button
                                type="button"
                                onClick={() => onNavigate(View.MANAGE_SUBSCRIPTION)}
                                className="text-primary-dark dark:text-primary-light font-semibold hover:underline"
                            >
                                Detalhes da assinatura
                            </button>
                            <Link to="/reembolso" className="text-ink-secondary dark:text-text-secondary hover:text-primary-dark dark:hover:text-primary-light hover:underline">
                                Arrependimento (7 dias)
                            </Link>
                        </div>
                    </div>
                </div>
            </div>

            {/* Modal de Cancelamento */}
            <ModalBase isOpen={showCancelModal} onClose={() => setShowCancelModal(false)} title="Cancelar assinatura?">
                <div className="p-6 space-y-4">
                    <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                        O cancelamento impede renovações futuras e mantém seu acesso Premium até o fim do período atual.
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/60 p-3 rounded-lg">
                        Comprou há menos de <strong>7 dias corridos</strong>? Você tem direito ao arrependimento com reembolso integral (CDC art. 49) pelo e-mail <strong>[E-MAIL SUPORTE]</strong>.
                    </p>
                    <div className="flex flex-col gap-2.5 pt-2">
                        <button
                            type="button"
                            onClick={handleCancelSubscription}
                            disabled={processing}
                            className="w-full py-3 rounded-xl font-bold text-white bg-red-600 hover:bg-red-700 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                        >
                            {processing && <span className="animate-spin h-4 w-4 border-2 border-white/30 border-t-white rounded-full" />}
                            Confirmar cancelamento
                        </button>
                        <button
                            type="button"
                            onClick={() => setShowCancelModal(false)}
                            disabled={processing}
                            className="w-full py-3 rounded-xl font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                        >
                            Voltar
                        </button>
                    </div>
                </div>
            </ModalBase>

            {/* Modal de Sucesso */}
            <ModalBase isOpen={showSuccessModal} onClose={() => setShowSuccessModal(false)} title="Assinatura Cancelada">
                <div className="p-6 text-center space-y-4">
                    <div className="w-12 h-12 mx-auto bg-emerald-100 dark:bg-emerald-900/30 rounded-full flex items-center justify-center text-emerald-600 dark:text-emerald-400">
                        <span className="material-symbols-outlined text-2xl" aria-hidden="true">check_circle</span>
                    </div>
                    <p className="text-sm text-slate-600 dark:text-slate-300">
                        Renovação automática encerrada. Seu acesso continua até o fim do período já pago.
                    </p>
                    {protocolCode && (
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                            Protocolo de referência: <strong className="font-mono">{protocolCode}</strong>
                        </p>
                    )}
                    <button
                        type="button"
                        onClick={() => setShowSuccessModal(false)}
                        className="w-full py-3 rounded-xl font-bold text-white bg-primary hover:bg-primary-dark transition-colors"
                    >
                        Entendido
                    </button>
                </div>
            </ModalBase>

            {/* Modal de Erro */}
            <ModalBase isOpen={showErrorModal} onClose={() => setShowErrorModal(false)} title="Atenção">
                <div className="p-6 text-center space-y-4">
                    <div className="w-12 h-12 mx-auto bg-red-100 dark:bg-red-900/30 rounded-full flex items-center justify-center text-red-600 dark:text-red-400">
                        <span className="material-symbols-outlined text-2xl" aria-hidden="true">error</span>
                    </div>
                    <p className="text-sm text-slate-600 dark:text-slate-300">{errorMessage}</p>
                    <button
                        type="button"
                        onClick={() => setShowErrorModal(false)}
                        className="w-full py-3 rounded-xl font-bold text-white bg-slate-900 hover:bg-slate-800 dark:bg-primary dark:hover:bg-primary-dark transition-colors"
                    >
                        Fechar
                    </button>
                </div>
            </ModalBase>
        </div>
    );
};
