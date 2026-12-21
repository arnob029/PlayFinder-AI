"use client";

import { FACILITY_DISCOVERY_SPORTS } from "@/lib/data/contracts/facility";
import * as React from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";

import type { AppLocale } from "@/lib/i18n/config";
import type { MatchStatus } from "@/lib/data/contracts";
import { formatDateTime } from "@/lib/i18n/formatters";
import { useMockAuth } from "@/lib/auth/MockAuthContext";
import { useOptionalPlatformStore } from "@/lib/data/PlatformStoreContext";
import { Breadcrumbs } from "@/components/navigation/Breadcrumbs";
import { StatusBadge, type StatusBadgeTone } from "@/components/ui/StatusBadge";

type MatchTab = "discover" | "my" | "invitations" | "created" | "history";

function statusTone(status: MatchStatus): StatusBadgeTone {
  switch (status) {
    case "Open":
    case "Recruiting":
    case "Verified":
    case "Confirmed":
      return "success";
    case "Full":
    case "Ready":
    case "In Progress":
    case "Ongoing":
      return "info";
    case "Draft":
      return "warning";
    case "Cancelled":
    case "Disputed":
      return "error";
    default:
      return "neutral";
  }
}

export function MatchesHubContent() {
  const locale = useLocale() as AppLocale;
  const t = useTranslations("matches");
  const tCommon = useTranslations("common");
  const { session } = useMockAuth();
  const store = useOptionalPlatformStore();

  const [activeTab, setActiveTab] = React.useState<MatchTab>("discover");
  const [sportFilter, setSportFilter] = React.useState("");
  const [skillFilter, setSkillFilter] = React.useState("");
  const [areaFilter, setAreaFilter] = React.useState("");
  const [mountNow] = React.useState(() => Date.now());

  const matches = React.useMemo(() => store?.matches ?? [], [store?.matches]);
  const invitations = React.useMemo(
    () => store?.invitations ?? [],
    [store?.invitations],
  );

  const playerArea = session.isAuthenticated && session.role === "player"
    ? store?.playerProfile.preferredArea.trim().toLowerCase() : undefined;
  const playerSkill = session.isAuthenticated && session.role === "player"
    ? store?.playerProfile.skillLevel : undefined;

  // Use the preferred area and compatible skill ahead of chronological order.
  const discoverMatches = React.useMemo(() => {
    const relevance = (match: (typeof matches)[number]) =>
      Number(Boolean(playerArea && match.generalLocation.toLowerCase().includes(playerArea))) * 2 +
      Number(Boolean(playerSkill && (match.skillLevel === playerSkill || match.skillLevel === "any")));
    return matches.filter((m) => {
      if (!["Open", "Recruiting", "Full", "Ready"].includes(m.status) ||
          Date.parse(m.startsAt) <= mountNow) return false;
      if (sportFilter && m.sport.toLowerCase() !== sportFilter.toLowerCase()) {
        return false;
      }
      if (skillFilter && m.skillLevel !== skillFilter) return false;
      if (
        areaFilter &&
        !m.generalLocation.toLowerCase().includes(areaFilter.toLowerCase())
      ) {
        return false;
      }
      return true;
    }).sort((left, right) => relevance(right) - relevance(left) ||
      Date.parse(left.startsAt) - Date.parse(right.startsAt));
  }, [matches, sportFilter, skillFilter, areaFilter, mountNow, playerArea, playerSkill]);

  const myMatches = React.useMemo(() => {
    if (!session.isAuthenticated) return [];
    return matches.filter(
      (m) =>
        m.status !== "Completed" &&
        m.status !== "Verified" &&
        m.status !== "Cancelled" &&
        (m.organizer.userId === session.userId ||
          m.organizer.username === session.username ||
          m.participants.some(
            (p) =>
              (p.userId === session.userId ||
                p.username === session.username) &&
              p.status === "Confirmed",
          )),
    );
  }, [matches, session]);

  const myInvitations = React.useMemo(() => {
    if (!session.isAuthenticated) return [];
    return invitations.filter(
      (i) =>
        i.inviteeUsername === session.username && i.status === "Pending",
    );
  }, [invitations, session]);

  const createdMatches = React.useMemo(() => {
    if (!session.isAuthenticated) return [];
    return matches.filter(
      (m) =>
        m.organizer.userId === session.userId ||
        m.organizer.username === session.username,
    );
  }, [matches, session]);

  const historyMatches = React.useMemo(() => {
    if (!session.isAuthenticated) return [];
    return matches.filter(
      (m) =>
        (m.status === "Completed" ||
          m.status === "Verified" ||
          m.status === "Cancelled") &&
        (m.organizer.userId === session.userId ||
          m.organizer.username === session.username ||
          m.participants.some(
            (p) =>
              (p.userId === session.userId ||
                p.username === session.username) &&
              p.status === "Confirmed",
          )),
    );
  }, [matches, session]);

  const tabs: { id: MatchTab; label: string; count?: number }[] = [
    { id: "discover", label: t("discovery.tab_discover"), count: discoverMatches.length },
    ...(session.isAuthenticated
      ? [
          { id: "my" as const, label: t("discovery.tab_my_matches"), count: myMatches.length },
          {
            id: "invitations" as const,
            label: t("discovery.tab_invitations"),
            count: myInvitations.length,
          },
          { id: "created" as const, label: t("discovery.tab_created"), count: createdMatches.length },
          { id: "history" as const, label: t("discovery.tab_history"), count: historyMatches.length },
        ]
      : []),
  ];

  const activeList =
    activeTab === "discover"
      ? discoverMatches
      : activeTab === "my"
        ? myMatches
        : activeTab === "created"
          ? createdMatches
          : activeTab === "history"
            ? historyMatches
            : [];

  return (
    <main className="min-h-screen bg-bg-canvas text-text-primary">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <Breadcrumbs items={[{ label: t("discovery.page_title") }]} />

        <header className="mt-4 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-h1 text-text-primary">
              {t("discovery.page_title")}
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-text-secondary">
              {t("discovery.subtitle")}
            </p>
          </div>

          <Link
            href={`/${locale}/matches/create`}
            className="inline-flex min-h-[44px] items-center justify-center rounded-sm bg-brand-primary px-5 text-sm font-semibold text-white no-underline hover:bg-brand-primary-hover"
          >
            + {tCommon("button.create_match")}
          </Link>
        </header>

        {/* Tabs */}
        <div
          role="tablist"
          aria-label={t("discovery.page_title")}
          className="mt-6 flex flex-wrap gap-2 border-b border-border-subtle pb-3"
        >
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex min-h-[40px] items-center gap-2 rounded-full px-4 text-sm font-medium transition-colors ${
                activeTab === tab.id
                  ? "bg-brand-primary text-white shadow-xs"
                  : "border border-border-subtle bg-bg-surface text-text-primary hover:bg-bg-surface-muted"
              }`}
            >
              <span>{tab.label}</span>
              {typeof tab.count === "number" && (
                <span
                  className={`rounded-full px-2 py-0.5 text-xs tabular-nums ${
                    activeTab === tab.id
                      ? "bg-white/20 text-white"
                      : "bg-bg-surface-muted text-text-secondary"
                  }`}
                >
                  {tab.count}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* Discovery Filters */}
        {activeTab === "discover" && (
          <div className="mt-5 grid gap-3 rounded-md border border-border-subtle bg-bg-surface p-4 sm:grid-cols-3">
            <select
              aria-label={t("create.sport_label")}
              value={sportFilter}
              onChange={(e) => setSportFilter(e.target.value)}
              className="min-h-[42px] rounded-sm border border-border-strong bg-bg-surface px-3 text-sm"
            >
              <option value="">{t("discovery.all_sports")}</option>
              {FACILITY_DISCOVERY_SPORTS.map((sport) => (
                <option key={sport} value={sport}>{tCommon(`sport.${sport}`)}</option>
              ))}
            </select>

            <select
              aria-label={t("create.skill_label")}
              value={skillFilter}
              onChange={(e) => setSkillFilter(e.target.value)}
              className="min-h-[42px] rounded-sm border border-border-strong bg-bg-surface px-3 text-sm"
            >
              <option value="">{tCommon("skill_level.any")}</option>
              <option value="beginner">{tCommon("skill_level.beginner")}</option>
              <option value="intermediate">{tCommon("skill_level.intermediate")}</option>
              <option value="advanced">{tCommon("skill_level.advanced")}</option>
              <option value="professional">{tCommon("skill_level.professional")}</option>
            </select>

            <input
              type="text"
              aria-label={t("create.area_label")}
              value={areaFilter}
              onChange={(e) => setAreaFilter(e.target.value)}
              placeholder={t("create.area_label")}
              className="min-h-[42px] rounded-sm border border-border-strong px-3 text-sm"
            />
          </div>
        )}

        {/* Invitations Tab */}
        {activeTab === "invitations" ? (
          <div className="mt-6 space-y-4">
            {myInvitations.length === 0 ? (
              <div className="rounded-md border border-border-subtle bg-bg-surface p-10 text-center text-sm text-text-secondary">
                {t("discovery.empty_invitations")}
              </div>
            ) : (
              myInvitations.map((inv) => (
                <article
                  key={inv.invitationId}
                  className="flex flex-wrap items-center justify-between gap-4 rounded-md border border-border-subtle bg-bg-surface p-5"
                >
                  <div>
                    <p className="text-base font-semibold text-text-primary">
                      {tCommon(`sport.${inv.sport}`)} · {inv.generalLocation}
                    </p>
                    <p className="mt-1 text-sm text-text-secondary">
                      {formatDateTime(inv.startsAt, locale)} ·{" "}
                      {t("detail.organizer_label")}: {inv.organizerDisplayName}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        store?.respondToInvitation(inv.invitationId, "Accepted")
                      }
                      className="min-h-[40px] rounded-sm bg-brand-primary px-4 text-sm font-semibold text-white hover:bg-brand-primary-hover"
                    >
                      {t("discovery.accept_invite")}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        store?.respondToInvitation(inv.invitationId, "Declined")
                      }
                      className="min-h-[40px] rounded-sm border border-border-strong px-4 text-sm font-medium text-text-primary hover:bg-bg-surface-muted"
                    >
                      {t("discovery.decline_invite")}
                    </button>
                    <Link
                      href={`/${locale}/matches/${encodeURIComponent(inv.matchId)}`}
                      className="inline-flex min-h-[40px] items-center rounded-sm border border-brand-primary px-4 text-sm font-medium text-brand-primary no-underline"
                    >
                      {t("discovery.view_match")}
                    </Link>
                  </div>
                </article>
              ))
            )}
          </div>
        ) : (
          <div className="mt-6">
            {activeList.length === 0 ? (
              <div className="rounded-md border border-border-subtle bg-bg-surface p-10 text-center text-sm text-text-secondary">
                {activeTab === "discover"
                  ? t("discovery.empty")
                  : activeTab === "my"
                    ? t("discovery.empty_my")
                    : activeTab === "created"
                      ? t("discovery.empty_created")
                      : t("discovery.empty_history")}
              </div>
            ) : (
              <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
                {activeList.map((match) => {
                  const confirmedCount = match.participants.filter(
                    (p) => p.status === "Confirmed",
                  ).length;
                  const remaining = Math.max(
                    0,
                    match.requiredPlayers - confirmedCount,
                  );

                  return (
                    <article
                      key={match.matchId}
                      className="flex flex-col justify-between rounded-md border border-border-subtle bg-bg-surface p-5 shadow-xs"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <StatusBadge tone={statusTone(match.status)}>
                            {match.status}
                          </StatusBadge>
                          {match.bookingReference && (
                            <span className="rounded-xs bg-brand-accent-subtle px-2 py-0.5 text-xs font-semibold text-brand-primary">
                              {t("discovery.linked_booking_badge")}
                            </span>
                          )}
                        </div>

                        <h2 className="mt-3 text-lg font-bold text-text-primary">
                          {tCommon(`sport.${match.sport}`)} ·{" "}
                          {match.generalLocation}
                        </h2>

                        <p className="mt-1 text-sm text-text-secondary">
                          {formatDateTime(match.startsAt, locale)}
                        </p>

                        {match.description && (
                          <p className="mt-3 line-clamp-2 text-sm text-text-secondary">
                            {match.description}
                          </p>
                        )}
                      </div>

                      <div className="mt-5 border-t border-border-subtle pt-4">
                        <div className="flex items-center justify-between text-xs text-text-secondary">
                          <span className="font-semibold text-text-primary tabular-nums">
                            {t("discovery.confirmed_roster_count", {
                              confirmed: confirmedCount,
                              required: match.requiredPlayers,
                            })}
                          </span>
                          <span>
                            {t("discovery.card_slots", { count: remaining })}
                          </span>
                        </div>

                        <Link
                          href={`/${locale}/matches/${encodeURIComponent(match.matchId)}`}
                          className="mt-3 inline-flex min-h-[40px] w-full items-center justify-center rounded-sm bg-brand-primary px-4 text-sm font-semibold text-white no-underline hover:bg-brand-primary-hover"
                        >
                          {t("discovery.view_match")}
                        </Link>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </main>
  );
}
