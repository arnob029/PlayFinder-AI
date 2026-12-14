"use client";

import * as React from "react";

interface DiscoverFilterPanelProps {
  labels: {
    title: string;
    clear_all: string;
    close: string;
    show_results: string;
  };
  onReset: () => void;
  children: React.ReactNode;
}

export function DiscoverFilterPanel({ labels, onReset, children }: DiscoverFilterPanelProps) {
  const [open, setOpen] = React.useState(false);
  const triggerRef = React.useRef<HTMLButtonElement>(null);
  const dialogRef = React.useRef<HTMLDialogElement>(null);
  const closeRef = React.useRef<HTMLButtonElement>(null);
  const resultsRef = React.useRef<HTMLButtonElement>(null);
  const dialogId = React.useId();

  React.useEffect(() => {
    if (!open) return;

    const dialog = dialogRef.current;
    if (!dialog?.open) return;

    const wideViewport = window.matchMedia("(min-width: 40rem)");
    function closeOnWideViewport(event: MediaQueryListEvent) {
      if (event.matches) dialog?.close();
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    wideViewport.addEventListener("change", closeOnWideViewport);
    return () => {
      wideViewport.removeEventListener("change", closeOnWideViewport);
      document.body.style.overflow = previousOverflow;
    };
  }, [open]);

  const reset = (
    <button
      type="button"
      onClick={onReset}
      className="min-h-[44px] text-sm font-medium text-brand-primary hover:underline"
    >
      {labels.clear_all}
    </button>
  );

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={dialogId}
        onClick={() => {
          dialogRef.current?.showModal();
          setOpen(true);
        }}
        className="min-h-[44px] rounded-md border border-border-strong bg-bg-surface px-4 text-sm font-semibold text-brand-primary hover:bg-bg-surface-muted sm:hidden"
      >
        {labels.title}
      </button>

      {!open && (
        <div className="hidden rounded-md border border-border-subtle bg-bg-surface p-5 sm:block">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 className="font-semibold text-text-primary">{labels.title}</h2>
            {reset}
          </div>
          {children}
        </div>
      )}

      <dialog
        ref={dialogRef}
        id={dialogId}
        aria-labelledby={`${dialogId}-title`}
        onClose={() => {
          setOpen(false);
          triggerRef.current?.focus();
        }}
        onKeyDown={(event) => {
          if (event.key !== "Tab") return;
          const currentBoundary = event.shiftKey ? closeRef.current : resultsRef.current;
          if (event.target !== currentBoundary) return;

          event.preventDefault();
          const nextBoundary = event.shiftKey ? resultsRef.current : closeRef.current;
          nextBoundary?.focus();
        }}
        className="fixed inset-x-0 top-auto bottom-0 m-0 max-h-[85dvh] w-full max-w-none flex-col rounded-t-xl border border-border-subtle bg-bg-surface text-text-primary shadow-lg backdrop:bg-text-primary/40 open:flex"
      >
        <header className="flex shrink-0 items-center justify-between gap-3 border-b border-border-subtle px-4 py-2">
          <h2 id={`${dialogId}-title`} className="font-semibold">{labels.title}</h2>
          <button
            ref={closeRef}
            type="button"
            aria-label={labels.close}
            onClick={() => dialogRef.current?.close()}
            className="min-h-[44px] min-w-[44px] rounded-sm text-xl hover:bg-bg-surface-muted"
          >
            <span aria-hidden="true">×</span>
          </button>
        </header>
        <div className="overflow-y-auto overscroll-contain p-4">
          {open && children}
        </div>
        <footer className="flex shrink-0 items-center justify-between gap-4 border-t border-border-subtle px-4 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
          {reset}
          <button
            ref={resultsRef}
            type="button"
            onClick={() => dialogRef.current?.close()}
            className="min-h-[44px] rounded-sm bg-brand-primary px-4 text-sm font-medium text-white hover:bg-brand-primary-hover"
          >
            {labels.show_results}
          </button>
        </footer>
      </dialog>
    </>
  );
}
