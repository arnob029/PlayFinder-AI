"use client";

import { useActionState, useEffect, useRef, useState, type ChangeEvent } from "react";
import { useTranslations } from "next-intl";
import { updateUsername, type UsernameActionResult } from "@/lib/auth/username-actions";
import { useSubmitWithoutReset } from "./useSubmitWithoutReset";

const CHECK_DELAY_MS = 400;
const validFormat = /^[A-Za-z0-9_]{3,32}$/;

export function UsernameSettings({ username }: { username: string }) {
  const t = useTranslations("auth.settings.username");
  const [status, action, pending] = useActionState(updateUsername, "idle");
  const submit = useSubmitWithoutReset(action);
  const [live, setLive] = useState<UsernameActionResult>("idle");
  const [edited, setEdited] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const latest = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);

  // Checks as the Player types. Only the newest check may update the screen.
  function onChange(event: ChangeEvent<HTMLInputElement>) {
    const value = event.target.value.trim();
    clearTimeout(timer.current);
    const request = ++latest.current;
    setEdited(true);
    if (!value || value.toLowerCase() === username.toLowerCase()) return setLive("idle");
    if (!validFormat.test(value)) return setLive("invalid");
    setLive("idle");
    timer.current = setTimeout(async () => {
      const form = new FormData();
      form.set("username", value);
      form.set("intent", "check");
      const result = await updateUsername("idle", form);
      if (request === latest.current) setLive(result);
    }, CHECK_DELAY_MS);
  }

  // After a save attempt show its outcome; as soon as the Player edits again show the live check.
  const shown: UsernameActionResult = edited || status === "idle" ? live : status;
  const message = shown === "idle" || shown === "unchanged" && edited ? null : shown;
  const good = message === "available" || message === "saved";

  return (
    <form onSubmit={(event) => { setEdited(false); setLive("idle"); submit(event); }} className="space-y-3">
      <h3 className="text-h3">{t("heading")}</h3>
      <label className="block">{t("label")}
        <input name="username" defaultValue={username} onChange={onChange} required minLength={3} maxLength={32}
          autoComplete="off" autoCapitalize="none" spellCheck={false} aria-describedby="account-username-help"
          className="mt-1 min-h-[42px] w-full rounded-sm border border-border-strong px-3 text-sm" />
      </label>
      {message && !pending
        ? <p role={good ? "status" : "alert"} className={good ? "text-status-success-text" : "text-status-error-text"}>{t(message)}</p>
        : null}
      <p id="account-username-help" className="text-xs text-text-secondary">{t("help")}</p>
      <input type="hidden" name="intent" value="save" />
      <button disabled={pending} className="rounded-sm bg-brand-primary px-4 py-2 text-sm font-semibold text-white">{t("save")}</button>
    </form>
  );
}
