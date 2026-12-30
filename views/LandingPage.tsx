import React, { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { View } from '../types';
import {
    CheckCircle2,
    Menu,
    X,
    ChevronRight,
    Zap,
    BookOpen,
    Clock,
    Search,
    BarChart3,
    ShieldCheck,
    HelpCircle,
    ArrowRight,
    ChevronLeft
} from 'lucide-react';

interface LandingPageProps {
    onNavigate: (view: View) => void;
}

const LandingPage: React.FC<LandingPageProps> = ({ onNavigate }) => {
    const containerRef = useRef<HTMLDivElement>(null);
    const demoRef = useRef<HTMLDivElement>(null);
    const [isMenuOpen, setIsMenuOpen] = useState(false);
    const [scrolled, setScrolled] = useState(false);

    const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
        setScrolled(e.currentTarget.scrollTop > 20);
    };

    const scrollToDemo = () => {
        demoRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    };

    const [currentSlide, setCurrentSlide] = useState(0);
    const slides = [
        '/images/1.png',
        '/images/2.png',
        '/images/3.png',
        '/images/4.png',
        '/images/5.png',
        '/images/6.png',
        '/images/7.png',
    ];

    useEffect(() => {
        const timer = window.setInterval(() => {
            setCurrentSlide((prev) => (prev + 1) % slides.length);
        }, 5000);
        return () => window.clearInterval(timer);
    }, [slides.length]);

    const menuItems = [
        { name: 'Início', href: '#home' },
        { name: 'Recursos', href: '#features' },
        { name: 'Planos', href: '#pricing' },
        { name: 'Garantia', href: '#guarantee' },
        { name: 'Contato', href: '#contact' },
    ];

    return (
        <div
            ref={containerRef}
            onScroll={handleScroll}
            className="h-full overflow-y-auto overflow-x-hidden bg-white dark:bg-background-dark text-slate-900 dark:text-white selection:bg-primary selection:text-white"
        >
            {/* Navbar (Obsidian Grafite #1C1D21 exato do print do MedCof) */}
            <nav
                aria-label="Navegação da página inicial"
                className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 bg-[#1C1D21] text-white border-b border-white/10 ${scrolled ? 'shadow-xl py-3' : 'py-4'}`}
            >
                <div className="container mx-auto px-6 flex items-center justify-between">
                    <button
                        type="button"
                        aria-label="Voltar ao topo"
                        className="inline-flex items-center h-9 lg:h-11 cursor-pointer"
                        onClick={() => containerRef.current?.scrollTo({ top: 0, behavior: 'smooth' })}
                    >
                        <img src="/logo.svg" className="h-full w-auto object-contain" alt="MedStudium" />
                    </button>

                    {/* Desktop Menu */}
                    <div className="hidden md:flex items-center gap-8">
                        {menuItems.map((item) => (
                            <a
                                key={item.name}
                                href={item.href}
                                className="text-sm font-semibold text-[#B4B6C0] hover:text-white transition-colors"
                            >
                                {item.name}
                            </a>
                        ))}
                    </div>

                    <div className="hidden md:flex items-center gap-3">
                        <button
                            type="button"
                            onClick={() => onNavigate(View.LOGIN)}
                            className="text-sm font-bold text-[#F5F5F7] bg-[#343434] hover:bg-[#454854] border border-white/15 rounded-full transition-colors px-5 py-2"
                        >
                            Entrar
                        </button>
                        <button
                            type="button"
                            onClick={() => onNavigate(View.SIGNUP)}
                            className="bg-primary hover:bg-primary-dark text-white font-display text-sm font-bold px-6 py-2.5 rounded-full transition-all shadow-glow-primary hover:-translate-y-0.5"
                        >
                            Cadastre-se
                        </button>
                    </div>

                    {/* Mobile Menu Toggle */}
                    <button
                        type="button"
                        aria-label={isMenuOpen ? 'Fechar menu' : 'Abrir menu'}
                        aria-expanded={isMenuOpen}
                        className="md:hidden p-2 rounded-lg text-white hover:bg-[#343434]"
                        onClick={() => setIsMenuOpen(!isMenuOpen)}
                    >
                        {isMenuOpen ? <X size={24} aria-hidden="true" /> : <Menu size={24} aria-hidden="true" />}
                    </button>
                </div>

                {/* Mobile Menu */}
                {isMenuOpen && (
                    <div className="absolute top-full left-0 right-0 bg-[#1C1D21] border-t border-white/10 md:hidden shadow-xl">
                        <div className="flex flex-col p-6 gap-4">
                            {menuItems.map((item) => (
                                <a
                                    key={item.name}
                                    href={item.href}
                                    onClick={() => setIsMenuOpen(false)}
                                    className="text-lg font-medium text-[#F5F5F7]"
                                >
                                    {item.name}
                                </a>
                            ))}
                            <hr className="border-white/10" />
                            <div className="flex flex-col gap-3">
                                <button
                                    type="button"
                                    onClick={() => onNavigate(View.LOGIN)}
                                    className="w-full py-3 text-center font-bold text-[#F5F5F7] bg-[#343434] rounded-full border border-white/15"
                                >
                                    Entrar
                                </button>
                                <button
                                    type="button"
                                    onClick={() => onNavigate(View.SIGNUP)}
                                    className="w-full py-3 bg-primary text-white rounded-full font-bold shadow-glow-primary"
                                >
                                    Cadastre-se
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </nav>

            {/* Hero Section */}
            <section id="home" className="relative pt-32 pb-20 md:pt-44 md:pb-28 overflow-hidden bg-background-light dark:bg-background-dark bg-clinical-grid">
                <div className="absolute top-0 right-0 -translate-y-1/4 translate-x-1/4 size-[520px] bg-primary/10 rounded-full blur-[120px] -z-10" aria-hidden="true" />
                <div className="absolute bottom-0 left-0 translate-y-1/4 -translate-x-1/4 size-[440px] bg-accent/10 rounded-full blur-[110px] -z-10" aria-hidden="true" />

                <div className="container mx-auto px-6 text-center">
                    <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-primary/10 dark:bg-primary-light/10 border border-primary/20 dark:border-primary-light/25 text-primary-dark dark:text-primary-light text-[11px] font-bold uppercase tracking-[0.08em] mb-8">
                        <span className="size-2 bg-accent-dark dark:bg-accent rounded-full" aria-hidden="true" />
                        Organização inteligente para residência médica
                    </div>
                    <h1 className="font-display text-4xl sm:text-5xl lg:text-7xl font-extrabold tracking-[-0.03em] text-ink dark:text-[#F5F5F7] mb-6 leading-[1.05]">
                        Domine a Medicina com <br />
                        <span className="brand-gradient-text">
                            Estudo Inteligente
                        </span>
                    </h1>
                    <p className="text-base sm:text-lg md:text-xl text-ink-secondary dark:text-text-secondary max-w-2xl mx-auto mb-10 leading-relaxed font-medium">
                        Organize sua rotina por grandes áreas, agende revisões com repetição espaçada (SRS) e acompanhe seu desempenho rumo à prova de residência.
                    </p>
                    <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
                        <button
                            type="button"
                            onClick={() => onNavigate(View.SIGNUP)}
                            className="w-full sm:w-auto px-8 py-4 bg-primary hover:bg-primary-dark text-white font-display rounded-2xl font-bold text-base sm:text-lg transition-all shadow-glow-primary hover:-translate-y-0.5 flex items-center justify-center gap-2 group"
                        >
                            Começar Agora Grátis
                            <ArrowRight size={20} className="group-hover:translate-x-1 transition-transform" aria-hidden="true" />
                        </button>
                        <button
                            type="button"
                            onClick={scrollToDemo}
                            className="w-full sm:w-auto px-8 py-4 bg-surface-light dark:bg-surface-highlight text-ink dark:text-[#F5F5F7] border border-border-light dark:border-border-dark-strong rounded-full font-display font-bold text-base sm:text-lg hover:bg-surface-subtle dark:hover:bg-[#454854] transition-colors"
                        >
                            Ver Demonstração
                        </button>
                    </div>

                    {/* Device Mockup Carousel */}
                    <div ref={demoRef} className="mt-20 relative max-w-5xl mx-auto">
                        <div className="relative bg-surface-light dark:bg-card-dark rounded-3xl overflow-hidden shadow-2xl dark:shadow-card-dark ring-1 ring-border-light dark:ring-border-dark">
                            <div className="flex items-center gap-2 p-4 border-b border-slate-200 dark:border-border-dark bg-slate-50 dark:bg-surface-highlight/50">
                                <div className="flex gap-1.5" aria-hidden="true">
                                    <div className="size-3 rounded-full bg-red-400" />
                                    <div className="size-3 rounded-full bg-yellow-400" />
                                    <div className="size-3 rounded-full bg-green-400" />
                                </div>
                                <div className="mx-auto bg-white dark:bg-background-dark px-4 py-1 rounded-lg border border-slate-200 dark:border-border-dark text-[11px] text-slate-500 font-medium">
                                    www.medstudium.com.br
                                </div>
                            </div>

                            <div className="relative aspect-video overflow-hidden">
                                {slides.map((slide, index) => (
                                    <div
                                        key={slide}
                                        className={`absolute inset-0 transition-opacity duration-700 ease-in-out ${index === currentSlide ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
                                    >
                                        <img
                                            src={slide}
                                            alt={`Prévia da tela ${index + 1} do MedStudium`}
                                            className="w-full h-full object-contain"
                                        />
                                    </div>
                                ))}

                                <button
                                    type="button"
                                    aria-label="Imagem anterior"
                                    onClick={() => setCurrentSlide((prev) => (prev - 1 + slides.length) % slides.length)}
                                    className="absolute left-3 sm:left-4 top-1/2 -translate-y-1/2 size-10 sm:size-12 rounded-full bg-slate-900/50 hover:bg-slate-900/75 backdrop-blur-md text-white flex items-center justify-center transition-colors z-10"
                                >
                                    <ChevronLeft size={22} aria-hidden="true" />
                                </button>
                                <button
                                    type="button"
                                    aria-label="Próxima imagem"
                                    onClick={() => setCurrentSlide((prev) => (prev + 1) % slides.length)}
                                    className="absolute right-3 sm:right-4 top-1/2 -translate-y-1/2 size-10 sm:size-12 rounded-full bg-slate-900/50 hover:bg-slate-900/75 backdrop-blur-md text-white flex items-center justify-center transition-colors z-10"
                                >
                                    <ChevronRight size={22} aria-hidden="true" />
                                </button>

                                <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex gap-2 z-10">
                                    {slides.map((_, index) => (
                                        <button
                                            key={index}
                                            type="button"
                                            aria-label={`Ir para prévia ${index + 1}`}
                                            aria-current={index === currentSlide ? 'true' : undefined}
                                            onClick={() => setCurrentSlide(index)}
                                            className={`h-2 rounded-full transition-all ${index === currentSlide ? 'w-6 bg-primary' : 'w-2 bg-slate-400/70 hover:bg-white'}`}
                                        />
                                    ))}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            {/* Problem & Solution */}
            <section className="py-24 bg-slate-50 dark:bg-surface-dark/30">
                <div className="container mx-auto px-6">
                    <div className="grid md:grid-cols-2 gap-16 items-center">
                        <div>
                            <h2 className="text-3xl md:text-4xl font-bold mb-6 leading-tight">
                                O desafio de estudar medicina é <span className="text-red-500 underline decoration-red-500/30">intenso</span>.
                            </h2>
                            <div className="space-y-6">
                                {[
                                    { icon: 'warning', title: 'Grande volume de conteúdo', desc: 'Centenas de temas e diretrizes exigem priorização constante.' },
                                    { icon: 'running_with_errors', title: 'Curva de esquecimento', desc: 'Sem revisão sistemática no momento certo, a retenção cai rapidamente.' },
                                    { icon: 'event_busy', title: 'Falta de organização', desc: 'Decidir o que revisar todo dia consome energia que deveria ir para o estudo.' },
                                ].map((item) => (
                                    <div key={item.title} className="flex gap-4">
                                        <div className="shrink-0 size-12 rounded-xl bg-red-100 dark:bg-red-500/10 flex items-center justify-center">
                                            <span className="material-symbols-outlined text-red-500" aria-hidden="true">{item.icon}</span>
                                        </div>
                                        <div>
                                            <h3 className="font-bold text-lg mb-1">{item.title}</h3>
                                            <p className="text-slate-600 dark:text-slate-300">{item.desc}</p>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                        <div className="relative">
                            <div className="bg-white dark:bg-background-dark p-8 rounded-3xl border border-slate-200 dark:border-border-dark shadow-xl">
                                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-lg bg-emerald-100 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 text-sm font-bold mb-6">
                                    <CheckCircle2 size={16} aria-hidden="true" />
                                    A Solução MedStudium
                                </div>
                                <h3 className="text-2xl font-bold mb-4">Planejamento claro para sua rotina.</h3>
                                <p className="text-slate-600 dark:text-slate-300 mb-8">
                                    Registre seus temas por questões ou estudo livre e deixe o agendamento SRS calcular suas próximas revisões até a data da prova.
                                </p>
                                <ul className="space-y-4">
                                    {[
                                        'Cronograma de revisões automatizado',
                                        'Sistema de Repetição Espaçada (SRS) ajustado à data da prova',
                                        'Análises de desempenho por grande área',
                                        'Foco em retenção de longo prazo',
                                    ].map((text) => (
                                        <li key={text} className="flex items-center gap-3 font-medium">
                                            <div className="size-6 rounded-full bg-primary/15 dark:bg-primary-light/15 flex items-center justify-center shrink-0">
                                                <CheckCircle2 size={14} className="text-primary-dark dark:text-primary-light" aria-hidden="true" />
                                            </div>
                                            <span>{text}</span>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            {/* Benefits */}
            <section id="features" className="py-24">
                <div className="container mx-auto px-6">
                    <div className="text-center max-w-3xl mx-auto mb-16">
                        <h2 className="font-display text-3xl sm:text-4xl font-bold mb-4 tracking-tight">Tudo o que você precisa para <span className="brand-gradient-text">organizar sua aprovação</span></h2>
                        <p className="text-slate-600 dark:text-slate-300 font-medium">Substitua planilhas manuais por um fluxo simples e focado em revisão ativa.</p>
                    </div>
                    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-8">
                        {[
                            {
                                icon: <Zap className="text-yellow-500" aria-hidden="true" />,
                                title: 'Visão Diária Clara',
                                desc: 'Saiba exatamente quais temas revisar hoje e acompanhe a carga diária de estudo.'
                            },
                            {
                                icon: <BookOpen className="text-primary-dark dark:text-primary-light" aria-hidden="true" />,
                                title: 'Organização por Áreas',
                                desc: 'Separe seus temas por Clínica Médica, Cirurgia, Pediatria, GO, Preventiva ou áreas personalizadas.'
                            },
                            {
                                icon: <Clock className="text-accent-dark dark:text-accent" aria-hidden="true" />,
                                title: 'SRS Calibrado à Prova',
                                desc: 'Intervalos ajustados pelo seu desempenho e limitados à data da sua prova de residência.'
                            },
                            {
                                icon: <BarChart3 className="text-emerald-500" aria-hidden="true" />,
                                title: 'Análise de Desempenho',
                                desc: 'Visualize taxa de acerto por grande área, esforço investido e temas que pedem atenção.'
                            },
                            {
                                icon: <Search className="text-purple-500" aria-hidden="true" />,
                                title: 'Simulados & Provas Antigas',
                                desc: 'Registre simulados semanais e acompanhe sua evolução real rumo à meta de 90% de acerto.'
                            },
                            {
                                icon: <ShieldCheck className="text-red-500" aria-hidden="true" />,
                                title: 'Privacidade e LGPD',
                                desc: 'Exportação gratuita dos seus dados em JSON e opção de exclusão definitiva da conta.'
                            },
                        ].map((feature) => (
                            <div key={feature.title} className="group p-8 bg-white dark:bg-surface-dark border border-slate-200 dark:border-border-dark rounded-3xl hover:border-primary/50 transition-all hover:shadow-xl">
                                <div className="size-14 rounded-2xl bg-slate-50 dark:bg-background-dark flex items-center justify-center mb-6">
                                    {feature.icon}
                                </div>
                                <h3 className="text-xl font-bold mb-3">{feature.title}</h3>
                                <p className="text-slate-600 dark:text-slate-300 leading-relaxed">{feature.desc}</p>
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            {/* Depoimentos ilustrativos -> substituído por cenários de uso honestos (CDC art. 37) */}
            <section className="py-20 bg-primary/5 border-y border-slate-200 dark:border-border-dark">
                <div className="container mx-auto px-6">
                    <div className="text-center max-w-2xl mx-auto mb-12">
                        <h2 className="text-3xl font-bold tracking-tight mb-3">Feito para a rotina real de quem estuda medicina</h2>
                        <p className="text-slate-600 dark:text-slate-300 text-sm">Exemplos de como estudantes organizam a preparação no MedStudium.</p>
                    </div>
                    <div className="grid md:grid-cols-3 gap-6">
                        {[
                            {
                                initials: 'CM',
                                title: 'Internato e Clínica Médica',
                                role: 'Rotina com tempo curto',
                                text: 'Centraliza revisões atrasadas e de hoje em uma fila enxuta, ajudando a manter constância mesmo em semanas de plantão.',
                            },
                            {
                                initials: 'PR',
                                title: 'Pré-Prova de Residência',
                                role: 'Foco em revisão ativa',
                                text: 'O teto de intervalo respeita a data da sua prova para evitar que temas importantes fiquem fora da janela de revisão.',
                            },
                            {
                                initials: 'EL',
                                title: 'Estudo por Questões ou Livre',
                                role: 'Flexibilidade diária',
                                text: 'Registre acertos em blocos de questões ou use autoavaliação rápida quando revisar teoria e flashcards.',
                            },
                        ].map((card) => (
                            <div key={card.title} className="bg-white dark:bg-background-dark p-6 rounded-3xl shadow-sm border border-slate-200 dark:border-border-dark">
                                <div className="flex items-center gap-3 mb-4">
                                    <div className="size-11 rounded-full bg-primary/15 dark:bg-primary-light/15 text-primary-dark dark:text-primary-light font-extrabold text-sm flex items-center justify-center shrink-0" aria-hidden="true">
                                        {card.initials}
                                    </div>
                                    <div>
                                        <h3 className="font-bold text-base">{card.title}</h3>
                                        <p className="text-xs text-slate-500 dark:text-slate-400">{card.role}</p>
                                    </div>
                                </div>
                                <p className="text-slate-600 dark:text-slate-300 text-sm leading-relaxed">
                                    {card.text}
                                </p>
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            {/* Pricing Section */}
            <section id="pricing" className="py-24">
                <div className="container mx-auto px-6">
                    <div className="text-center max-w-3xl mx-auto mb-16">
                        <h2 className="text-3xl sm:text-4xl font-bold mb-4 tracking-tight">Planos claros e transparentes</h2>
                        <p className="text-slate-600 dark:text-slate-300 font-medium">
                            Sem letras miúdas. Cancele o mensal quando quiser sem multa.
                        </p>
                    </div>

                    <div className="grid md:grid-cols-3 gap-8 max-w-6xl mx-auto">
                        {/* Free Plan */}
                        <div className="p-8 bg-white dark:bg-surface-dark border border-slate-200 dark:border-border-dark rounded-3xl flex flex-col">
                            <h3 className="text-xl font-bold mb-2">Gratuito</h3>
                            <div className="mb-6">
                                <span className="text-4xl font-black">R$ 0</span>
                            </div>
                            <p className="text-slate-500 dark:text-slate-400 text-sm mb-8">Para começar a organizar os estudos sem cartão de crédito.</p>
                            <ul className="space-y-4 mb-8 flex-1">
                                {['Até 10 temas ativos', 'SRS com ajuste à data da prova', 'Dashboard diário', 'Exportação LGPD gratuita'].map((f) => (
                                    <li key={f} className="flex items-center gap-3 text-sm font-medium">
                                        <CheckCircle2 size={16} className="text-slate-400 shrink-0" aria-hidden="true" />
                                        <span>{f}</span>
                                    </li>
                                ))}
                            </ul>
                            <button
                                type="button"
                                onClick={() => onNavigate(View.SIGNUP)}
                                className="w-full py-3 rounded-xl border border-slate-300 dark:border-slate-700 font-bold text-sm hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                            >
                                Começar Grátis
                            </button>
                        </div>

                        {/* Monthly Plan */}
                        <div className="p-8 bg-white dark:bg-surface-dark border-2 border-primary rounded-3xl flex flex-col shadow-lg">
                            <h3 className="text-xl font-bold mb-2">Premium Mensal</h3>
                            <div className="mb-6">
                                <div className="flex items-baseline gap-1">
                                    <span className="text-slate-500 dark:text-slate-400 text-lg font-bold">R$</span>
                                    <span className="text-5xl font-black text-slate-900 dark:text-white">17</span>
                                    <span className="text-slate-500 dark:text-slate-400 font-bold">,90/mês</span>
                                </div>
                                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Renovação automática mensal • cancele quando quiser</p>
                            </div>
                            <p className="text-slate-500 dark:text-slate-400 text-sm mb-8">Flexibilidade para toda a preparação.</p>
                            <ul className="space-y-4 mb-8 flex-1">
                                {[
                                    'Temas e revisões ilimitados',
                                    'Analytics completo por grande área',
                                    'Simulados semanais integrados',
                                    'Sincronização em nuvem',
                                    'Suporte prioritário',
                                    'Recursos de tutor com IA (em breve)',
                                ].map((f) => (
                                    <li key={f} className="flex items-center gap-3 text-sm font-bold">
                                        <CheckCircle2 size={18} className="text-primary-dark dark:text-primary-light shrink-0" aria-hidden="true" />
                                        <span>{f}</span>
                                    </li>
                                ))}
                            </ul>
                            <button
                                type="button"
                                onClick={() => onNavigate(View.SIGNUP)}
                                className="w-full py-3 rounded-xl bg-primary hover:bg-primary-dark text-white font-bold text-sm transition-colors"
                            >
                                Criar Conta e Assinar
                            </button>
                        </div>

                        {/* Lifetime Plan */}
                        <div className="p-8 bg-gradient-to-br from-[#1C1D21] via-[#2A0606] to-[#300809] text-[#F5F5F7] rounded-3xl flex flex-col border-2 border-accent-dark dark:border-accent shadow-card-dark">
                            <h3 className="text-xl font-bold mb-2">Vitalício</h3>
                            <div className="mb-6">
                                <div className="flex items-baseline gap-1 text-white">
                                    <span className="text-slate-400 text-lg font-bold">R$</span>
                                    <span className="text-5xl font-black">237</span>
                                    <span className="text-slate-400 font-bold">,90</span>
                                </div>
                                <p className="text-xs text-slate-400 mt-1">Pagamento único • sem mensalidades</p>
                            </div>
                            <p className="text-slate-300 text-sm mb-8">Acesso enquanto a plataforma MedStudium estiver em operação.</p>
                            <ul className="space-y-4 mb-8 flex-1">
                                {[
                                    'Tudo do Premium Mensal',
                                    'Sem renovação automática',
                                    'Atualizações do plano inclusas',
                                    'Exportação integral de dados garantida',
                                ].map((f) => (
                                    <li key={f} className="flex items-center gap-3 text-sm font-medium text-slate-200">
                                        <CheckCircle2 size={16} className="text-emerald-400 shrink-0" aria-hidden="true" />
                                        <span>{f}</span>
                                    </li>
                                ))}
                            </ul>
                            <button
                                type="button"
                                onClick={() => onNavigate(View.SIGNUP)}
                                className="w-full py-3 rounded-xl bg-white hover:bg-slate-100 text-slate-900 font-bold text-sm transition-colors"
                            >
                                Criar Conta e Comprar
                            </button>
                        </div>
                    </div>
                </div>
            </section>

            {/* Guarantee Section (CDC Art. 49) */}
            <section id="guarantee" className="py-20 bg-slate-50 dark:bg-surface-dark/50">
                <div className="container mx-auto px-6 max-w-4xl">
                    <div className="bg-white dark:bg-background-dark p-8 md:p-14 rounded-3xl border border-slate-200 dark:border-border-dark flex flex-col md:flex-row items-center gap-10 text-center md:text-left shadow-lg">
                        <div className="size-28 shrink-0 bg-primary/10 dark:bg-primary-light/10 rounded-full flex items-center justify-center relative">
                            <span className="material-symbols-outlined text-primary-dark dark:text-primary-light text-5xl filled" aria-hidden="true">verified_user</span>
                            <div className="absolute -bottom-2 bg-[#047857] text-white text-[11px] font-black px-3 py-1 rounded-full uppercase">7 Dias</div>
                        </div>
                        <div>
                            <h2 className="font-display text-2xl sm:text-3xl font-extrabold mb-3">Direito de Arrependimento — 7 Dias (CDC Art. 49)</h2>
                            <p className="text-ink-secondary dark:text-text-secondary text-base mb-5 leading-relaxed">
                                Nos termos do art. 49 do Código de Defesa do Consumidor e do Decreto nº 7.962/2013, você pode desistir de qualquer plano pago (mensal ou vitalício) em até <strong>7 dias corridos</strong> após o pagamento, com reembolso integral e sem justificativa.
                            </p>
                            <div className="flex flex-wrap items-center justify-center md:justify-start gap-4 text-sm">
                                <span className="inline-flex items-center gap-1.5 text-accent-dark dark:text-accent font-bold">
                                    <CheckCircle2 size={18} aria-hidden="true" />
                                    Solicitação em até 5 dias úteis
                                </span>
                                <Link to="/reembolso" className="text-primary-dark dark:text-primary-light font-bold hover:underline">
                                    Ver Política de Cancelamento e Reembolso
                                </Link>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            {/* FAQ */}
            <section className="py-24">
                <div className="container mx-auto px-6 max-w-3xl">
                    <div className="text-center mb-16">
                        <div className="size-12 bg-primary/10 dark:bg-primary-light/10 rounded-2xl flex items-center justify-center mx-auto mb-6 text-primary-dark dark:text-primary-light">
                            <HelpCircle size={28} aria-hidden="true" />
                        </div>
                        <h2 className="text-3xl sm:text-4xl font-extrabold mb-4">Perguntas Frequentes</h2>
                        <p className="text-slate-600 dark:text-slate-300">Tire suas dúvidas antes de começar.</p>
                    </div>

                    <div className="space-y-4">
                        {[
                            { q: 'O que é o SRS do MedStudium?', a: 'SRS significa Sistema de Repetição Espaçada. Ele calcula os intervalos ideais para você revisar cada tema com base no seu desempenho e na data da sua prova.' },
                            { q: 'Posso usar no celular e no computador?', a: 'Sim! O MedStudium é responsivo e funciona em navegadores de smartphones, tablets e desktops.' },
                            { q: 'E se eu quiser cancelar ou pedir reembolso?', a: 'No plano mensal, você pode cancelar a qualquer momento sem multa em Configurações → Meu Plano. Em até 7 dias corridos do pagamento (mensal ou vitalício), você pode solicitar reembolso integral pelo direito de arrependimento (art. 49 do CDC).' },
                            { q: 'O que acontece quando atinjo o limite de 10 temas no plano gratuito?', a: 'Você continua acessando e revisando os temas já criados, e pode fazer upgrade quando quiser cadastrar novos temas.' },
                            { q: 'Posso exportar ou excluir meus dados?', a: 'Sim! Em Configurações → Privacidade & Dados você pode exportar seus dados em JSON gratuitamente e solicitar a exclusão definitiva da conta.' },
                        ].map((faq) => (
                            <details key={faq.q} className="group bg-white dark:bg-surface-dark rounded-2xl border border-slate-200 dark:border-border-dark overflow-hidden">
                                <summary className="p-6 cursor-pointer list-none flex items-center justify-between font-bold text-base sm:text-lg select-none gap-4">
                                    <span>{faq.q}</span>
                                    <ChevronRight size={20} className="group-open:rotate-90 transition-transform text-primary-dark dark:text-primary-light shrink-0" aria-hidden="true" />
                                </summary>
                                <div className="px-6 pb-6 text-slate-600 dark:text-slate-300 leading-relaxed text-sm sm:text-base">
                                    {faq.a}
                                </div>
                            </details>
                        ))}
                    </div>
                </div>
            </section>

            {/* Final CTA */}
            <section className="py-24 relative overflow-hidden bg-gradient-to-br from-[#1C1D21] via-[#2A0A0E] to-[#300809]">
                <div className="container mx-auto px-6 text-center text-white">
                    <h2 className="font-display text-3xl sm:text-5xl font-black mb-6 leading-tight">Organize seus estudos com método e clareza.</h2>
                    <p className="text-lg text-white/90 max-w-2xl mx-auto mb-10 font-medium">
                        Comece no plano gratuito e evolua para o Premium quando precisar de temas ilimitados.
                    </p>
                    <div className="flex flex-col sm:flex-row items-center justify-center gap-6">
                        <button
                            type="button"
                            onClick={() => onNavigate(View.SIGNUP)}
                            className="w-full sm:w-auto px-10 py-4 bg-primary hover:bg-primary-dark text-white font-display rounded-full font-black text-lg transition-all shadow-glow-primary"
                        >
                            Criar Minha Conta Grátis
                        </button>
                        <div className="flex items-center gap-2 text-white font-bold text-sm">
                            <CheckCircle2 size={20} aria-hidden="true" />
                            Sem cartão de crédito necessário
                        </div>
                    </div>
                </div>
            </section>

            {/* Footer (CDC / Decreto 7.962 / Aviso Educacional CFM 2.454/2026) */}
            <footer id="contact" className="bg-slate-50 dark:bg-background-dark pt-16 pb-10 border-t border-slate-200 dark:border-border-dark">
                <div className="container mx-auto px-6 space-y-8">
                    <div className="grid md:grid-cols-3 gap-8">
                        <div className="space-y-4">
                            <span className="inline-flex items-center h-9 px-2.5 py-1.5 rounded-xl bg-[#1C1D21] dark:bg-transparent dark:px-0 dark:py-0">
                                <img src="/logo.svg" className="h-full w-auto object-contain" alt="MedStudium" />
                            </span>
                            <p className="text-slate-600 dark:text-slate-300 text-sm leading-relaxed">
                                Plataforma exclusivamente educacional de apoio ao estudo para residência médica. Não substitui orientação médica, diagnóstico ou conduta clínica.
                            </p>
                        </div>

                        <div className="space-y-3">
                            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Legal e Privacidade</h3>
                            <ul className="space-y-2 text-sm font-medium text-ink dark:text-[#F5F5F7]">
                                <li><Link to="/termos" className="hover:text-primary-dark dark:hover:text-primary-light hover:underline">Termos de Uso</Link></li>
                                <li><Link to="/privacidade" className="hover:text-primary-dark dark:hover:text-primary-light hover:underline">Política de Privacidade (LGPD)</Link></li>
                                <li><Link to="/reembolso" className="hover:text-primary-dark dark:hover:text-primary-light hover:underline">Cancelamento e Reembolso (CDC)</Link></li>
                            </ul>
                        </div>

                        <div className="space-y-3">
                            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Fornecedor e Contato</h3>
                            <div className="text-xs text-slate-600 dark:text-slate-300 space-y-1 leading-relaxed">
                                <p><strong>Razão Social:</strong> [RAZÃO SOCIAL]</p>
                                <p><strong>CNPJ:</strong> [CNPJ]</p>
                                <p><strong>Endereço:</strong> [ENDEREÇO]</p>
                                <p><strong>Suporte:</strong> [E-MAIL SUPORTE]</p>
                                <p><strong>Privacidade / DPO:</strong> [E-MAIL DPO/PRIVACIDADE]</p>
                            </div>
                        </div>
                    </div>

                    <hr className="border-slate-200 dark:border-border-dark" />

                    <div className="flex flex-col md:flex-row justify-between items-center gap-4 text-slate-500 dark:text-slate-400 text-xs font-medium">
                        <p>© 2026 MedStudium. Todos os direitos reservados.</p>
                        <p>Uso educacional — verifique sempre diretrizes clínicas oficiais.</p>
                    </div>
                </div>
            </footer>
        </div>
    );
};

export default LandingPage;
