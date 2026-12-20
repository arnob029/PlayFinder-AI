"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { respondPlayerInvitation } from "@/lib/data/services/player-interactions";

export function RespondPlayerInvitation({ id }: { id: string }) {
  const t = useTranslations("players.invitations");
  const router = useRouter();
  const [pending, setPending] = React.useState(false);
  const [failed, setFailed] = React.useState(false);
  const busy = React.useRef(false);
  async function respond(response: "Accepted" | "Declined") {
    if (busy.current) return;
    busy.current = true; setPending(true); setFailed(false);
    try {
      const result = await respondPlayerInvitation(id, response);
      if (result === "saved") router.refresh(); else setFailed(true);
    } catch { setFailed(true); } finally { busy.current = false; setPending(false); }
  }
  return (
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" disabled={pending} onClick={() => respond("Accepted")} className="min-h-11 rounded-sm bg-brand-primary px-4 text-sm font-semibold text-white disabled:opacity-60">{t("accept")}</button>
      <button type="button" disabled={pending} onClick={() => respond("Declined")} className="min-h-11 rounded-sm border border-border-strong px-4 text-sm font-semibold disabled:opacity-60">{t("decline")}</button>
      {failed && <p role="alert" className="text-sm text-status-error-text">{t("respond_failed")}</p>}
    </div>
  );
}
