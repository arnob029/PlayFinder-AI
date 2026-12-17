"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { updateUsername } from "@/lib/auth/username-actions";
import { useSubmitWithoutReset } from "./useSubmitWithoutReset";

export function UsernameSettings({ username }: { username: string }) {
  const t = useTranslations("auth.settings.username");
  const [status, action, pending] = useActionState(updateUsername, "idle");
  const submit = useSubmitWithoutReset(action);
  const failed = status === "taken" || status === "invalid" || status === "error";

  return (
    <form onSubmit={submit} className="space-y-3">
      <h3 className="text-h3">{t("heading")}</h3>
      <label className="block">{t("label")}
        <input name="username" defaultValue={username} required minLength={3} maxLength={32}
          autoComplete="off" autoCapitalize="none" spellCheck={false} aria-describedby="account-username-help"
          className="mt-1 min-h-[42px] w-full rounded-sm border border-border-strong px-3 text-sm" />
      </label>
      <p id="account-username-help" className="text-xs text-text-secondary">{t("help")}</p>
      <div className="flex flex-wrap gap-2">
        {/* Save comes first so that pressing Enter saves. */}
        <button name="intent" value="save" disabled={pending}
          className="rounded-sm bg-brand-primary px-4 py-2 text-sm font-semibold text-white">{t("save")}</button>
        <button name="intent" value="check" disabled={pending}
          className="rounded-sm border border-border-strong px-4 py-2 text-sm font-semibold text-text-primary">{t("check")}</button>
      </div>
      {status !== "idle" && !pending && <p role={failed ? "alert" : "status"}>{t(status)}</p>}
    </form>
  );
}
