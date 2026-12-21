import type { ReactNode } from "react";

type StateIcon = "mail" | "check" | "alert" | "lock";

const ICONS: Record<StateIcon, ReactNode> = {
  mail: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" /></>,
  check: <><circle cx="12" cy="12" r="9" /><path d="m8 12.5 2.8 2.8L16 9.5" /></>,
  alert: <><path d="M12 3 2.5 20h19L12 3Z" /><path d="M12 10v4M12 17.2v.1" /></>,
  lock: <><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></>,
};

/** Centered state card used by the verification and password-recovery screens (decorative icon only). */
export function AuthStateFrame({ icon, children }: { icon: StateIcon; children: ReactNode }) {
  return (
    <main className="auth-state-bg px-4 py-10 sm:py-16">
      <div className="auth-state-card mx-auto w-full max-w-lg rounded-3xl border border-border-subtle bg-bg-surface p-6 shadow-md sm:p-10">
        <div className={`mx-auto mb-6 flex size-16 items-center justify-center rounded-full ${icon === "alert" ? "bg-status-warning-bg text-status-warning-text" : "bg-brand-accent-subtle text-brand-primary"}`}>
          <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{ICONS[icon]}</svg>
        </div>
        {children}
      </div>
    </main>
  );
}
