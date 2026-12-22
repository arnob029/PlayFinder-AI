"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { updatePersonalAccount } from "@/lib/auth/profile-actions";
import { AvatarSettings } from "./AvatarSettings";
import { UsernameSettings } from "./UsernameSettings";
import { useSubmitWithoutReset } from "./useSubmitWithoutReset";
import { PersonalInformation, type PersonalInformationProps } from "./PersonalInformation";

export function PersonalAccountSettings({ name, avatarUrl, username, personal }: { name: string; avatarUrl?: string | null; username?: string | null; personal?: Omit<PersonalInformationProps, "name" | "username"> }) {
  const t = useTranslations("auth.settings");
  const [profileStatus, saveProfile, profilePending] = useActionState(updatePersonalAccount, "idle");
  const [emailStatus, saveEmail, emailPending] = useActionState(updatePersonalAccount, "idle");
  const [passwordStatus, savePassword, passwordPending] = useActionState(updatePersonalAccount, "idle");
  const submitProfile = useSubmitWithoutReset(saveProfile);
  const inputClass = "mt-1 min-h-[42px] w-full rounded-sm border border-border-strong px-3 text-sm";
  const buttonClass = "rounded-sm bg-brand-primary px-4 py-2 text-sm font-semibold text-white";

  function feedback(status: typeof profileStatus) {
    return status === "idle" ? null : <p role={status === "error" ? "alert" : "status"}>{t(status)}</p>;
  }

  return (
    <section className="rounded-md border border-border-subtle bg-bg-surface p-5 text-sm">
      <h2 className="text-h2 text-text-primary">{t("heading")}</h2>
      <div className="mt-5 flex max-w-3xl flex-col gap-6">
        <AvatarSettings name={name} avatarUrl={avatarUrl} />
        {personal ? <PersonalInformation name={name} username={username ?? null} {...personal} /> : <>
        <form onSubmit={submitProfile} className="space-y-3">
          <h3 className="text-h3">{t("profile_heading")}</h3>
          <input type="hidden" name="operation" value="profile" />
          <label className="block">{t("name")}
            <input name="name" defaultValue={name} required maxLength={100} autoComplete="name" className={inputClass} />
          </label>
          <label className="block">{t("phone")}
            <input name="phone" type="tel" maxLength={24} autoComplete="tel" aria-describedby="account-phone-help" className={inputClass} />
          </label>
          <p id="account-phone-help" className="text-xs text-text-secondary">{t("phone_help")}</p>
          <button disabled={profilePending} className={buttonClass}>{t("save_profile")}</button>
          {feedback(profileStatus)}
        </form>
        {username && <UsernameSettings username={username} />}
        <form action={saveEmail} className="space-y-3">
          <h3 className="text-h3">{t("email_heading")}</h3>
          <input type="hidden" name="operation" value="email" />
          <label className="block">{t("new_email")}
            <input name="email" type="email" maxLength={254} required autoComplete="email" className={inputClass} />
          </label>
          <button disabled={emailPending} className={buttonClass}>{t("change_email")}</button>
          {feedback(emailStatus)}
        </form>
        </>}
        <form action={savePassword} className="space-y-3">
          <h3 className="text-h3">{personal ? t("personal.password_heading") : t("password_heading")}</h3>
          <input type="hidden" name="operation" value="password" />
          <label className="block">{t("current_password")}
            <input name="currentPassword" type="password" required autoComplete="current-password" className={inputClass} />
          </label>
          <label className="block">{t("new_password")}
            <input name="password" type="password" minLength={8} required autoComplete="new-password" className={inputClass} />
          </label>
          <button disabled={passwordPending} className={buttonClass}>{t("change_password")}</button>
          {feedback(passwordStatus)}
        </form>
      </div>
    </section>
  );
}
