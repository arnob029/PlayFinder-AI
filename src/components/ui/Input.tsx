import * as React from "react";

export interface InputProps
  extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
  helperText?: string;
  error?: string;
}

export function Input({
  id,
  label,
  helperText,
  error,
  required,
  className = "",
  "aria-describedby": externalDescribedBy,
  ...props
}: InputProps) {
  const generatedId = React.useId();
  const inputId = id ?? generatedId;

  const helperId = helperText ? `${inputId}-helper` : undefined;
  const errorId = error ? `${inputId}-error` : undefined;

  const describedBy = [
    ...new Set(
      [externalDescribedBy, errorId, helperId]
        .filter((value): value is string => Boolean(value))
        .flatMap((value) => value.trim().split(/\s+/))
        .filter(Boolean),
    ),
  ].join(" ") || undefined;

  return (
    <div className="flex flex-col gap-1.5">
      <label
        htmlFor={inputId}
        className="text-sm font-medium text-text-primary"
      >
        {label}
        {required ? (
          <span aria-hidden="true" className="ml-1 text-status-error-text">
            *
          </span>
        ) : null}
      </label>

      <input
        id={inputId}
        required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={`min-h-[44px] w-full rounded-sm px-3 text-sm text-text-primary transition-colors placeholder:text-text-secondary md:min-h-[40px] ${
          error
            ? "border border-status-error-text bg-status-error-bg"
            : "border border-border-strong bg-bg-surface focus:border-brand-primary"
        } disabled:cursor-not-allowed disabled:bg-bg-surface-muted disabled:opacity-60 ${className}`.trim()}
        {...props}
      />

      {error ? (
        <p
          id={errorId}
          role="alert"
          className="flex items-center gap-1.5 text-xs font-medium text-status-error-text"
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 20 20"
            fill="currentColor"
            className="h-4 w-4 shrink-0"
          >
            <path
              fillRule="evenodd"
              d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-8-4a.75.75 0 01.75.75v3.5a.75.75 0 01-1.5 0v-3.5a.75.75 0 011.5 0zm0 7.75a1 1 0 100-2 1 1 0 000 2z"
              clipRule="evenodd"
            />
          </svg>
          <span>{error}</span>
        </p>
      ) : null}

      {helperText ? (
        <p id={helperId} className="text-xs text-text-secondary">
          {helperText}
        </p>
      ) : null}
    </div>
  );
}