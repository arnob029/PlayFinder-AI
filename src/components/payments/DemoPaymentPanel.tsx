"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { simulateBookingPayment } from "@/lib/payments/actions";

export function DemoPaymentPanel({ paymentId, bookingId, method, amount }: { paymentId: string; bookingId: string; method: string; amount: string }) {
  const t = useTranslations("payments");
  const router = useRouter();
  const locale = useLocale();
  const [pending, setPending] = React.useState<string | null>(null);
  const [error, setError] = React.useState(false);
  const busy = React.useRef(false);

  async function run(outcome: "successful" | "failed" | "cancelled") {
    if (busy.current) return;
    busy.current = true; setPending(outcome); setError(false);
    try {
      const result = await simulateBookingPayment({ paymentId, outcome });
      if (result === "error") { setError(true); return; }
      router.push(`/${locale}/dashboard/bookings/${bookingId}`);
      router.refresh();
    } catch { setError(true); } finally { busy.current = false; setPending(null); }
  }

  const base = "inline-flex min-h-12 w-full items-center justify-center rounded-full px-5 text-sm font-bold disabled:opacity-60";
  return (
    <section className="space-y-4 rounded-2xl border-2 border-dashed border-status-warning-border bg-status-warning-bg p-5 text-status-warning-text" data-testid="demo-payment" aria-labelledby="demo-pay-title">
      <p className="text-xs font-bold uppercase tracking-wide">{t("demo.banner")}</p>
      <h2 id="demo-pay-title" className="text-h3">{t("demo.title")}</h2>
      <p className="text-sm">{t("demo.body")}</p>
      <p className="text-sm font-semibold">{t("demo.selected_method", { method: t(`methods.${method}`) })} · {amount}</p>
      <div className="grid gap-3 sm:grid-cols-3">
        <button type="button" disabled={pending !== null} onClick={() => run("successful")} data-testid="simulate-success" className={`${base} bg-brand-primary text-white`}>{pending === "successful" ? t("demo.working") : t("demo.success")}</button>
        <button type="button" disabled={pending !== null} onClick={() => run("failed")} data-testid="simulate-fail" className={`${base} border border-status-error-border bg-bg-surface text-status-error-text`}>{pending === "failed" ? t("demo.working") : t("demo.fail")}</button>
        <button type="button" disabled={pending !== null} onClick={() => run("cancelled")} data-testid="simulate-cancel" className={`${base} border border-border-strong bg-bg-surface text-text-primary`}>{pending === "cancelled" ? t("demo.working") : t("demo.cancel")}</button>
      </div>
      {error && <p role="alert" className="text-sm font-semibold text-status-error-text">{t("demo.error")}</p>}
    </section>
  );
}
