"use client";

import * as React from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";

import type { AppLocale } from "@/lib/i18n/config";
import type { MatchDetailResponse, MatchStatus } from "@/lib/data/contracts";
import { formatDateTime } from "@/lib/i18n/formatters";
import { useMockAuth } from "@/lib/auth/MockAuthContext";
import { useOptionalPlatformStore } from "@/lib/data/PlatformStoreContext";
import { MOCK_PLAYER_PROFILES } from "@/lib/data/mocks/players.mock";
import { SportsHero } from "@/components/ui/SportsHero";
import { SITE_IMAGES } from "@/lib/assets/site-images";
import { Breadcrumbs } from "@/components/navigation/Breadcrumbs";
import { StatusBadge } from "@/components/ui/StatusBadge";

interface MatchDetailPageContentProps {
  matchId: string;
  initialPublicMatch: MatchDetailResponse | null;
}

const ORGANIZER_STATUS_OPTIONS: MatchStatus[] = [
  "Draft",
  "Open",
  "Recruiting",
  "Ready",
  "Confirmed",
  "Ongoing",
  "Completed",
  "Verified",
  "Cancelled",
];

export function MatchDetailPageContent({
  matchId,
  initialPublicMatch,
}: MatchDetailPageContentProps) {
  const locale = useLocale() as AppLocale;
  const t = useTranslations("matches");
  const tCommon = useTranslations("common");
  const { session } = useMockAuth();
  const store = useOptionalPlatformStore();

  const match =
    store?.getMatchDetailForCurrentSession(matchId) ?? initialPublicMatch;

  const [inviteUsername, setInviteUsername] = React.useState("");
  const [selectedBookingId, setSelectedBookingId] = React.useState("");
  const [statusOverride, setStatusOverride] = React.useState<MatchStatus | null>(
    null,
  );
  const nextStatus = statusOverride ?? match?.status ?? "Open";
  const [reviewTarget, setReviewTarget] = React.useState("");
  const [reviewScore, setReviewScore] = React.useState(5);
  const [reviewComment, setReviewComment] = React.useState("");

  if (!match) {
    return (
      <main className="mx-auto max-w-4xl px-4 py-12">
        <div className="rounded-md border border-border-subtle bg-bg-surface p-8 text-center">
          <h1 className="text-h2 text-text-primary">
            {tCommon("empty_generic")}
          </h1>
          <Link
            href={`/${locale}/matches`}
            className="mt-4 inline-flex min-h-[44px] items-center rounded-full bg-brand-accent px-5 text-sm font-semibold text-brand-primary no-underline"
          >
            {t("detail.back_to_matches")}
          </Link>
        </div>
      </main>
    );
  }

  const userBookings = (store?.bookings ?? []).filter(
    (b) => b.playerUserId === session.userId && b.status === "Confirmed",
  );
  const organizerHasProfile = MOCK_PLAYER_PROFILES.some(
    (profile) => profile.username === match.organizer.username,
  );

  const reviewableParticipants =
    match.accessTier === 3
      ? match.participants.filter((p) => p.username !== session.username)
      : [];

  function handleReviewSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!store || !reviewTarget) return;
    store.submitPostMatchReview({
      matchId: match!.matchId,
      reviewedUsername: reviewTarget,
      teamwork: reviewScore,
      punctuality: reviewScore,
      sportsmanship: reviewScore,
      communication: reviewScore,
      reliability: reviewScore,
      comment: reviewComment.trim(),
    });
    setReviewComment("");
  }

  return (
    <main className="min-h-screen bg-bg-canvas text-text-primary">
      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
        <Breadcrumbs
          items={[
            { label: t("discovery.page_title"), href: "/matches" },
            { label: `${tCommon(`sport.${match.sport}`)} · ${match.generalLocation}` },
          ]}
        />

        <div className="mt-4">
          <Link
            href={`/${locale}/matches`}
            className="inline-flex min-h-[40px] items-center gap-2 text-sm font-medium text-brand-primary hover:underline"
          >
            <span aria-hidden="true">←</span>
            {t("detail.back_to_matches")}
          </Link>
        </div>

        {/* Tier 1 Public Summary */}
        <SportsHero
          image={SITE_IMAGES.profileCover}
          eyebrow={match.status}
          title={`${tCommon(`sport.${match.sport}`)} · ${match.generalLocation}`}
        >
          <span className="sports-action">
            {formatDateTime(match.startsAt, locale, {
              timeZone: match.timeZone,
            })}
          </span>
        </SportsHero>

        <section className="mt-4 rounded-2xl border border-border-subtle bg-bg-surface p-5 shadow-sm sm:p-6">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge tone="info">{match.status}</StatusBadge>
            <StatusBadge tone="neutral">
              Tier {match.accessTier}
            </StatusBadge>
          </div>
          <dl className="mt-4 grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl bg-bg-canvas p-4 text-sm">
              <dt className="text-text-secondary">{t("detail.organizer_label")}</dt>
              <dd className="mt-1 font-semibold">
                {organizerHasProfile ? (
                  <Link
                    href={`/${locale}/players/${encodeURIComponent(match.organizer.username)}`}
                    className="text-brand-primary hover:underline"
                  >
                    {match.organizer.displayName}
                  </Link>
                ) : (
                  <span>{match.organizer.displayName}</span>
                )}
              </dd>
            </div>
            <div className="rounded-xl bg-bg-canvas p-4 text-sm">
              <dt className="text-text-secondary">{t("create.skill_label")}</dt>
              <dd className="mt-1 font-semibold text-brand-primary">{tCommon(`skill_level.${match.skillLevel}`)}</dd>
            </div>
            <div className="rounded-xl bg-bg-canvas p-4 text-sm">
              <dt className="text-text-secondary">{t("create.players_label")}</dt>
              <dd className="mt-1 font-semibold tabular-nums text-brand-primary">
                {t("discovery.confirmed_roster_count", {
                  confirmed: match.confirmedPlayers,
                  required: match.requiredPlayers,
                })}
              </dd>
            </div>
          </dl>

          {match.description && (
            <p className="mt-4 text-sm leading-relaxed text-text-secondary">
              {match.description}
            </p>
          )}
        </section>

        {/* Tier 1 / Tier 2 Privacy Notice & Join Action */}
        {match.accessTier !== 3 && (
          <section className="mt-6 rounded-2xl border border-border-subtle bg-bg-surface p-6 shadow-sm">
            <p className="text-sm text-text-secondary">
              {t("detail.privacy_locked_notice")}
            </p>

            {match.accessTier === 1 ? (
              <Link
                href={`/${locale}/login?next=${encodeURIComponent(`/matches/${match.matchId}`)}`}
                className="mt-4 inline-flex min-h-[44px] items-center rounded-full bg-brand-accent px-5 text-sm font-semibold text-brand-primary no-underline hover:brightness-95"
              >
                {t("detail.login_to_join")}
              </Link>
            ) : (
              <div className="mt-4">
                {match.viewerParticipantStatus === "Invited" ? (
                  <p className="text-sm font-medium text-brand-primary">
                    {t("detail.invited_notice")}
                  </p>
                ) : match.viewerParticipantStatus === "Joined" ? (
                  <StatusBadge tone="warning" size="md">
                    {t("detail.request_cta")}
                  </StatusBadge>
                ) : match.canJoin ? (
                  <button
                    type="button"
                    onClick={() => store?.requestJoinMatch(match.matchId)}
                    className="inline-flex min-h-[44px] items-center rounded-full bg-brand-accent px-5 text-sm font-semibold text-brand-primary hover:brightness-95"
                  >
                    {t("detail.join_cta")}
                  </button>
                ) : null}
              </div>
            )}
          </section>
        )}

        {/* Tier 3 Confirmed Participant & Organizer Details */}
        {match.accessTier === 3 && (
          <div className="mt-6 space-y-6">
            {/* Private Venue & Linked Booking (Source of Truth) */}
            <section className="rounded-2xl border border-brand-accent bg-brand-accent-subtle p-6 shadow-sm">
              <h2 className="text-h3 text-brand-primary">
                {t("detail.venue_label")}
              </h2>
              <p className="mt-2 text-sm font-semibold text-text-primary">
                {match.exactVenueDetails}
              </p>

              {match.meetingInstructions && (
                <div className="mt-3">
                  <p className="text-xs font-semibold text-text-secondary">
                    {t("detail.meeting_instructions_label")}
                  </p>
                  <p className="mt-1 text-sm text-text-primary">
                    {match.meetingInstructions}
                  </p>
                </div>
              )}

              {match.bookingReference && (
                <div className="mt-3 text-xs text-text-secondary">
                  <strong>{t("detail.booking_ref_label")}:</strong>{" "}
                  {match.bookingReference}
                  {match.linkedBooking && (
                    <>
                      {" "}
                      ·{" "}
                      <Link
                        href={`/${locale}/facilities/${encodeURIComponent(match.linkedBooking.facilitySlug)}`}
                        className="font-semibold text-brand-primary hover:underline"
                      >
                        {match.linkedBooking.facilityName} (
                        {match.linkedBooking.status})
                      </Link>
                    </>
                  )}
                </div>
              )}
            </section>

            {/* Confirmed Roster Only */}
            <section className="rounded-2xl border border-border-subtle bg-bg-surface p-6 shadow-sm">
              <h2 className="text-h3 text-text-primary">
                {t("detail.participants_label")} ({match.participants.length}/
                {match.requiredPlayers})
              </h2>

              {match.participants.length === 0 ? (
                <p className="mt-3 text-sm text-text-secondary">
                  {t("detail.no_confirmed_participants")}
                </p>
              ) : (
                <ul className="mt-4 divide-y divide-border-subtle">
                  {match.participants.map((p) => (
                    <li
                      key={p.participantId}
                      className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
                    >
                      <div>
                        <Link
                          href={`/${locale}/players/${encodeURIComponent(p.username)}`}
                          className="font-semibold text-text-primary hover:text-brand-primary"
                        >
                          {p.displayName}
                        </Link>
                        <span className="ml-2 text-xs text-text-secondary">
                          @{p.username}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        {p.teamLabel && (
                          <StatusBadge tone="neutral">
                            {p.teamLabel}
                          </StatusBadge>
                        )}
                        <StatusBadge tone="success">
                          {t("participant_status.confirmed")}
                        </StatusBadge>
                        {match.viewerIsOrganizer &&
                          p.username !== session.username && (
                            <button
                              type="button"
                              onClick={() =>
                                store?.organizerUpdateParticipant(
                                  match.matchId,
                                  p.participantId,
                                  "Removed",
                                )
                              }
                              className="text-xs font-semibold text-status-error-text hover:underline"
                            >
                              {t("detail.remove_player")}
                            </button>
                          )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {/* Organizer Controls */}
            {match.viewerIsOrganizer && store && (
              <section className="space-y-5 rounded-2xl border border-border-subtle bg-bg-surface p-6 shadow-sm">
                <h2 className="text-h3 text-text-primary">
                  {t("detail.organizer_controls")}
                </h2>

                {/* Unconfirmed Invitations / Requests */}
                <div>
                  <h3 className="text-sm font-semibold text-text-primary">
                    {t("detail.unconfirmed_requests")}
                  </h3>
                  {match.organizerManagedParticipants &&
                  match.organizerManagedParticipants.length > 0 ? (
                    <ul className="mt-2 divide-y divide-border-subtle rounded-sm border border-border-subtle">
                      {match.organizerManagedParticipants.map((p) => (
                        <li
                          key={p.participantId}
                          className="flex flex-wrap items-center justify-between gap-2 p-3 text-sm"
                        >
                          <span>
                            {p.displayName} (@{p.username}) —{" "}
                            <span className="text-xs font-medium text-text-secondary">
                              {p.status}
                            </span>
                          </span>
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                store.organizerUpdateParticipant(
                                  match.matchId,
                                  p.participantId,
                                  "Confirmed",
                                  "Team A",
                                )
                              }
                              className="rounded-full bg-brand-accent px-3 py-1 text-xs font-semibold text-brand-primary"
                            >
                              {t("detail.confirm_player")}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                store.organizerUpdateParticipant(
                                  match.matchId,
                                  p.participantId,
                                  "Removed",
                                )
                              }
                              className="rounded-sm border border-border-strong px-3 py-1 text-xs font-medium text-status-error-text"
                            >
                              {t("detail.remove_player")}
                            </button>
                          </div>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-1 text-xs text-text-secondary">—</p>
                  )}
                </div>

                {/* Invite Player */}
                <div className="flex flex-wrap items-end gap-3">
                  <div className="flex-1">
                    <label
                      htmlFor="org-invite-username"
                      className="mb-1 block text-xs font-medium"
                    >
                      {t("detail.invite_player_label")}
                    </label>
                    <input
                      id="org-invite-username"
                      type="text"
                      value={inviteUsername}
                      onChange={(e) => setInviteUsername(e.target.value)}
                      placeholder="mock_player_two"
                      className="min-h-[40px] w-full rounded-sm border border-border-strong px-3 text-sm"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (!inviteUsername.trim()) return;
                      store.invitePlayerToMatch(
                        match.matchId,
                        inviteUsername.trim(),
                      );
                      setInviteUsername("");
                    }}
                    className="min-h-[40px] rounded-full bg-brand-accent px-4 text-sm font-semibold text-brand-primary"
                  >
                    {t("detail.invite_player_cta")}
                  </button>
                </div>

                {/* Link Booking */}
                {userBookings.length > 0 && (
                  <div className="flex flex-wrap items-end gap-3">
                    <div className="flex-1">
                      <label
                        htmlFor="org-link-booking"
                        className="mb-1 block text-xs font-medium"
                      >
                        {t("detail.link_booking_label")}
                      </label>
                      <select
                        id="org-link-booking"
                        value={selectedBookingId}
                        onChange={(e) => setSelectedBookingId(e.target.value)}
                        className="min-h-[40px] w-full rounded-sm border border-border-strong bg-bg-surface px-3 text-sm"
                      >
                        <option value="">—</option>
                        {userBookings.map((b) => (
                          <option key={b.bookingId} value={b.bookingId}>
                            {b.facilityName} · {b.startsAt.slice(0, 10)}
                          </option>
                        ))}
                      </select>
                    </div>
                    <button
                      type="button"
                      disabled={!selectedBookingId}
                      onClick={() => {
                        if (!selectedBookingId) return;
                        store.linkBookingToMatch(
                          match.matchId,
                          selectedBookingId,
                        );
                        setSelectedBookingId("");
                      }}
                      className="min-h-[40px] rounded-sm border border-brand-primary px-4 text-sm font-semibold text-brand-primary disabled:opacity-50"
                    >
                      {t("detail.link_booking_cta")}
                    </button>
                  </div>
                )}

                {/* Update Status */}
                <div className="flex flex-wrap items-end gap-3">
                  <div className="flex-1">
                    <label
                      htmlFor="org-match-status"
                      className="mb-1 block text-xs font-medium"
                    >
                      {t("detail.status_label")}
                    </label>
                    <select
                      id="org-match-status"
                      value={nextStatus}
                      onChange={(e) =>
                        setStatusOverride(e.target.value as MatchStatus)
                      }
                      className="min-h-[40px] w-full rounded-sm border border-border-strong bg-bg-surface px-3 text-sm"
                    >
                      {ORGANIZER_STATUS_OPTIONS.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      store.updateMatchStatus(match.matchId, nextStatus)
                    }
                    className="min-h-[40px] rounded-full bg-brand-accent px-4 text-sm font-semibold text-brand-primary"
                  >
                    {t("detail.update_status")}
                  </button>
                </div>
              </section>
            )}

            {/* Verified-Only Post-Match Review Section */}
            <section className="rounded-2xl border border-border-subtle bg-bg-surface p-6 shadow-sm">
              <h2 className="text-h3 text-text-primary">
                {t("detail.review_cta")}
              </h2>

              {!match.canWriteReview ? (
                <p className="mt-2 text-sm text-text-secondary">
                  {t("detail.review_locked")}
                </p>
              ) : reviewableParticipants.length === 0 ? (
                <p className="mt-2 text-sm text-text-secondary">
                  {t("detail.no_confirmed_participants")}
                </p>
              ) : (
                <form onSubmit={handleReviewSubmit} className="mt-4 space-y-4">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <select
                      aria-label="Participant"
                      value={reviewTarget}
                      onChange={(e) => setReviewTarget(e.target.value)}
                      required
                      className="min-h-[42px] rounded-sm border border-border-strong bg-bg-surface px-3 text-sm"
                    >
                      <option value="">Select teammate</option>
                      {reviewableParticipants.map((p) => (
                        <option key={p.participantId} value={p.username}>
                          {p.displayName} (@{p.username})
                        </option>
                      ))}
                    </select>

                    <select
                      aria-label="Rating"
                      value={reviewScore}
                      onChange={(e) => setReviewScore(Number(e.target.value))}
                      className="min-h-[42px] rounded-sm border border-border-strong bg-bg-surface px-3 text-sm"
                    >
                      {[5, 4, 3, 2, 1].map((v) => (
                        <option key={v} value={v}>
                          {v} / 5
                        </option>
                      ))}
                    </select>
                  </div>

                  <textarea
                    rows={2}
                    value={reviewComment}
                    onChange={(e) => setReviewComment(e.target.value)}
                    placeholder="Optional teamwork feedback..."
                    className="w-full rounded-sm border border-border-strong p-3 text-sm"
                  />

                  <button
                    type="submit"
                    className="min-h-[42px] rounded-full bg-brand-accent px-5 text-sm font-semibold text-brand-primary"
                  >
                    {t("detail.review_cta")}
                  </button>

                  {store?.submittedReviewKeys.some((k) =>
                    k.startsWith(`${match.matchId}:`),
                  ) && (
                    <p
                      role="status"
                      className="text-sm font-medium text-status-success-text"
                    >
                      {t("detail.review_submitted")}
                    </p>
                  )}
                </form>
              )}
            </section>
          </div>
        )}
      </div>
    </main>
  );
}
