import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { AppLocale } from "@/lib/i18n/config";
import { formatDateTime } from "@/lib/i18n/formatters";
import { MarkCommunityNotificationRead } from "./MarkCommunityNotificationRead";

const events = ["match_invited", "match_invitation_declined", "match_confirmed", "match_join_requested", "match_player_left", "match_updated", "player_invitation_received", "player_invitation_accepted", "player_invitation_declined"] as const;
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

interface NotificationItem {
  id: string;
  event: typeof events[number];
  match_id: string;
  created_at: string;
  is_read: boolean;
}

export async function ConnectedCommunityNotifications({ locale }: { locale: AppLocale }) {
  const [client, t] = await Promise.all([createSupabaseServerClient(), getTranslations("dashboard.community_notifications")]);
  const result = await client?.rpc("list_my_community_notifications").overrideTypes<NotificationItem[], { merge: false }>();
  const items = !result?.error && Array.isArray(result?.data) && result.data.every((item) => item
    && uuid.test(item.id) && uuid.test(item.match_id) && events.includes(item.event)
    && typeof item.is_read === "boolean" && Number.isFinite(Date.parse(item.created_at))) ? result.data : null;
  return (
    <section id="notifications" className="space-y-3 rounded-md border border-border-subtle bg-bg-surface p-5">
      <h2 className="text-h2">{t("heading")}</h2>
      {items === null ? <p role="alert">{t("unavailable")}</p> : items.length === 0 ? <p>{t("empty")}</p> : (
        <ul className="divide-y divide-border-subtle">
          {items.map((item) => (
            <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div>
                <Link href={item.event.startsWith("player_invitation_") ? `/${locale}/dashboard/matches#invitation-${item.match_id}` : `/${locale}/matches/${item.match_id}`} className="font-semibold text-brand-primary hover:underline">{t(item.event)}</Link>
                <p className="text-sm text-text-secondary"><time dateTime={item.created_at}>{formatDateTime(item.created_at, locale)}</time></p>
              </div>
              {item.is_read ? <span className="text-sm text-text-secondary">{t("read")}</span> : <MarkCommunityNotificationRead locale={locale} id={item.id} />}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
