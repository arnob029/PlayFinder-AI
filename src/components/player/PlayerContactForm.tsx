"use client";

import * as React from "react";
import { useTranslations } from "next-intl";
import { saveMyPlayerContact, type MyPlayerContact } from "@/lib/data/services/player-contact";
import { formatPhoneDisplay, normalizePhone } from "@/lib/data/services/player-contact-format";

export function PlayerContactForm({ initial }: { initial: MyPlayerContact | null }) {
  const t = useTranslations("players.contact");
  const [phone, setPhone] = React.useState(initial?.phone ?? "");
  const [share, setShare] = React.useState(initial?.share ?? false);
  const [consent, setConsent] = React.useState(initial?.whatsappConsent ?? false);
  const [saved, setSaved] = React.useState(initial);
  const [state, setState] = React.useState<"idle" | "pending" | "saved" | "duplicate" | "invalid" | "error">("idle");
  const busy = React.useRef(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy.current) return;
    if (phone.trim() && !normalizePhone(phone)) { setState("invalid"); return; }
    busy.current = true; setState("pending");
    try {
      const result = await saveMyPlayerContact({ phone, share, whatsappConsent: consent });
      setState(result);
      if (result === "saved") {
        const normalized = normalizePhone(phone);
        setSaved(normalized ? { phone: normalized, share, whatsappConsent: consent, whatsappVerified: saved?.phone === normalized && saved.whatsappVerified } : null);
        if (normalized) setPhone(normalized); else { setShare(false); setConsent(false); }
      }
    } catch { setState("error"); } finally { busy.current = false; }
  }
  const input = "min-h-11 w-full rounded-md border border-border-strong bg-bg-surface px-3 text-sm text-text-primary";
  return (
    <section aria-labelledby="my-contact-heading" className="mt-8 space-y-3" data-testid="player-contact-form">
      <h3 id="my-contact-heading" className="text-h3">{t("manage_heading")}</h3>
      <form onSubmit={submit} className="space-y-3" noValidate>
        <label className="block text-sm font-medium" htmlFor="my-contact-phone">{t("number")}
          <input id="my-contact-phone" type="tel" dir="ltr" inputMode="tel" autoComplete="tel" maxLength={24} value={phone} onChange={(e) => { setPhone(e.target.value); setState("idle"); }} className={`${input} mt-1.5 font-normal`} />
        </label>
        <p className="text-xs text-text-secondary">{t("number_help")}</p>
        <label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={share} onChange={(e) => setShare(e.target.checked)} className="mt-1" />{t("share_label")}</label>
        <label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-1" />{t("whatsapp_consent_label")}</label>
        {saved && <p className="text-sm text-text-secondary" data-testid="whatsapp-state">{saved.whatsappVerified ? t("whatsapp_verified_state") : t("whatsapp_unverified_state")} · {formatPhoneDisplay(saved.phone)}</p>}
        <button type="submit" disabled={state === "pending"} className="inline-flex min-h-11 items-center rounded-full border border-transparent bg-brand-accent px-5 text-sm font-bold text-brand-primary hover:brightness-95 disabled:opacity-60">{state === "pending" ? t("saving") : t("save")}</button>
        {state === "saved" && <p role="status" className="text-sm text-status-success-text">{t("saved")}</p>}
        {state === "invalid" && <p role="alert" className="text-sm text-status-error-text">{t("invalid")}</p>}
        {state === "duplicate" && <p role="alert" className="text-sm text-status-error-text">{t("duplicate")}</p>}
        {state === "error" && <p role="alert" className="text-sm text-status-error-text">{t("failed")}</p>}
      </form>
    </section>
  );
}
