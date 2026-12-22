import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { DashboardLayout } from "@/components/navigation/DashboardLayout";
import { SportsHero } from "@/components/ui/SportsHero";
import { SiteImage } from "@/components/ui/SiteImage";
import { SITE_IMAGES } from "@/lib/assets/site-images";
import { getAccountSession } from "@/lib/auth/account-session";
import { getAccountBookings } from "@/lib/data/services/account-bookings";
import { isFixtureMode } from "@/lib/supabase/config";
import type { AppLocale } from "@/lib/i18n/config";
import { AccountBookingList } from "./AccountBookingList";
import { PersonalAccountSettings } from "./PersonalAccountSettings";
import { ConnectedPlayerPreferences } from "./ConnectedPlayerPreferences";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { greetingName } from "@/lib/auth/greeting-name";
import { getMyPlayerContact } from "@/lib/data/services/player-contact";
import { ConnectedInvitations } from "./ConnectedInvitations";
import { PlayerInvitationsInbox } from "./PlayerInvitationsInbox";
import { ConnectedCommunityNotifications } from "./ConnectedCommunityNotifications";
import { PlayerDashboardContent } from "./PlayerDashboardContent";
import { PlayerMatchCards } from "./PlayerMatchCards";
import { getAvatarUrls } from "@/lib/auth/avatars";

export const playerSections = ["overview", "bookings", "notifications", "settings", "matches", "profile", "favourites"] as const;
export type PlayerSection = typeof playerSections[number];

export async function PlayerWorkspace({ locale, section = "overview" }: { locale: AppLocale; section?: PlayerSection }) {
  if (isFixtureMode()) return <PlayerDashboardContent section={section} />;
  const session = await getAccountSession();
  if (!session.isAuthenticated) redirect(`/${locale}/login?next=${encodeURIComponent(`/dashboard${section === "overview" ? "" : `/${section}`}`)}`);
  if (session.role !== "player") redirect(`/${locale}/${session.role === "owner" ? "owner" : "admin"}/dashboard`);
  const t = await getTranslations({ locale, namespace: "dashboard" });
  const bookings = section === "overview" || section === "bookings" ? await getAccountBookings(session) : undefined;
  const avatarUrl = section === "settings" && session.username ? (await getAvatarUrls([session.username])).get(session.username) : null;
  const greeting = greetingName(session.displayName);
  const accountEmail = section === "settings" ? (await (await createSupabaseServerClient())?.auth.getUser())?.data.user?.email ?? "" : "";
  const contact = section === "settings" ? await getMyPlayerContact().catch(() => null) : null;
  const label = section === "profile" ? "my_profile" : section;
  return <DashboardLayout connected>
    <div className="space-y-6">
      <SportsHero image={section === "overview" ? SITE_IMAGES.playerWelcome : undefined} eyebrow={`PlayFinder AI / ${t(`sidebar.${label}`)}`} title={section === "overview" ? greeting ? t("design.welcome", { name: greeting }) : t("design.welcome_no_name") : t(`sidebar.${label}`)}
        description={t(section === "overview" ? "design.subtitle" : "design.section_subtitle")}>
        <Link className="sports-action" href={`/${locale}/discover`}>{t("design.find_venue")} <span className="ml-3" aria-hidden="true">↗︎</span></Link>
        {section === "overview" && <Link className="inline-flex min-h-11 items-center rounded-lg border border-white/30 px-4 text-sm font-semibold text-white hover:bg-white/10" href={`/${locale}/dashboard/profile`}>{t("design.edit_sports")}</Link>}
      </SportsHero>
      {section === "overview" && <>
        <div className="grid gap-4 sm:grid-cols-3">
          {[{ label: "bookings", value: bookings?.length }, { label: "matches", value: undefined }, { label: "notifications", value: undefined }].map((item) =>
            <Link key={item.label} href={`/${locale}/dashboard/${item.label}`} className="rounded-2xl border border-border-subtle bg-bg-surface p-5 hover:border-brand-primary">
              <span className="text-sm text-text-secondary">{t(`sidebar.${item.label}`)}</span>
              <p className="mt-3 text-3xl font-bold tabular-nums text-brand-primary">{item.value === undefined ? "↗︎" : new Intl.NumberFormat(locale).format(item.value)}</p>
              <p className="mt-2 text-sm text-text-secondary">{t("design.open_section")}</p>
            </Link>)}
        </div>
        <div className="grid items-start gap-6 xl:grid-cols-2">
          <section className="rounded-2xl border border-border-subtle bg-bg-surface p-5"><h2 className="text-h2">{t("sections.bookings")}</h2><AccountBookingList rows={bookings ?? null} role="player" /></section>
          <ConnectedCommunityNotifications locale={locale} />
        </div>
        <PlayerInvitationsInbox locale={locale} />
        <ConnectedInvitations locale={locale} />
        <PlayerMatchCards locale={locale} />
      </>}
      {section === "bookings" && <div className="space-y-5">
        {bookings === null ? <AccountBookingList rows={null} role="player" /> : ["active", "completed", "closed"].map((group) => {
          const rows = (bookings ?? []).filter((booking) => group === "active" ? ["Pending", "Confirmed"].includes(booking.status) : group === "completed" ? booking.status === "Completed" : ["Rejected", "Cancelled", "Expired"].includes(booking.status));
          return <section key={group} className="rounded-2xl border border-border-subtle bg-bg-surface p-5"><h2 className="text-h3">{t(`design.booking_${group}`)}</h2><AccountBookingList rows={rows} role="player" /></section>;
        })}
      </div>}
      {section === "notifications" && <ConnectedCommunityNotifications locale={locale} />}
      {section === "settings" && <PersonalAccountSettings name={session.displayName ?? ""} avatarUrl={avatarUrl} username={session.username} personal={{ email: accountEmail, contact }} />}
      {section === "profile" && <section className="rounded-2xl border border-border-subtle bg-bg-surface p-6"><h2 className="text-h2">{t("sections.profile")}</h2><ConnectedPlayerPreferences locale={locale} />
        {session.username && <Link className="mt-5 inline-flex min-h-11 items-center font-semibold text-brand-primary hover:underline" href={`/${locale}/players/${encodeURIComponent(session.username)}`}>{t("sidebar.my_profile")} ↗︎</Link>}
      </section>}
      {section === "matches" && <><PlayerInvitationsInbox locale={locale} /><ConnectedInvitations locale={locale} /><PlayerMatchCards locale={locale} /></>}
      {section === "favourites" && <section className="flex flex-col items-center gap-4 rounded-2xl border border-border-subtle bg-bg-surface p-10 text-center shadow-sm">
        <span aria-hidden="true" className="relative block size-40 overflow-hidden rounded-2xl bg-brand-accent-subtle">
          <SiteImage src={SITE_IMAGES.favourites} sizes="160px" />
        </span>
        <p role="status" className="max-w-md text-text-secondary">{t("design.favourites_unavailable")}</p>
        <Link className="sports-action rounded-full" href={`/${locale}/discover`}>{t("design.find_venue")}</Link>
      </section>}
    </div>
  </DashboardLayout>;
}
