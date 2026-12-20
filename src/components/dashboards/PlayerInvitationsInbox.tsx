import Link from "next/link";
import { getTranslations } from "next-intl/server";
import type { AppLocale } from "@/lib/i18n/config";
import { formatDate } from "@/lib/i18n/formatters";
import { listMyPlayerInvitations } from "@/lib/data/services/player-interactions";
import { RespondPlayerInvitation } from "./RespondPlayerInvitation";

export async function PlayerInvitationsInbox({ locale }: { locale: AppLocale }) {
  const [t, common, invitations] = await Promise.all([getTranslations("players.invitations"), getTranslations("common"), listMyPlayerInvitations().catch(() => null)]);
  const statusKey = { Pending: "pending", Accepted: "accepted", Declined: "declined", Cancelled: "cancelled" } as const;
  return (
    <section id="player-invitations" className="space-y-3 rounded-md border border-border-subtle bg-bg-surface p-5">
      <h2 className="text-h2">{t("heading")}</h2>
      {invitations === null ? <p role="alert">{t("unavailable")}</p> : invitations.length === 0 ? <p>{t("empty")}</p> : (
        <ul className="divide-y divide-border-subtle">
          {invitations.map((item) => (
            <li key={item.id} id={`invitation-${item.id}`} className="space-y-1 py-3 text-sm" data-testid="player-invitation">
              <p className="font-semibold">
                {item.direction === "received" ? t("from", { name: item.counterpartName }) : t("to", { name: item.counterpartName })}
                {" · "}{common.has(`sport.${item.sport}`) ? common(`sport.${item.sport}`) : item.sport}
              </p>
              <p>{t("when", { date: formatDate(`${item.playDate}T${item.playTime}:00+06:00`, locale), time: item.playTime })}</p>
              <p>{t("location", { location: item.location })}</p>
              {item.facilityName && <p>{item.facilitySlug ? <Link href={`/${locale}/facilities/${item.facilitySlug}`} className="text-brand-primary hover:underline">{t("turf", { name: item.facilityName })}</Link> : t("turf", { name: item.facilityName })}</p>}
              {item.manualVenue && <p>{t("venue", { name: item.manualVenue })}</p>}
              {item.message && <p className="whitespace-pre-wrap break-words">{t("message", { message: item.message })}</p>}
              {item.direction === "received" && item.status === "Pending"
                ? <RespondPlayerInvitation id={item.id} />
                : <p className="font-medium">{t(statusKey[item.status])}</p>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
