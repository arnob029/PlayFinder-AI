"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";

import type { AppLocale } from "@/lib/i18n/config";
import type { SkillLevel } from "@/lib/data/contracts";
import { useMockAuth } from "@/lib/auth/MockAuthContext";
import { usePlatformStore } from "@/lib/data/PlatformStoreContext";
import { BANGLADESH_DIVISIONS } from "@/lib/data/bangladesh-locations";
import { MOCK_PLAYERS } from "@/lib/data/mocks/players.mock";
import { Breadcrumbs } from "@/components/navigation/Breadcrumbs";

export function CreateMatchPageContent() {
  const locale = useLocale() as AppLocale;
  const isBangla = locale === "bn";
  const t = useTranslations("matches");
  const tCommon = useTranslations("common");
  const router = useRouter();
  const searchParams = useSearchParams();
  const { session } = useMockAuth();
  const store = usePlatformStore();
  const canCreateMatch = session.isAuthenticated && session.role === "player";

  const preselectedBookingId = searchParams.get("bookingId") ?? "";
  const preInvitedUsername = searchParams.get("invite") ?? "";

  const userConfirmedBookings = React.useMemo(
    () =>
      store.bookings.filter(
        (b) =>
          b.playerUserId === session.userId &&
          (b.status === "Confirmed" || b.status === "Pending"),
      ),
    [store.bookings, session.userId],
  );

  const [bookingId, setBookingId] = React.useState(preselectedBookingId);
  const linkedBooking = userConfirmedBookings.find(
    (b) => b.bookingId === bookingId,
  );

  const [publishMode, setPublishMode] = React.useState<"Open" | "Draft">(
    preselectedBookingId ? "Open" : "Draft",
  );
  const [title, setTitle] = React.useState("");
  const [sport, setSport] = React.useState("football");
  const [division, setDivision] = React.useState("Dhaka");
  const [district, setDistrict] = React.useState("Dhaka");
  const [area, setArea] = React.useState("Dhanmondi");
  const [date, setDate] = React.useState("2026-12-20");
  const [startTime, setStartTime] = React.useState("18:00");
  const [endTime, setEndTime] = React.useState("19:00");
  const [requiredPlayers, setRequiredPlayers] = React.useState(10);
  const [skillLevel, setSkillLevel] =
    React.useState<SkillLevel>("intermediate");
  const [description, setDescription] = React.useState("");
  const [exactVenueDetails, setExactVenueDetails] = React.useState("");
  const [meetingInstructions, setMeetingInstructions] = React.useState("");
  const [invitedUsernames, setInvitedUsernames] = React.useState<string[]>(
    preInvitedUsername ? [preInvitedUsername] : [],
  );

  const districtsForDivision = React.useMemo(() => {
    return (
      BANGLADESH_DIVISIONS.find((d) => d.en === division)?.districts ?? []
    );
  }, [division]);

  function toggleInvite(username: string) {
    setInvitedUsernames((prev) =>
      prev.includes(username)
        ? prev.filter((u) => u !== username)
        : [...prev, username],
    );
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!canCreateMatch) return;
    const created = store.createMatch({
      title: title.trim() || undefined,
      sport,
      division,
      district: linkedBooking?.facilityDistrict ?? district,
      area: linkedBooking?.facilityArea ?? area,
      bookingId: bookingId || null,
      date: linkedBooking ? linkedBooking.startsAt.slice(0, 10) : date,
      startTime: linkedBooking ? linkedBooking.startsAt.slice(11, 16) : startTime,
      endTime: linkedBooking ? linkedBooking.endsAt.slice(11, 16) : endTime,
      requiredPlayers: Math.max(2, Number(requiredPlayers) || 10),
      skillLevel,
      status: publishMode,
      invitedUsernames,
      description: description.trim() || null,
      exactVenueDetails: linkedBooking
        ? `${linkedBooking.facilityName}, ${linkedBooking.facilityArea}, ${linkedBooking.facilityDistrict}`
        : exactVenueDetails.trim() || null,
      meetingInstructions: meetingInstructions.trim() || null,
    });
    router.push(`/${locale}/matches/${encodeURIComponent(created.matchId)}`);
  }

  return (
    <main className="min-h-screen bg-bg-canvas text-text-primary">
      <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
        <Breadcrumbs
          items={[
            { label: t("discovery.page_title"), href: "/matches" },
            { label: t("create.page_title") },
          ]}
        />

        <header className="mt-4">
          <h1 className="text-h1 text-text-primary">{t("create.page_title")}</h1>
          <p className="mt-2 text-sm text-text-secondary">
            {t("create.subtitle")}
          </p>
        </header>

        {!canCreateMatch ? (
          <div className="mt-6 rounded-md border border-border-subtle bg-bg-surface p-6">
            <p className="text-sm text-text-secondary">
              {t("create.login_required")}
            </p>
            {!session.isAuthenticated && (
              <Link
                href={`/${locale}/login?next=${encodeURIComponent("/matches/create")}`}
                className="mt-4 inline-flex min-h-[44px] items-center rounded-sm bg-brand-primary px-5 text-sm font-semibold text-white no-underline hover:bg-brand-primary-hover"
              >
                {tCommon("nav.login")}
              </Link>
            )}
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            className="mt-6 space-y-6 rounded-md border border-border-subtle bg-bg-surface p-6"
          >
            {/* Publish Mode */}
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => setPublishMode("Open")}
                aria-pressed={publishMode === "Open"}
                className={`min-h-[40px] rounded-sm border px-4 text-sm font-semibold ${
                  publishMode === "Open"
                    ? "border-brand-primary bg-brand-primary text-white"
                    : "border-border-strong bg-bg-surface text-text-primary"
                }`}
              >
                {t("create.mode_publish")}
              </button>
              <button
                type="button"
                onClick={() => setPublishMode("Draft")}
                aria-pressed={publishMode === "Draft"}
                className={`min-h-[40px] rounded-sm border px-4 text-sm font-semibold ${
                  publishMode === "Draft"
                    ? "border-brand-primary bg-brand-primary text-white"
                    : "border-border-strong bg-bg-surface text-text-primary"
                }`}
              >
                {t("create.mode_draft")}
              </button>
            </div>

            {/* Optional Booking Linkage */}
            <div>
              <label
                htmlFor="match-booking-link"
                className="mb-1.5 block text-sm font-medium"
              >
                {t("create.booking_link_label")}
              </label>
              <select
                id="match-booking-link"
                value={bookingId}
                onChange={(e) => setBookingId(e.target.value)}
                className="min-h-[44px] w-full rounded-sm border border-border-strong bg-bg-surface px-3 text-sm"
              >
                <option value="">{t("create.no_booking_option")}</option>
                {userConfirmedBookings.map((b) => (
                  <option key={b.bookingId} value={b.bookingId}>
                    {b.facilityName} · {b.startsAt.slice(0, 10)} (
                    {b.status})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="match-title"
                  className="mb-1.5 block text-sm font-medium"
                >
                  {t("create.title_label")}
                </label>
                <input
                  id="match-title"
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={t("create.title_placeholder")}
                  className="min-h-[44px] w-full rounded-sm border border-border-strong px-3 text-sm"
                />
              </div>

              <div>
                <label
                  htmlFor="match-sport"
                  className="mb-1.5 block text-sm font-medium"
                >
                  {t("create.sport_label")}
                </label>
                <select
                  id="match-sport"
                  value={sport}
                  onChange={(e) => setSport(e.target.value)}
                  className="min-h-[44px] w-full rounded-sm border border-border-strong bg-bg-surface px-3 text-sm"
                >
                  <option value="football">{tCommon("sport.football")}</option>
                  <option value="cricket">{tCommon("sport.cricket")}</option>
                  <option value="badminton">
                    {tCommon("sport.badminton")}
                  </option>
                </select>
              </div>
            </div>

            {!linkedBooking && (
              <>
                <div className="grid gap-4 sm:grid-cols-3">
                  <div>
                    <label
                      htmlFor="match-division"
                      className="mb-1.5 block text-sm font-medium"
                    >
                      {t("create.division_label")}
                    </label>
                    <select
                      id="match-division"
                      value={division}
                      onChange={(e) => {
                        setDivision(e.target.value);
                        const first = BANGLADESH_DIVISIONS.find(
                          (d) => d.en === e.target.value,
                        )?.districts[0]?.en;
                        if (first) setDistrict(first);
                      }}
                      className="min-h-[44px] w-full rounded-sm border border-border-strong bg-bg-surface px-3 text-sm"
                    >
                      {BANGLADESH_DIVISIONS.map((d) => (
                        <option key={d.slug} value={d.en}>
                          {isBangla ? d.bn : d.en}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="match-district"
                      className="mb-1.5 block text-sm font-medium"
                    >
                      {t("create.district_label")}
                    </label>
                    <select
                      id="match-district"
                      value={district}
                      onChange={(e) => setDistrict(e.target.value)}
                      className="min-h-[44px] w-full rounded-sm border border-border-strong bg-bg-surface px-3 text-sm"
                    >
                      {districtsForDivision.map((d) => (
                        <option key={d.slug} value={d.en}>
                          {isBangla ? d.bn : d.en}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="match-area"
                      className="mb-1.5 block text-sm font-medium"
                    >
                      {t("create.area_label")}
                    </label>
                    <input
                      id="match-area"
                      type="text"
                      required
                      value={area}
                      onChange={(e) => setArea(e.target.value)}
                      className="min-h-[44px] w-full rounded-sm border border-border-strong px-3 text-sm"
                    />
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-3">
                  <div>
                    <label
                      htmlFor="match-date"
                      className="mb-1.5 block text-sm font-medium"
                    >
                      {t("create.date_label")}
                    </label>
                    <input
                      id="match-date"
                      type="date"
                      required
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      className="min-h-[44px] w-full rounded-sm border border-border-strong px-3 text-sm"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="match-start"
                      className="mb-1.5 block text-sm font-medium"
                    >
                      {t("create.start_time_label")}
                    </label>
                    <input
                      id="match-start"
                      type="time"
                      required
                      value={startTime}
                      onChange={(e) => setStartTime(e.target.value)}
                      className="min-h-[44px] w-full rounded-sm border border-border-strong px-3 text-sm"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="match-end"
                      className="mb-1.5 block text-sm font-medium"
                    >
                      {t("create.end_time_label")}
                    </label>
                    <input
                      id="match-end"
                      type="time"
                      required
                      value={endTime}
                      onChange={(e) => setEndTime(e.target.value)}
                      className="min-h-[44px] w-full rounded-sm border border-border-strong px-3 text-sm"
                    />
                  </div>
                </div>
              </>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="match-players"
                  className="mb-1.5 block text-sm font-medium"
                >
                  {t("create.players_label")}
                </label>
                <input
                  id="match-players"
                  type="number"
                  min={2}
                  max={30}
                  required
                  value={requiredPlayers}
                  onChange={(e) => setRequiredPlayers(Number(e.target.value))}
                  className="min-h-[44px] w-full rounded-sm border border-border-strong px-3 text-sm"
                />
              </div>

              <div>
                <label
                  htmlFor="match-skill"
                  className="mb-1.5 block text-sm font-medium"
                >
                  {t("create.skill_label")}
                </label>
                <select
                  id="match-skill"
                  value={skillLevel}
                  onChange={(e) => setSkillLevel(e.target.value as SkillLevel)}
                  className="min-h-[44px] w-full rounded-sm border border-border-strong bg-bg-surface px-3 text-sm"
                >
                  <option value="any">{tCommon("skill_level.any")}</option>
                  <option value="beginner">
                    {tCommon("skill_level.beginner")}
                  </option>
                  <option value="intermediate">
                    {tCommon("skill_level.intermediate")}
                  </option>
                  <option value="advanced">
                    {tCommon("skill_level.advanced")}
                  </option>
                  <option value="professional">
                    {tCommon("skill_level.professional")}
                  </option>
                </select>
              </div>
            </div>

            <div>
              <label
                htmlFor="match-desc"
                className="mb-1.5 block text-sm font-medium"
              >
                {t("create.description_label")}
              </label>
              <textarea
                id="match-desc"
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full rounded-sm border border-border-strong p-3 text-sm"
              />
            </div>

            {!linkedBooking && (
              <div>
                <label
                  htmlFor="match-exact-venue"
                  className="mb-1.5 block text-sm font-medium"
                >
                  {t("create.exact_venue_label")}
                </label>
                <input
                  id="match-exact-venue"
                  type="text"
                  value={exactVenueDetails}
                  onChange={(e) => setExactVenueDetails(e.target.value)}
                  className="min-h-[44px] w-full rounded-sm border border-border-strong px-3 text-sm"
                />
              </div>
            )}

            <div>
              <label
                htmlFor="match-meeting"
                className="mb-1.5 block text-sm font-medium"
              >
                {t("create.meeting_label")}
              </label>
              <input
                id="match-meeting"
                type="text"
                value={meetingInstructions}
                onChange={(e) => setMeetingInstructions(e.target.value)}
                className="min-h-[44px] w-full rounded-sm border border-border-strong px-3 text-sm"
              />
            </div>

            {/* Invite Players */}
            <div>
              <p className="mb-2 text-sm font-medium">
                {t("create.invite_players_label")}
              </p>
              <div className="flex flex-wrap gap-2">
                {MOCK_PLAYERS.filter(
                  (p) => p.username !== session.username,
                ).map((player) => {
                  const selected = invitedUsernames.includes(player.username);
                  return (
                    <button
                      key={player.username}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => toggleInvite(player.username)}
                      className={`min-h-[36px] rounded-full border px-3 text-xs font-medium ${
                        selected
                          ? "border-brand-primary bg-brand-primary text-white"
                          : "border-border-strong bg-bg-surface text-text-primary"
                      }`}
                    >
                      {player.displayName} (@{player.username})
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="submit"
              className="inline-flex min-h-[44px] items-center rounded-sm bg-brand-primary px-6 text-sm font-semibold text-white hover:bg-brand-primary-hover"
            >
              {t("create.submit_button")}
            </button>
          </form>
        )}
      </div>
    </main>
  );
}
