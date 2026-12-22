"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { PAYMENT_METHODS, type PaymentMethod, type PaymentOptions, type PaymentProviderId } from "@/lib/payments/types";
import type { CheckoutResult } from "@/lib/payments/actions";

/**
 * Payment choice shared by new bookings and "continue payment". The demo provider and the ShurjoPay sandbox
 * are presented as different things; the demo never claims a wallet, card network or gateway processed it.
 */
export function CheckoutPanel({ options, submitLabel, disabled = false, onSubmit }: {
  options: PaymentOptions; submitLabel: string; disabled?: boolean;
  onSubmit: (provider: PaymentProviderId, method: PaymentMethod | "gateway") => Promise<CheckoutResult>;
}) {
  const t = useTranslations("payments");
  const router = useRouter();
  const [provider, setProvider] = React.useState<PaymentProviderId>(options.defaultProvider);
  const [method, setMethod] = React.useState<PaymentMethod>("bkash");
  const [pending, setPending] = React.useState(false);
  const [error, setError] = React.useState<Extract<CheckoutResult, { ok: false }>["error"] | null>(null);
  const busy = React.useRef(false);

  async function submit() {
    if (busy.current || disabled) return;
    busy.current = true; setPending(true); setError(null);
    try {
      const result = await onSubmit(provider, provider === "demo_simulated" ? method : "gateway");
      if (!result.ok) {
        setError(result.error);
        if (result.bookingId && result.error === "gateway_unavailable") router.refresh();
        return;
      }
      if (result.next === "gateway") window.location.assign(result.url); else router.push(result.url);
    } catch {
      setError("failed");
    } finally {
      busy.current = false; setPending(false);
    }
  }

  return (
    <div className="space-y-4" data-testid="checkout-panel">
      {options.providers.length > 1 && (
        <fieldset className="space-y-2">
          <legend className="text-sm font-medium">{t("choose_provider")}</legend>
          {options.providers.map((item) => (
            <label key={item} className="flex min-h-11 items-center gap-3 rounded-md border border-border-subtle px-3 text-sm">
              <input type="radio" name="payment-provider" value={item} checked={provider === item} onChange={() => setProvider(item)} />
              {t(`providers.${item}`)}
            </label>
          ))}
        </fieldset>
      )}
      {provider === "demo_simulated" && (
        <fieldset className="space-y-2">
          <legend className="text-sm font-medium">{t("choose_method")}</legend>
          <div className="grid grid-cols-2 gap-2">
            {PAYMENT_METHODS.map((item) => (
              <label key={item} className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-md border px-3 text-sm ${method === item ? "border-brand-primary bg-brand-primary-subtle font-semibold" : "border-border-subtle"}`}>
                <input type="radio" name="payment-method" value={item} checked={method === item} onChange={() => setMethod(item)} />
                {t(`methods.${item}`)}
              </label>
            ))}
          </div>
        </fieldset>
      )}
      <p className="rounded-sm bg-bg-surface-muted p-3 text-xs text-text-secondary" data-testid="payment-notice">
        {provider === "demo_simulated" ? t("notice_demo") : t("notice_gateway")}
      </p>
      {error && <p role="alert" className="text-sm text-status-error-text">{t(`errors.${error}`)}</p>}
      <button type="button" onClick={submit} disabled={pending || disabled} data-testid="pay-and-book"
        className="inline-flex min-h-[48px] w-full items-center justify-center rounded-full bg-brand-accent px-4 text-sm font-bold text-brand-primary transition-colors hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-60">
        {pending ? t("paying") : submitLabel}
      </button>
    </div>
  );
}
