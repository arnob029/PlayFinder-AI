import * as React from "react";

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectProps
  extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label: string;
  options: SelectOption[];
  placeholder?: string;
  helperText?: string;
  error?: string;
}

export function Select({
  id,
  label,
  options,
  placeholder,
  helperText,
  error,
  required,
  className = "",
  "aria-describedby": externalDescribedBy,
  ...props
}: SelectProps) {
  const generatedId = React.useId();
  const selectId = id ?? generatedId;

  const helperId = helperText ? `${selectId}-helper` : undefined;
  const errorId = error ? `${selectId}-error` : undefined;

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
        htmlFor={selectId}
        className="text-sm font-medium text-text-primary"
      >
        {label}
        {required ? (
          <span aria-hidden="true" className="ml-1 text-status-error-text">
            *
          </span>
        ) : null}
      </label>

      <select
        id={selectId}
        required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={`min-h-[44px] w-full rounded-sm px-3 text-sm text-text-primary transition-colors md:min-h-[40px] ${
          error
            ? "border border-status-error-text bg-status-error-bg"
            : "border border-border-strong bg-bg-surface focus:border-brand-primary"
        } disabled:cursor-not-allowed disabled:bg-bg-surface-muted disabled:opacity-60 ${className}`.trim()}
        {...props}
      >
        {placeholder ? (
          <option value="" disabled>
            {placeholder}
          </option>
        ) : null}

        {options.map((option) => (
          <option
            key={option.value}
            value={option.value}
            disabled={option.disabled}
          >
            {option.label}
          </option>
        ))}
      </select>

      {error ? (
        <p
          id={errorId}
          role="alert"
          className="text-xs font-medium text-status-error-text"
        >
          {error}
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