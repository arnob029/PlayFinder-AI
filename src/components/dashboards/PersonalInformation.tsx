"use client";

import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { useTranslations } from "next-intl";
import { updatePersonalAccount } from "@/lib/auth/profile-actions";
import { updateUsername, type UsernameActionResult } from "@/lib/auth/username-actions";
import { saveMyPlayerContact, type MyPlayerContact } from "@/lib/data/services/player-contact";
import { formatPhoneDisplay, normalizePhone } from "@/lib/data/services/player-contact-format";

type FieldKey = "name" | "username" | "email" | "phone";
type Outcome = "ok" | "email_sent" | "error" | "taken" | "invalid" | "duplicate";
const ORDER: FieldKey[] = ["name", "username", "email", "phone"];
const CHECK_DELAY_MS = 400;
const usernameFormat = /^[A-Za-z0-9_]{3,32}$/;
const emailFormat = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type PersonalInformationProps = {
  name: string;
  username: string | null;
  email: string;
  contact: MyPlayerContact | null;
};

/**
 * One section with an Edit control per field and ONE shared Save button. Nothing is written
 * until Save; then only the changed fields go through the existing account actions.
 */
export function PersonalInformation({ name, username, email, contact }: PersonalInformationProps) {
  const t = useTranslations("auth.settings.personal");
  const tu = useTranslations("auth.settings.username");
  const tc = useTranslations("players.contact");
  const [saved, setSaved] = useState({ name, username: username ?? "", email, phone: contact?.phone ?? "" });
  const [draft, setDraft] = useState(saved);
  const [prefs, setPrefs] = useState({ share: contact?.share ?? false, consent: contact?.whatsappConsent ?? false });
  const [savedPrefs, setSavedPrefs] = useState(prefs);
  const [editing, setEditing] = useState<Record<FieldKey, boolean>>({ name: false, username: false, email: false, phone: false });
  const [errors, setErrors] = useState<Partial<Record<FieldKey, Outcome>>>({});
  const [notes, setNotes] = useState<Partial<Record<FieldKey, Outcome>>>({});
  const [userCheck, setUserCheck] = useState<"idle" | "checking" | UsernameActionResult>("idle");
  const [pending, setPending] = useState(false);
  const [summary, setSummary] = useState<"idle" | "saved" | "partial">("idle");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const latest = useRef(0);
  const busy = useRef(false);
  useEffect(() => () => clearTimeout(timer.current), []);

  const dirty: Record<FieldKey, boolean> = {
    name: editing.name && draft.name.trim() !== saved.name,
    username: editing.username && draft.username.trim().toLowerCase() !== saved.username.toLowerCase(),
    email: editing.email && draft.email.trim().toLowerCase() !== saved.email.toLowerCase(),
    phone: editing.phone && (draft.phone.trim() !== saved.phone || prefs.share !== savedPrefs.share || prefs.consent !== savedPrefs.consent),
  };
  const anyDirty = ORDER.some((key) => dirty[key]);
  const usernameBlocked = dirty.username && userCheck !== "available";
  const nameBlocked = dirty.name && !draft.name.trim();
  const canSave = anyDirty && !pending && !usernameBlocked && !nameBlocked;

  function change(key: FieldKey, value: string) {
    setDraft((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
    setNotes((current) => ({ ...current, [key]: undefined }));
    setSummary("idle");
  }

  function checkUsername(event: ChangeEvent<HTMLInputElement>) {
    const value = event.target.value.trim();
    change("username", event.target.value);
    clearTimeout(timer.current);
    const request = ++latest.current;
    if (!value || value.toLowerCase() === saved.username.toLowerCase()) return setUserCheck("idle");
    if (!usernameFormat.test(value)) return setUserCheck("invalid");
    setUserCheck("checking");
    timer.current = setTimeout(async () => {
      const form = new FormData();
      form.set("username", value);
      form.set("intent", "check");
      const result = await updateUsername("idle", form).catch((): UsernameActionResult => "error");
      if (request === latest.current) setUserCheck(result);
    }, CHECK_DELAY_MS);
  }

  function toggle(key: FieldKey) {
    if (pending) return;
    if (editing[key]) {
      // Cancel: discard this field's unsaved edits.
      setDraft((current) => ({ ...current, [key]: saved[key] }));
      if (key === "phone") setPrefs(savedPrefs);
      if (key === "username") { clearTimeout(timer.current); latest.current++; setUserCheck("idle"); }
      setErrors((current) => ({ ...current, [key]: undefined }));
    }
    setEditing((current) => ({ ...current, [key]: !current[key] }));
    setSummary("idle");
  }

  async function run(key: FieldKey): Promise<Outcome> {
    try {
      if (key === "name") {
        const form = new FormData();
        form.set("operation", "profile");
        form.set("name", draft.name.trim());
        return (await updatePersonalAccount("idle", form)) === "saved" ? "ok" : "error";
      }
      if (key === "username") {
        const form = new FormData();
        form.set("username", draft.username.trim());
        form.set("intent", "save");
        const result = await updateUsername("idle", form);
        return result === "saved" ? "ok" : result === "taken" ? "taken" : result === "invalid" ? "invalid" : "error";
      }
      if (key === "email") {
        const email = draft.email.trim().toLowerCase();
        if (!emailFormat.test(email) || email.length > 254) return "invalid";
        const form = new FormData();
        form.set("operation", "email");
        form.set("email", email);
        return (await updatePersonalAccount("idle", form)) === "check_email" ? "email_sent" : "error";
      }
      if (draft.phone.trim() && !normalizePhone(draft.phone)) return "invalid";
      const result = await saveMyPlayerContact({ phone: draft.phone, share: prefs.share, whatsappConsent: prefs.consent });
      return result === "saved" ? "ok" : result;
    } catch {
      return "error";
    }
  }

  async function save() {
    if (!canSave || busy.current) return;
    busy.current = true;
    setPending(true);
    setSummary("idle");
    const nextErrors: Partial<Record<FieldKey, Outcome>> = {};
    const nextNotes: Partial<Record<FieldKey, Outcome>> = {};
    const nextSaved = { ...saved };
    const nextEditing = { ...editing };
    let nextPrefs = savedPrefs;
    for (const key of ORDER) {
      if (!dirty[key]) continue;
      const outcome = await run(key);
      if (outcome === "ok") {
        nextSaved[key] = key === "phone" ? (normalizePhone(draft.phone) ?? "") : draft[key].trim();
        if (key === "phone") nextPrefs = nextSaved.phone ? prefs : { share: false, consent: false };
        nextEditing[key] = false;
      } else if (outcome === "email_sent") {
        // The address only changes after the new inbox confirms it, so the shown email is kept.
        nextNotes.email = outcome;
        nextEditing.email = false;
        nextSaved.email = saved.email;
      } else nextErrors[key] = outcome;
    }
    setSaved(nextSaved);
    setSavedPrefs(nextPrefs);
    setDraft((current) => ({ ...current, ...Object.fromEntries(ORDER.filter((key) => !nextEditing[key]).map((key) => [key, nextSaved[key]])) }));
    if (nextPrefs !== prefs && !nextEditing.phone) setPrefs(nextPrefs);
    setEditing(nextEditing);
    setErrors(nextErrors);
    setNotes(nextNotes);
    if (!nextEditing.username) setUserCheck("idle");
    setSummary(Object.keys(nextErrors).length ? "partial" : "saved");
    setPending(false);
    busy.current = false;
  }

  const label: Record<FieldKey, string> = { name: t("name"), username: t("username"), email: t("email"), phone: t("phone") };
  const inputClass = "min-h-11 w-full rounded-md border border-border-strong bg-bg-surface px-3 text-sm text-text-primary";
  const display = (key: FieldKey) => key === "phone" ? (saved.phone ? formatPhoneDisplay(saved.phone) : t("not_added")) : (saved[key] || t("not_added"));

  function message(key: FieldKey) {
    const error = errors[key];
    if (key === "username" && editing.username && dirty.username) {
      if (userCheck === "checking") return <p role="status" className="text-xs text-text-secondary">{tu("checking")}</p>;
      if (userCheck === "available") return <p role="status" className="text-xs text-status-success-text">{tu("available")}</p>;
      if (userCheck === "taken" || userCheck === "invalid" || userCheck === "error") return <p role="alert" className="text-xs text-status-error-text">{tu(userCheck)}</p>;
    }
    if (error) {
      const text = key === "username" ? tu(error === "taken" ? "taken" : error === "invalid" ? "invalid" : "error")
        : key === "phone" ? tc(error === "invalid" ? "invalid" : error === "duplicate" ? "duplicate" : "failed")
        : key === "email" && error === "invalid" ? t("email_invalid") : t("field_error", { field: label[key] });
      return <p role="alert" className="text-xs text-status-error-text">{text}</p>;
    }
    if (notes[key] === "email_sent") return <p role="status" className="text-xs text-status-success-text">{t("email_sent")}</p>;
    return null;
  }

  return (
    <section aria-labelledby="personal-info-heading" data-testid="personal-information" className="space-y-4">
      <h3 id="personal-info-heading" className="text-h3">{t("heading")}</h3>
      <form onSubmit={(event) => { event.preventDefault(); void save(); }} noValidate className="space-y-4">
        <dl className="divide-y divide-border-subtle rounded-lg border border-border-subtle">
          {ORDER.filter((key) => key !== "username" || username !== null).map((key) => (
            <div key={key} className="space-y-2 p-3 sm:p-4" data-field={key}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <dt className="text-xs font-semibold uppercase tracking-wide text-text-secondary"><label htmlFor={`pi-${key}`}>{label[key]}</label></dt>
                  {!editing[key] && <dd className="mt-1 break-words text-sm font-medium text-text-primary" dir={key === "email" || key === "phone" ? "ltr" : undefined}>{display(key)}</dd>}
                </div>
                <button type="button" disabled={pending} onClick={() => toggle(key)} aria-pressed={editing[key]}
                  aria-label={editing[key] ? t("cancel_field", { field: label[key] }) : t("edit_field", { field: label[key] })}
                  className="inline-flex min-h-11 shrink-0 items-center rounded-full border border-border-strong px-4 text-sm font-semibold text-brand-primary hover:bg-bg-subtle disabled:opacity-60">
                  {editing[key] ? t("cancel") : t("edit")}
                </button>
              </div>
              {editing[key] && <div className="space-y-2">
                {key === "name" && <input id="pi-name" name="name" value={draft.name} onChange={(e) => change("name", e.target.value)} required maxLength={100} autoComplete="name" className={inputClass} />}
                {key === "username" && <>
                  <input id="pi-username" name="username" value={draft.username} onChange={checkUsername} minLength={3} maxLength={32} autoComplete="off" autoCapitalize="none" spellCheck={false} dir="ltr" aria-describedby="pi-username-help" className={inputClass} />
                  <p id="pi-username-help" className="text-xs text-text-secondary">{tu("help")}</p>
                </>}
                {key === "email" && <>
                  <input id="pi-email" name="email" type="email" value={draft.email} onChange={(e) => change("email", e.target.value)} maxLength={254} autoComplete="email" dir="ltr" aria-describedby="pi-email-help" className={inputClass} />
                  <p id="pi-email-help" className="text-xs text-text-secondary">{t("email_help")}</p>
                </>}
                {key === "phone" && <>
                  <input id="pi-phone" name="phone" type="tel" value={draft.phone} onChange={(e) => change("phone", e.target.value)} dir="ltr" inputMode="tel" autoComplete="tel" maxLength={24} aria-describedby="pi-phone-help" className={inputClass} />
                  <p id="pi-phone-help" className="text-xs text-text-secondary">{tc("number_help")}</p>
                  <label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={prefs.share} onChange={(e) => { setPrefs({ ...prefs, share: e.target.checked }); setSummary("idle"); }} className="mt-1" />{tc("share_label")}</label>
                  <label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={prefs.consent} onChange={(e) => { setPrefs({ ...prefs, consent: e.target.checked }); setSummary("idle"); }} className="mt-1" />{tc("whatsapp_consent_label")}</label>
                </>}
              </div>}
              {message(key)}
            </div>
          ))}
        </dl>
        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" disabled={!canSave} className="inline-flex min-h-11 items-center rounded-full bg-brand-accent px-6 text-sm font-bold text-brand-primary hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-50">
            {pending ? t("saving") : t("save")}
          </button>
          {summary === "saved" && <p role="status" className="text-sm text-status-success-text">{t("saved")}</p>}
          {summary === "partial" && <p role="alert" className="text-sm text-status-error-text">{t("partial")}</p>}
        </div>
      </form>
    </section>
  );
}
