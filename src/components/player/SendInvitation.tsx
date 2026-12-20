"use client";

import * as React from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Modal } from "@/components/ui/Modal";
import type { AppLocale } from "@/lib/i18n/config";
import { searchInvitationFacilities, sendPlayerInvitation, type FacilitySuggestion, type SupportedSport } from "@/lib/data/services/player-interactions";
import { LOCATION_MAX, MESSAGE_MAX, todayInDhaka, validateInvitationInput, type BookingInvitationContext, type InvitationField } from "@/lib/data/services/player-interactions-parse";

export type InvitationViewer = "guest" | "player" | "self";
const fieldClass = "min-h-[44px] w-full rounded-md border border-border-strong bg-bg-surface px-3 text-sm text-text-primary placeholder:text-text-secondary";
const tealButton = "inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full border-2 border-[#72E6C2] bg-[#123D38] px-5 text-sm font-semibold text-white shadow-sm transition-colors duration-150 hover:bg-[#194C45] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#72E6C2] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60";
const required = <span aria-hidden="true" className="text-status-error-text"> *</span>;

function SendIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M22 2 11 13" /><path d="M22 2 15 22l-4-9-9-4 20-7z" />
    </svg>
  );
}

export function SendInvitation({ username, displayName, locale, viewer, sports, defaultSport, booking }: {
  username: string; displayName: string; locale: AppLocale; viewer: InvitationViewer;
  sports: SupportedSport[]; defaultSport?: string; booking?: BookingInvitationContext | null;
}) {
  const t = useTranslations("players.invitation");
  const [open, setOpen] = React.useState(false);
  const initialSport = sports.some((sport) => sport.slug === defaultSport) ? (defaultSport as string) : "";
  const [sport, setSport] = React.useState(initialSport);
  const [date, setDate] = React.useState(booking?.playDate ?? "");
  const [time, setTime] = React.useState(booking?.playTime ?? "");
  const [location, setLocation] = React.useState(booking?.location ?? "");
  const [facility, setFacility] = React.useState<{ id: string; name: string } | null>(booking ? { id: booking.facilityId, name: booking.facilityName } : null);
  const [venueText, setVenueText] = React.useState("");
  const [suggestions, setSuggestions] = React.useState<FacilitySuggestion[] | null>(null);
  const [message, setMessage] = React.useState("");
  const [state, setState] = React.useState<"idle" | "pending" | "sent" | "failed" | "rate">("idle");
  const [fieldError, setFieldError] = React.useState<InvitationField | null>(null);
  const submitting = React.useRef(false);
  const search = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  if (viewer === "self") return null;
  if (viewer === "guest") return (
    <p className="text-sm text-text-secondary">
      {t("login_required")}{" "}
      <Link href={`/${locale}/login?next=${encodeURIComponent(`/players/${username}`)}`} className="font-semibold text-brand-primary hover:underline">{t("login")}</Link>
    </p>
  );

  const sportName = (item: SupportedSport) => (locale === "bn" ? item.nameBn : item.nameEn) || item.slug;
  const locked = Boolean(booking);

  function onVenueInput(value: string) {
    setVenueText(value);
    if (search.current) clearTimeout(search.current);
    if (value.trim().length < 2) { setSuggestions(null); return; }
    search.current = setTimeout(() => { searchInvitationFacilities(value).then(setSuggestions).catch(() => setSuggestions([])); }, 250);
  }

  function chooseFacility(item: FacilitySuggestion) {
    setFacility({ id: item.id, name: item.name });
    setLocation(item.location);
    setVenueText("");
    setSuggestions(null);
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    const input = { username, sport, date, time, location, facilityId: facility?.id ?? null, manualVenue: facility ? "" : venueText, message, bookingId: booking?.bookingId ?? null };
    const problem = validateInvitationInput(input, sports.map((item) => item.slug));
    setFieldError(problem);
    if (problem) return;
    submitting.current = true;
    setState("pending");
    try {
      const result = await sendPlayerInvitation(input);
      if (result.ok) setState("sent");
      else { setState(result.error === "rate" ? "rate" : "failed"); if (result.field) setFieldError(result.field); }
    } catch {
      setState("failed");
    } finally {
      submitting.current = false;
    }
  }

  const errorFor = (field: InvitationField) => fieldError === field ? <p role="alert" className="mt-1 text-sm text-status-error-text">{t(`error_${field}`)}</p> : null;
  return (
    <>
      <button type="button" onClick={() => { setState("idle"); setOpen(true); }} data-testid="send-invitation"
        className={tealButton}>
        <SendIcon />{t("send")}
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title={t("send")} closeLabel={t("close")}>
        {state === "sent" ? (
          <div role="status" className="space-y-3 rounded-sm border border-status-success-border bg-status-success-bg p-3 text-sm text-status-success-text">
            <p>{t("sent", { name: displayName })}</p>
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-4" noValidate>
            <p className="text-sm text-text-secondary">{t("recipient", { name: displayName })}</p>
            {booking && <p className="rounded-sm bg-brand-primary-subtle p-3 text-sm">{t("booking_notice", { name: booking.facilityName })}</p>}
            <div>
              <label htmlFor="invite-sport" className="mb-1.5 block text-sm font-medium">{t("game")}{required}</label>
              <select id="invite-sport" value={sport} onChange={(event) => { setSport(event.target.value); setFieldError(null); }} className={fieldClass} required>
                <option value="">{t("game_placeholder")}</option>
                {sports.map((item) => <option key={item.slug} value={item.slug}>{sportName(item)}</option>)}
              </select>
              {errorFor("game")}
            </div>
            <div>
              <label htmlFor="invite-date" className="mb-1.5 block text-sm font-medium">{t("date")}{required}</label>
              <input id="invite-date" type="date" value={date} min={todayInDhaka()} disabled={locked} onChange={(event) => { setDate(event.target.value); setFieldError(null); }} className={fieldClass} required />
              {errorFor("date")}{errorFor("past")}
            </div>
            <div>
              <label htmlFor="invite-time" className="mb-1.5 block text-sm font-medium">{t("time")}{required}</label>
              <input id="invite-time" type="time" value={time} onChange={(event) => { setTime(event.target.value); setFieldError(null); }} className={fieldClass} required />
              {errorFor("time")}
            </div>
            <div>
              <label htmlFor="invite-location" className="mb-1.5 block text-sm font-medium">{t("location")}{required}</label>
              <input id="invite-location" type="text" value={location} maxLength={LOCATION_MAX} onChange={(event) => { setLocation(event.target.value); setFieldError(null); }} className={fieldClass} required />
              {errorFor("location")}
            </div>
            <div>
              <label htmlFor="invite-turf" className="mb-1.5 block text-sm font-medium">{t("turf")} <span className="font-normal text-text-secondary">({t("optional")})</span></label>
              {facility ? (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-sm border border-border-strong p-3 text-sm" data-testid="invite-facility">
                  <span>{t("turf_selected", { name: facility.name })}</span>
                  {!locked && <button type="button" onClick={() => setFacility(null)} className="font-semibold text-brand-primary hover:underline">{t("turf_clear")}</button>}
                </div>
              ) : (
                <>
                  <input id="invite-turf" type="search" value={venueText} maxLength={120} placeholder={t("turf_search")} onChange={(event) => onVenueInput(event.target.value)} className={fieldClass} autoComplete="off" />
                  <p className="mt-1 text-xs text-text-secondary">{t("turf_hint")}</p>
                  {suggestions && (suggestions.length === 0
                    ? <p className="mt-1 text-sm text-text-secondary">{t("turf_none")}</p>
                    : <ul className="mt-1 divide-y divide-border-subtle rounded-sm border border-border-subtle">{suggestions.map((item) => (
                        <li key={item.id}><button type="button" onClick={() => chooseFacility(item)} className="w-full px-3 py-2 text-left text-sm hover:bg-bg-canvas"><span className="font-semibold">{item.name}</span> <span className="text-text-secondary">· {item.location}</span></button></li>
                      ))}</ul>)}
                  {errorFor("venue")}
                </>
              )}
            </div>
            <div>
              <label htmlFor="invite-message" className="mb-1.5 block text-sm font-medium">{t("message")}</label>
              <textarea id="invite-message" value={message} rows={3} placeholder={t("message_placeholder")} onChange={(event) => setMessage(event.target.value)} className="w-full rounded-md border border-border-strong bg-bg-surface p-3 text-sm text-text-primary placeholder:text-text-secondary" />
              {message.trim().length > MESSAGE_MAX && errorFor("message")}
            </div>
            {state === "failed" && <p role="alert" className="text-sm text-status-error-text">{t("failed")}</p>}
            {state === "rate" && <p role="alert" className="text-sm text-status-error-text">{t("rate")}</p>}
            <button type="submit" disabled={state === "pending"} className={`${tealButton} w-full sm:w-auto`}>
              <SendIcon />{state === "pending" ? t("submitting") : t("submit")}
            </button>
          </form>
        )}
      </Modal>
    </>
  );
}
