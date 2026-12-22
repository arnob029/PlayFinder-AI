"use client";

import * as React from "react";
import { greetingName } from "@/lib/auth/greeting-name";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";

import type { AppLocale } from "@/lib/i18n/config";
import type { PlayingStyle, SkillLevel } from "@/lib/data/contracts";
import { formatBdtFromPaisa, formatDateTime } from "@/lib/i18n/formatters";
import { useMockAuth } from "@/lib/auth/MockAuthContext";
import { usePlatformStore } from "@/lib/data/PlatformStoreContext";
import { SPORT_POSITIONS_BY_SPORT } from "@/lib/data/bangladesh-locations";
import { DashboardLayout } from "@/components/navigation/DashboardLayout";
import { SportsHero } from "@/components/ui/SportsHero";
import type { PlayerSection } from "./PlayerWorkspace";
import { StatusBadge } from "@/components/ui/StatusBadge";

const PLAYING_STYLES: PlayingStyle[] = [
  "attacking",
  "balanced",
  "defensive",
  "strategic",
  "supportive",
];

import { AccountBookingList } from "./AccountBookingList";
import { PersonalAccountSettings } from "./PersonalAccountSettings";
import type { AccountBooking } from "@/lib/data/services/account-bookings";

export function PlayerDashboardContent({ accountBookings, section = "overview" }: { accountBookings?: AccountBooking[] | null; section?: PlayerSection } = {}) {
  const locale = useLocale() as AppLocale;
  const isBangla = locale === "bn";
  const t = useTranslations("dashboard");
  const tCommon = useTranslations("common");
  const tMatches = useTranslations("matches");
  const tPlayers = useTranslations("players");
  const { session, setRole } = useMockAuth();
  const store = usePlatformStore();

  const [displayName, setDisplayName] = React.useState(
    store.playerProfile.displayName,
  );
  const [skillLevel, setSkillLevel] = React.useState<Exclude<SkillLevel, "any">>(
    store.playerProfile.skillLevel,
  );
  const [playingStyle, setPlayingStyle] = React.useState<PlayingStyle>(
    store.playerProfile.playingStyle,
  );
  const [preferredArea, setPreferredArea] = React.useState(
    store.playerProfile.preferredArea,
  );
  const [preferredDistrict, setPreferredDistrict] = React.useState(
    store.playerProfile.preferredDistrict,
  );
  const [sportPositions, setSportPositions] = React.useState(
    store.playerProfile.sportPositions,
  );
  const [contactConsent, setContactConsent] = React.useState(
    store.playerProfile.allowContactShareOnConfirmedMatch,
  );
  const [aiConsent, setAiConsent] = React.useState(
    store.playerProfile.allowAiMatchmakingConsent,
  );
  const [profileSaved, setProfileSaved] = React.useState(false);

  if (!session.isAuthenticated || session.role !== "player") {
    return (
      <main className="mx-auto max-w-3xl px-4 py-12">
        <div className="rounded-md border border-border-subtle bg-bg-surface p-6">
          <h1 className="text-h2 text-text-primary">{t("title")}</h1>
          <p className="mt-2 text-sm text-text-secondary">
            {t("auth_required")}
          </p>
          <Link
            href={`/${locale}/login?next=/dashboard`}
            className="mt-4 inline-flex min-h-[44px] items-center rounded-sm bg-brand-primary px-5 text-sm font-semibold text-white no-underline"
          >
            {tCommon("nav.login")}
          </Link>
        </div>
      </main>
    );
  }

  const playerBookings = store.bookings.filter(
    (b) => b.playerUserId === session.userId,
  );
  const upcomingMatches = store.matches.filter(
    (m) =>
      m.status !== "Completed" &&
      m.status !== "Verified" &&
      m.status !== "Cancelled" &&
      (m.organizer.userId === session.userId ||
        m.participants.some(
          (p) => p.userId === session.userId && p.status === "Confirmed",
        )),
  );
  const matchHistory = store.matches.filter(
    (m) =>
      (m.status === "Completed" ||
        m.status === "Verified" ||
        m.status === "Cancelled") &&
      (m.organizer.userId === session.userId ||
        m.participants.some(
          (p) => p.userId === session.userId && p.status === "Confirmed",
        )),
  );
  const pendingInvites = store.invitations.filter(
    (i) => i.inviteeUsername === session.username && i.status === "Pending",
  );
  const favFacilities = store.facilitySummaries.filter((f) =>
    store.favouriteFacilityIds.includes(f.facilityId),
  );
  const unreadCount = store.notifications.filter((n) => !n.isRead).length;

  function toggleSportPosition(sport: string, posLabel: string) {
    setSportPositions((prev) => {
      const current = prev[sport] ?? [];
      const exists = current.includes(posLabel);
      return {
        ...prev,
        [sport]: exists
          ? current.filter((p) => p !== posLabel)
          : [...current, posLabel],
      };
    });
  }

  function handleSaveProfile(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    store.updatePlayerProfile({
      displayName: displayName.trim() || store.playerProfile.displayName,
      skillLevel,
      playingStyle,
      preferredArea: preferredArea.trim(),
      preferredDistrict: preferredDistrict.trim(),
      sportPositions,
      allowContactShareOnConfirmedMatch: contactConsent,
      allowAiMatchmakingConsent: aiConsent,
    });
    setProfileSaved(true);
  }

  return (
    <DashboardLayout>
      <div className="space-y-8">
        <SportsHero eyebrow={`PlayFinder AI / ${t("title")}`} title={section === "overview" ? greetingName(store.playerProfile.displayName) ? t("design.welcome", { name: greetingName(store.playerProfile.displayName) }) : t("design.welcome_no_name") : t(`sidebar.${section === "profile" ? "my_profile" : section}`)} description={t("design.subtitle")}>
          <Link className="sports-action" href={`/${locale}/discover`}>{t("design.find_venue")} ?</Link>
          <Link className="inline-flex min-h-11 items-center rounded-lg border border-white/30 px-4 text-sm font-semibold text-white hover:bg-white/10" href={`/${locale}/players/${session.username}`}>{t("sidebar.my_profile")}</Link>
          <button type="button" onClick={() => setRole("guest")} className="inline-flex min-h-11 items-center px-3 text-sm font-semibold text-white hover:underline">{t("actions.logout")}</button>
        </SportsHero>

        {/* Overview KPIs */}
        {(section === "overview") && (
        <section aria-label={t("sections.overview")} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-md border border-border-subtle bg-bg-surface p-4">
            <p className="text-xs text-text-secondary">{t("sidebar.matches")}</p>
            <p className="mt-1 text-2xl font-bold text-brand-primary tabular-nums">
              {upcomingMatches.length}
            </p>
          </div>
          <div className="rounded-md border border-border-subtle bg-bg-surface p-4">
            <p className="text-xs text-text-secondary">{t("sidebar.bookings")}</p>
            <p className="mt-1 text-2xl font-bold text-brand-primary tabular-nums">
              {accountBookings === undefined ? playerBookings.length : accountBookings?.length ?? 0}
            </p>
          </div>
          <div className="rounded-md border border-border-subtle bg-bg-surface p-4">
            <p className="text-xs text-text-secondary">{t("sidebar.favourites")}</p>
            <p className="mt-1 text-2xl font-bold text-brand-primary tabular-nums">
              {favFacilities.length}
            </p>
          </div>
          <div className="rounded-md border border-border-subtle bg-bg-surface p-4">
            <p className="text-xs text-text-secondary">{t("sidebar.notifications")}</p>
            <p className="mt-1 text-2xl font-bold text-brand-primary tabular-nums">
              {unreadCount}
            </p>
          </div>
        </section>
        )}

        {/* Upcoming Matches & Invitations */}
        {(section === "overview" || section === "matches") && (
        <section id="matches" className="rounded-md border border-border-subtle bg-bg-surface p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-h2 text-text-primary">{t("sections.matches")}</h2>
            <Link
              href={`/${locale}/matches/create`}
              className="text-sm font-semibold text-brand-primary hover:underline"
            >
              + {tCommon("button.create_match")}
            </Link>
          </div>

          {pendingInvites.length > 0 && (
            <div className="mt-4 space-y-2">
              {pendingInvites.map((inv) => (
                <div
                  key={inv.invitationId}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-sm border border-brand-accent bg-brand-accent-subtle p-3 text-sm"
                >
                  <div>
                    <p className="font-semibold text-text-primary">
                      {tCommon(`sport.${inv.sport}`)} · {inv.generalLocation}
                    </p>
                    <p className="text-xs text-text-secondary">
                      {formatDateTime(inv.startsAt, locale)}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        store.respondToInvitation(inv.invitationId, "Accepted")
                      }
                      className="rounded-sm bg-brand-primary px-3 py-1.5 text-xs font-semibold text-white"
                    >
                      {t("actions.accept")}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        store.respondToInvitation(inv.invitationId, "Declined")
                      }
                      className="rounded-sm border border-border-strong bg-bg-surface px-3 py-1.5 text-xs font-medium"
                    >
                      {t("actions.decline")}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {upcomingMatches.length === 0 ? (
            <p className="mt-4 text-sm text-text-secondary">
              {tMatches("discovery.empty_my")}
            </p>
          ) : (
            <div className="mt-4 grid gap-4 xl:grid-cols-2">
              {upcomingMatches.map((m) => (
                <div
                  key={m.matchId}
                  className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border-subtle bg-bg-canvas p-5 text-sm"
                >
                  <div>
                    <p className="font-semibold text-text-primary">
                      {tCommon(`sport.${m.sport}`)} · {m.generalLocation}
                    </p>
                    <p className="text-xs text-text-secondary">
                      {formatDateTime(m.startsAt, locale)}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <StatusBadge tone="info">{m.status}</StatusBadge>
                    <Link
                      href={`/${locale}/matches/${encodeURIComponent(m.matchId)}`}
                      className="font-semibold text-brand-primary hover:underline"
                    >
                      {tMatches("discovery.view_match")}
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
        )}

        {/* Booking History */}
        {(section === "overview" || section === "bookings") && (
        <section id="bookings" className="rounded-md border border-border-subtle bg-bg-surface p-5 sm:p-6">
          <h2 className="text-h2 text-text-primary">{t("sections.bookings")}</h2>
          {accountBookings !== undefined ? <AccountBookingList rows={accountBookings} role="player" /> : playerBookings.length === 0 ? (
            <p className="mt-3 text-sm text-text-secondary">
              {tCommon("empty_generic")}
            </p>
          ) : (
            <div className="mt-4 divide-y divide-border-subtle">
              {playerBookings.map((bk) => (
                <div
                  key={bk.bookingId}
                  className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
                >
                  <div>
                    <Link
                      href={`/${locale}/facilities/${encodeURIComponent(bk.facilitySlug)}`}
                      className="font-semibold text-text-primary hover:text-brand-primary"
                    >
                      {bk.facilityName}
                    </Link>
                    <p className="text-xs text-text-secondary">
                      {formatDateTime(bk.startsAt, locale)} ·{" "}
                      {formatBdtFromPaisa(bk.bookedPrice, locale)}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge
                      tone={
                        bk.status === "Confirmed"
                          ? "success"
                          : bk.status === "Pending"
                            ? "warning"
                            : "unavailable"
                      }
                    >
                      {bk.status}
                    </StatusBadge>
                    {bk.status === "Confirmed" && (
                      <Link
                        href={`/${locale}/matches/create?bookingId=${encodeURIComponent(bk.bookingId)}`}
                        className="rounded-sm bg-brand-primary px-3 py-1.5 text-xs font-semibold text-white no-underline"
                      >
                        {t("actions.create_match_from_booking")}
                      </Link>
                    )}
                    {(bk.status === "Pending" || bk.status === "Confirmed") && (
                      <button
                        type="button"
                        onClick={() => store.cancelBooking(bk.bookingId)}
                        className="text-xs font-semibold text-status-error-text hover:underline"
                      >
                        {t("actions.cancel_booking")}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
        )}

        {/* Match History */}
        {(section === "matches") && (
        <section className="rounded-md border border-border-subtle bg-bg-surface p-5 sm:p-6">
          <h2 className="text-h2 text-text-primary">{t("sections.history")}</h2>
          {matchHistory.length === 0 ? (
            <p className="mt-3 text-sm text-text-secondary">
              {tMatches("discovery.empty_history")}
            </p>
          ) : (
            <div className="mt-4 divide-y divide-border-subtle">
              {matchHistory.map((m) => (
                <div
                  key={m.matchId}
                  className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border-subtle bg-bg-canvas p-5 text-sm"
                >
                  <div>
                    <p className="font-semibold">
                      {tCommon(`sport.${m.sport}`)} · {m.generalLocation}
                    </p>
                    <p className="text-xs text-text-secondary">
                      {formatDateTime(m.startsAt, locale)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge
                      tone={m.status === "Verified" ? "success" : "neutral"}
                    >
                      {m.status}
                    </StatusBadge>
                    <Link
                      href={`/${locale}/matches/${encodeURIComponent(m.matchId)}`}
                      className="text-xs font-semibold text-brand-primary hover:underline"
                    >
                      {tMatches("discovery.view_match")}
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
        )}

        {/* Favourite Facilities */}
        {(section === "favourites") && (
        <section id="favourites" className="rounded-md border border-border-subtle bg-bg-surface p-5 sm:p-6">
          <h2 className="text-h2 text-text-primary">{t("sections.favourites")}</h2>
          {favFacilities.length === 0 ? (
            <p className="mt-3 text-sm text-text-secondary">
              {tCommon("empty_generic")}
            </p>
          ) : (
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {favFacilities.map((f) => (
                <Link
                  key={f.facilityId}
                  href={`/${locale}/facilities/${encodeURIComponent(f.slug)}`}
                  className="rounded-sm border border-border-subtle bg-bg-canvas p-4 no-underline hover:border-brand-primary"
                >
                  <p className="font-semibold text-text-primary">{f.name}</p>
                  <p className="text-xs text-text-secondary">
                    {f.area}, {f.district}
                  </p>
                </Link>
              ))}
            </div>
          )}
        </section>
        )}

        {/* Notifications */}
        {(section === "overview" || section === "notifications") && (
        <section id="notifications" className="rounded-md border border-border-subtle bg-bg-surface p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-h2 text-text-primary">
              {t("sections.notifications")}
            </h2>
            <button
              type="button"
              onClick={() => store.markAllNotificationsRead()}
              className="text-xs font-semibold text-brand-primary hover:underline"
            >
              {t("actions.mark_all_read")}
            </button>
          </div>
          <div className="mt-4 space-y-2">
            {store.notifications.map((n) => (
              <div
                key={n.id}
                className={`flex items-start justify-between gap-3 rounded-sm border p-3 text-sm ${
                  n.isRead
                    ? "border-border-subtle bg-bg-canvas text-text-secondary"
                    : "border-brand-primary bg-brand-primary-subtle text-text-primary"
                }`}
              >
                <div>
                  <p>{n.message}</p>
                  <p className="mt-1 text-xs text-text-secondary">
                    {formatDateTime(n.createdAt, locale)}
                  </p>
                </div>
                {!n.isRead && (
                  <button
                    type="button"
                    onClick={() => store.markNotificationRead(n.id)}
                    className="shrink-0 text-xs font-semibold text-brand-primary hover:underline"
                  >
                    ✓
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>
        )}

        {section === "settings" && !session.isMockSession && <PersonalAccountSettings name={session.displayName ?? ""} />}
        {/* Settings, Sport Positions & Privacy */}
        {(section === "settings" || section === "profile") && (
        <section id="settings" className="rounded-md border border-border-subtle bg-bg-surface p-5 sm:p-6">
          <h2 className="text-h2 text-text-primary">{t("sections.settings")}</h2>

          <form onSubmit={handleSaveProfile} className="mt-4 space-y-5">
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label htmlFor="pd-name" className="mb-1 block text-xs font-medium">
                  {tPlayers("profile.skill_level")} / Name
                </label>
                <input
                  id="pd-name"
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="min-h-[42px] w-full rounded-sm border border-border-strong px-3 text-sm"
                />
              </div>

              <div>
                <label htmlFor="pd-skill" className="mb-1 block text-xs font-medium">
                  {tPlayers("profile.skill_level")}
                </label>
                <select
                  id="pd-skill"
                  value={skillLevel}
                  onChange={(e) =>
                    setSkillLevel(e.target.value as Exclude<SkillLevel, "any">)
                  }
                  className="min-h-[42px] w-full rounded-sm border border-border-strong bg-bg-surface px-3 text-sm"
                >
                  <option value="beginner">{tCommon("skill_level.beginner")}</option>
                  <option value="intermediate">{tCommon("skill_level.intermediate")}</option>
                  <option value="advanced">{tCommon("skill_level.advanced")}</option>
                  <option value="professional">{tCommon("skill_level.professional")}</option>
                </select>
              </div>

              <div>
                <label htmlFor="pd-style" className="mb-1 block text-xs font-medium">
                  {tPlayers("profile.playing_style")}
                </label>
                <select
                  id="pd-style"
                  value={playingStyle}
                  onChange={(e) =>
                    setPlayingStyle(e.target.value as PlayingStyle)
                  }
                  className="min-h-[42px] w-full rounded-sm border border-border-strong bg-bg-surface px-3 text-sm"
                >
                  {PLAYING_STYLES.map((st) => (
                    <option key={st} value={st}>
                      {tPlayers(`styles.${st}`)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <input
                type="text"
                aria-label={tPlayers("discovery.area_label")}
                value={preferredArea}
                onChange={(e) => setPreferredArea(e.target.value)}
                className="min-h-[42px] rounded-sm border border-border-strong px-3 text-sm"
              />
              <input
                type="text"
                aria-label={tPlayers("discovery.district_label")}
                value={preferredDistrict}
                onChange={(e) => setPreferredDistrict(e.target.value)}
                className="min-h-[42px] rounded-sm border border-border-strong px-3 text-sm"
              />
            </div>

            {/* Sport-Specific Positions */}
            <div className="space-y-3">
              <p className="text-sm font-semibold text-text-primary">
                {tPlayers("profile.playing_positions")}
              </p>
              {(["football", "cricket", "badminton"] as const).map((sp) => (
                <div key={sp} className="flex flex-wrap items-center gap-2">
                  <span className="min-w-24 text-xs font-semibold text-brand-primary">
                    {tCommon(`sport.${sp}`)}
                  </span>
                  {SPORT_POSITIONS_BY_SPORT[sp].map((pos) => {
                    const selected = (sportPositions[sp] ?? []).includes(pos.en);
                    return (
                      <button
                        key={pos.key}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => toggleSportPosition(sp, pos.en)}
                        className={`min-h-[34px] rounded-full border px-3 text-xs ${
                          selected
                            ? "border-brand-primary bg-brand-primary text-white"
                            : "border-border-strong bg-bg-surface text-text-primary"
                        }`}
                      >
                        {isBangla ? pos.bn : pos.en}
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>

            {/* Privacy Consent Toggles */}
            <div className="space-y-2 rounded-sm border border-border-subtle bg-bg-canvas p-4 text-sm">
              <label className="flex items-start gap-2.5">
                <input
                  type="checkbox"
                  checked={contactConsent}
                  onChange={(e) => setContactConsent(e.target.checked)}
                  className="mt-1"
                />
                <span>{t("privacy.contact_consent")}</span>
              </label>
              <label className="flex items-start gap-2.5">
                <input
                  type="checkbox"
                  checked={aiConsent}
                  onChange={(e) => setAiConsent(e.target.checked)}
                  className="mt-1"
                />
                <span>{t("privacy.ai_consent")}</span>
              </label>
            </div>

            {profileSaved && (
              <p
                role="status"
                className="text-sm font-medium text-status-success-text"
              >
                {t("actions.saved_notice")}
              </p>
            )}

            <button
              type="submit"
              className="min-h-[44px] rounded-sm bg-brand-primary px-6 text-sm font-semibold text-white hover:bg-brand-primary-hover"
            >
              {t("actions.save_profile")}
            </button>
          </form>
        </section>
        )}
      </div>
    </DashboardLayout>
  );
}
