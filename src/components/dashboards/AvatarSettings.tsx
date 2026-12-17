"use client";

import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { updateAvatar } from "@/lib/auth/avatar-actions";
import { AVATAR_MAX_BYTES } from "@/lib/auth/avatar-validation";
import { PlayerInitials } from "@/components/ui/SportsHero";
import { useSubmitWithoutReset } from "./useSubmitWithoutReset";

export function AvatarSettings({ name, avatarUrl }: { name: string; avatarUrl?: string | null }) {
  const t = useTranslations("auth.avatar");
  const router = useRouter();
  const [file,setFile] = useState<File | null>(null);
  const [preview,setPreview] = useState<string | null>(null);
  const [invalid,setInvalid] = useState(false);
  const [status,submit,pending] = useActionState(updateAvatar,"idle");
  const onSubmit = useSubmitWithoutReset(submit);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); },[preview]);
  useEffect(() => { if (status === "saved" || status === "cleanupPending") router.refresh(); },[status,router]);
  return <section className="space-y-4 rounded-xl border border-border-subtle p-5">
    <h3 className="text-h3">{t("heading")}</h3>
    <div className="flex flex-wrap items-center gap-5">
      {preview || avatarUrl ? (
        // Signed Storage URLs and local blob previews cannot use the public image optimizer.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={preview ?? avatarUrl!} alt={t("preview")} className="size-24 rounded-full object-cover" />
      ) : <PlayerInitials name={name} large />}
      <p className="max-w-md text-sm text-text-secondary">{t("guidance")}</p>
    </div>
    <form onSubmit={onSubmit} className="space-y-4">
      <label className="block space-y-2 text-sm font-medium">{t("select")}
        <input name="image" type="file" accept="image/jpeg,image/png,image/webp" disabled={pending} className="block min-h-11 w-full rounded-lg border border-border-strong p-2"
          onChange={(event) => {
            const selected = event.target.files?.[0] ?? null;
            const bad = Boolean(selected && (!selected.size || selected.size > AVATAR_MAX_BYTES || !["image/jpeg","image/png","image/webp"].includes(selected.type)));
            setInvalid(bad);setFile(bad ? null : selected);setPreview(selected && !bad ? URL.createObjectURL(selected) : null);
          }} />
      </label>
      <div className="flex flex-wrap gap-3">
        <button name="operation" value="upload" disabled={pending || !file || invalid} className="sports-action disabled:opacity-50">{t("upload")}</button>
        <button name="operation" value="delete" onClick={() => { setFile(null);setPreview(null); }} disabled={pending || !avatarUrl} className="min-h-11 rounded-lg border border-border-strong px-4 font-semibold disabled:opacity-50">{t("delete")}</button>
      </div>
      {(invalid || status !== "idle") && <p role={invalid || !["saved","cleanupPending"].includes(status) ? "alert" : "status"} className="text-sm">{t(invalid ? "invalid" : status)}</p>}
    </form>
  </section>;
}
