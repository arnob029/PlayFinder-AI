"use client";

import { useLocale, useTranslations } from "next-intl";
import { CheckoutPanel } from "./CheckoutPanel";
import { continueBookingPayment } from "@/lib/payments/actions";
import type { PaymentOptions } from "@/lib/payments/types";

export function ContinuePayment({ bookingId, options, retry }: { bookingId: string; options: PaymentOptions; retry: boolean }) {
  const t = useTranslations("payments");
  const locale = useLocale();
  return (
    <section className="space-y-3 rounded-2xl border border-border-subtle bg-bg-surface p-5">
      <h2 className="text-h3">{t("continue.title")}</h2>
      <CheckoutPanel options={options} submitLabel={retry ? t("continue.try_again") : t("continue.cta")}
        onSubmit={(provider, method) => continueBookingPayment({ bookingId, provider, method, locale })} />
    </section>
  );
}
