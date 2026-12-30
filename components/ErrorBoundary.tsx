import React, { Component, ErrorInfo, ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
}

class ErrorBoundary extends Component<Props, State> {
  public declare props: Readonly<Props>;
  public state: State = {
    hasError: false,
  };

  public static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    if (import.meta.env.DEV) {
      console.error('Uncaught error:', error, errorInfo);
    }
  }

  private handleReload = () => {
    window.location.reload();
  };

  private handleGoHome = () => {
    window.location.href = '/';
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen w-full flex items-center justify-center p-6 bg-background-light dark:bg-background-dark text-ink dark:text-[#F5F5F7]">
          <div className="w-full max-w-md bg-surface-light dark:bg-card-dark border border-border-light dark:border-border-dark rounded-2xl shadow-xl dark:shadow-card-dark p-8 text-center">
            <div className="size-16 mx-auto mb-5 rounded-full bg-[#FEF2F2] dark:bg-[#2D1216] flex items-center justify-center text-[#B91C1C] dark:text-[#F87171]">
              <span className="material-symbols-outlined text-4xl" aria-hidden="true">
                error_outline
              </span>
            </div>
            <h1 className="font-display text-2xl font-extrabold mb-2">Algo deu errado</h1>
            <p className="text-sm text-ink-secondary dark:text-text-secondary leading-relaxed mb-6">
              Ocorreu uma falha inesperada ao exibir esta tela. Seus dados salvos permanecem protegidos.
            </p>
            <div className="flex flex-col sm:flex-row gap-3">
              <button
                type="button"
                onClick={this.handleReload}
                className="flex-1 py-3 px-4 rounded-xl bg-primary hover:bg-primary-dark text-white font-display font-bold text-sm transition-colors shadow-glow-primary"
              >
                Recarregar
              </button>
              <button
                type="button"
                onClick={this.handleGoHome}
                className="flex-1 py-3 px-4 rounded-xl bg-surface-subtle hover:bg-[#E5E7EB] dark:bg-surface-highlight dark:hover:bg-[#454854] text-ink dark:text-[#F5F5F7] border border-border-light dark:border-border-dark-strong font-bold text-sm transition-colors"
              >
                Voltar ao Início
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
