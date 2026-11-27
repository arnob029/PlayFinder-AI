import {
  DEFAULT_TIMEZONE,
  INTL_LOCALE_MAP,
  type AppLocale,
} from "./config";

function toDate(input: Date | string | number): Date {
  const date = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(date.getTime())) {
    throw new RangeError("Invalid date input");
  }
  return date;
}

export function formatDate(
  input: Date | string | number,
  locale: AppLocale,
  options?: { timeZone?: string; style?: "short" | "long" },
): string {
  const date = toDate(input);
  const timeZone = options?.timeZone ?? DEFAULT_TIMEZONE;
  const style = options?.style ?? "short";

  return new Intl.DateTimeFormat(INTL_LOCALE_MAP[locale], {
    timeZone,
    day: "numeric",
    month: style === "long" ? "long" : "short",
    year: "numeric",
    ...(style === "long" ? { weekday: "long" } : {}),
  }).format(date);
}

export function formatTime(
  input: Date | string | number,
  locale: AppLocale,
  options?: { timeZone?: string },
): string {
  const date = toDate(input);
  const timeZone = options?.timeZone ?? DEFAULT_TIMEZONE;

  return new Intl.DateTimeFormat(INTL_LOCALE_MAP[locale], {
    timeZone,
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(date);
}

export function formatDateTime(
  input: Date | string | number,
  locale: AppLocale,
  options?: { timeZone?: string; style?: "short" | "long" },
): string {
  const datePart = formatDate(input, locale, options);
  const timePart = formatTime(input, locale, options);
  return `${datePart}, ${timePart}`;
}

export function formatNumber(
  value: number,
  locale: AppLocale,
  options?: Intl.NumberFormatOptions,
): string {
  return new Intl.NumberFormat(INTL_LOCALE_MAP[locale], options).format(value);
}

/**
 * Formats an integer amount in smallest currency unit (paisa) as BDT (`৳`)
 * using locale-aware Intl.NumberFormat (`en-BD` / `bn-BD`).
 */
export function formatBdtFromPaisa(
  amountInPaisa: number,
  locale: AppLocale,
): string {
  const amountInBdt = amountInPaisa / 100;
  const hasFraction = !Number.isInteger(amountInBdt);

  return new Intl.NumberFormat(INTL_LOCALE_MAP[locale], {
    style: "currency",
    currency: "BDT",
    currencyDisplay: "narrowSymbol",
    minimumFractionDigits: hasFraction ? 2 : 0,
    maximumFractionDigits: hasFraction ? 2 : 0,
  }).format(amountInBdt);
}
