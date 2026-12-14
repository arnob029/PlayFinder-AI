import * as React from "react";
import { Button } from "./Button";

export function Skeleton({ className = "" }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`animate-pulse rounded-sm bg-bg-surface-muted ${className}`.trim()}
    />
  );
}

export interface EmptyStateProps {
  title: string;
  description?: string;
  action?: React.ReactNode;
}

export function EmptyState({ title, description, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center rounded-md border border-border-subtle bg-bg-surface px-6 py-10 text-center">
      <p className="text-base font-medium text-text-primary">{title}</p>
      {description ? (
        <p className="mt-1 max-w-md text-sm text-text-secondary">
          {description}
        </p>
      ) : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

export interface ErrorBannerProps {
  message: string;
  retryLabel?: string;
  onRetry?: () => void;
}

export function ErrorBanner({
  message,
  retryLabel,
  onRetry,
}: ErrorBannerProps) {
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-status-error-border bg-status-error-bg px-4 py-3 text-sm text-status-error-text"
    >
      <span className="font-medium">{message}</span>
      {onRetry && retryLabel ? (
        <Button variant="secondary" size="sm" onClick={onRetry}>
          {retryLabel}
        </Button>
      ) : null}
    </div>
  );
}

export type ToastTone = "success" | "warning" | "error" | "info";

export interface ToastProps {
  tone?: ToastTone;
  message: string;
  dismissLabel: string;
  onDismiss?: () => void;
}

const TOAST_CLASSES: Record<ToastTone, string> = {
  success:
    "border-status-success-border bg-status-success-bg text-status-success-text",
  warning:
    "border-status-warning-border bg-status-warning-bg text-status-warning-text",
  error: "border-status-error-border bg-status-error-bg text-status-error-text",
  info: "border-status-info-border bg-status-info-bg text-status-info-text",
};

export function Toast({
  tone = "info",
  message,
  dismissLabel,
  onDismiss,
}: ToastProps) {
  const isError = tone === "error";

  return (
    <div
      role={isError ? "alert" : "status"}
      aria-live={isError ? "assertive" : "polite"}
      className={`flex items-center justify-between gap-3 rounded-md border px-4 py-3 text-sm shadow-sm ${TOAST_CLASSES[tone]}`}
    >
      <span className="font-medium">{message}</span>
      {onDismiss ? (
        <button
          type="button"
          onClick={onDismiss}
          aria-label={dismissLabel}
          className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-xs px-2 text-xs font-medium hover:opacity-80"
        >
          ✕
        </button>
      ) : null}
    </div>
  );
}