import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { InvitationResponseForm } from "@/components/matches/ConnectedMatchWrites";
import { listMyCommunityInvitations } from "@/lib/data/services/community-invitations";
import type { AppLocale } from "@/lib/i18n/config";
import { formatDateTime } from "@/lib/i18n/formatters";

export async function ConnectedInvitations({ locale }: { locale: AppLocale }) {
  const [invitations, t, common] = await Promise.all([
    listMyCommunityInvitations(), getTranslations("matches.invitations"), getTranslations("common"),
  ]);
  return (
    <section className="space-y-3 rounded-md border border-border-subtle bg-bg-surface p-5">
      <h2 className="text-h2">{t("heading")}</h2>
      {!invitations ? <p>{t("unavailable")}</p> : invitations.length === 0 ? <p>{t("empty")}</p> : (
        <ul className="space-y-4">
          {invitations.map((item) => <li key={item.invitation_id} className="space-y-2">
            <Link href={`/${locale}/matches/${item.match_id}`} className="font-semibold text-brand-primary hover:underline">
              {common.has(`sport.${item.sport}`) ? common(`sport.${item.sport}`) : item.sport} · {item.district}
            </Link>
            <p>{formatDateTime(item.starts_at, locale)}</p>
            <InvitationResponseForm locale={locale} invitationId={item.invitation_id} matchId={item.match_id} />
          </li>)}
        </ul>
      )}
    </section>
  );
}
