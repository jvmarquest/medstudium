import React, { useEffect, useId, useRef } from 'react';

interface ModalBaseProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
  maxWidthClass?: string;
  hideHeader?: boolean;
  closeOnBackdrop?: boolean;
  ariaLabel?: string;
}

export const ModalBase: React.FC<ModalBaseProps> = ({
  isOpen,
  onClose,
  title,
  children,
  maxWidthClass = 'max-w-sm',
  hideHeader = false,
  closeOnBackdrop = true,
  ariaLabel,
}) => {
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    previousFocusRef.current = document.activeElement as HTMLElement | null;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onClose();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    const focusTimer = window.setTimeout(() => {
      dialogRef.current?.focus();
    }, 10);

    return () => {
      window.clearTimeout(focusTimer);
      document.removeEventListener('keydown', handleKeyDown);
      previousFocusRef.current?.focus?.();
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
      onClick={closeOnBackdrop ? onClose : undefined}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={!hideHeader && title ? titleId : undefined}
        aria-label={hideHeader || !title ? ariaLabel || 'Diálogo' : undefined}
        onClick={(e) => e.stopPropagation()}
        className={`bg-surface-light dark:bg-card-dark rounded-2xl shadow-2xl dark:shadow-card-dark w-full ${maxWidthClass} overflow-hidden border border-border-light dark:border-border-dark outline-none max-h-[90vh] flex flex-col`}
      >
        {!hideHeader && title && (
          <div className="px-5 py-4 border-b border-border-light dark:border-border-dark flex items-center justify-between gap-3 shrink-0">
            <h3 id={titleId} className="font-display text-lg font-bold text-ink dark:text-[#F5F5F7] leading-tight">
              {title}
            </h3>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar"
              className="p-1.5 rounded-full text-ink-secondary dark:text-text-secondary hover:text-ink dark:hover:text-white hover:bg-surface-subtle dark:hover:bg-surface-highlight transition-colors"
            >
              <span className="material-symbols-outlined text-xl" aria-hidden="true">
                close
              </span>
            </button>
          </div>
        )}
        <div className="overflow-y-auto flex-1">{children}</div>
      </div>
    </div>
  );
};
