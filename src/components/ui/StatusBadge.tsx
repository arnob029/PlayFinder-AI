import * as React from "react";

export type StatusBadgeTone =
  | "success"
  | "warning"
  | "error"
  | "info"
  | "unavailable"
  | "neutral";

export interface StatusBadgeProps {
  tone?: StatusBadgeTone;
  size?: "sm" | "md";
  className?: string;
  children: React.ReactNode;
}

const TONE_CLASSES: Record<StatusBadgeTone, string> = {
  success:
    "bg-status-success-bg text-status-success-text border-status-success-border",
  warning:
    "bg-status-warning-bg text-status-warning-text border-status-warning-border",
  error: "bg-status-error-bg text-status-error-text border-status-error-border",
  info: "bg-status-info-bg text-status-info-text border-status-info-border",
  unavailable:
    "bg-status-unavailable-bg text-status-unavailable-text border-status-unavailable-border",
  neutral: "bg-bg-surface-muted text-text-primary border-border-subtle",
};

export function StatusBadge({
  tone = "neutral",
  size = "sm",
  className = "",
  children,
}: StatusBadgeProps) {
  const sizeClass =
    size === "sm"
      ? "rounded-xs px-2 py-0.5 text-xs"
      : "rounded-sm px-2.5 py-1 text-xs";

  return (
    <span
      className={`inline-flex items-center border font-medium ${TONE_CLASSES[tone]} ${sizeClass} ${className}`.trim()}
    >
      {children}
    </span>
  );
}
