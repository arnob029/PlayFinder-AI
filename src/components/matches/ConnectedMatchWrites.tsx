"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { changeCommunityParticipation, createCommunityMatch, editCommunityMatch, respondToCommunityInvitation, sendCommunityInvitation } from "@/lib/data/services/community-match-actions";
import type { MatchEditDetails } from "@/lib/data/services/connected-matches";
import { BANGLADESH_DIVISIONS } from "@/lib/data/bangladesh-locations";
import type { AppLocale } from "@/lib/i18n/config";

const matchSkills = ["any", "beginner", "intermediate", "advanced", "professional"] as const;

export function ConnectedMatchForm({ locale, sports }: { locale: AppLocale; sports: { value: string; label: string }[] }) {
  const t = useTranslations("matches");
  const common = useTranslations("common");
  const [status, action, pending] = useActionState(createCommunityMatch.bind(null, locale), "idle");
  return (
    <form action={action} className="lime-submit grid gap-4 rounded-2xl border border-border-subtle bg-bg-surface p-5 shadow-sm sm:p-6 sm:grid-cols-2">
      <Select name="sport" label={t("create.sport_label")} options={sports} required />
      <Select name="district" label={t("create.district_label")} required options={BANGLADESH_DIVISIONS.flatMap((division) =>
        division.districts.map((district) => ({ value: district.slug, label: district[locale] })),
      )} />
      <Input name="startsAt" label={t("create.start_time_label")} type="datetime-local" required />
      <Input name="endsAt" label={t("create.end_time_label")} type="datetime-local" required />
      <Input name="requiredPlayers" label={t("create.players_label")} type="number" min={2} required />
      <Select name="skill" label={t("create.skill_label")} options={matchSkills.map(
        (value) => ({ value, label: common(`skill_level.${value}`) }),
      )} required />
      <Input name="venue" label={t("create.exact_venue_label")} maxLength={500} />
      <Input name="instructions" label={t("create.meeting_label")} maxLength={500} />
      <p className="text-sm text-text-secondary sm:col-span-2">{t("connected.public_district_notice")}</p>
      {status !== "idle" && <p role="alert" className="text-status-error-text sm:col-span-2">{t(`write_status.${status}`)}</p>}
      <Button type="submit" isLoading={pending}>{t("create.submit_button")}</Button>
    </form>
  );
}

export function EditCommunityMatchForm({ locale, matchId, edit }: { locale: AppLocale; matchId: string; edit: MatchEditDetails }) {
  const t = useTranslations("matches");
  const common = useTranslations("common");
  const [status, submit, pending] = useActionState(editCommunityMatch.bind(null, locale, matchId, edit.revision), "idle");
  return (
    <details className="space-y-3 rounded-md border border-border-subtle bg-bg-surface p-5">
      <summary className="cursor-pointer font-semibold">{t("edit.heading")}</summary>
      <p className="text-sm text-text-secondary">{t("edit.notice")}</p>
      <form action={submit} className="space-y-3">
        <fieldset key={edit.revision} className="grid gap-3 sm:grid-cols-2" disabled={pending}>
          <Input name="startsAt" label={t("create.start_time_label")} type="datetime-local" defaultValue={edit.starts_at} required />
          <Input name="endsAt" label={t("create.end_time_label")} type="datetime-local" defaultValue={edit.ends_at} required />
          <Input name="requiredPlayers" label={t("create.players_label")} type="number" min={2} max={2147483647} defaultValue={edit.required_players} required />
          <Select name="skill" label={t("create.skill_label")} defaultValue={edit.skill} required
            options={matchSkills.map((value) => ({ value, label: common(`skill_level.${value}`) }))} />
          <Input name="venue" label={t("create.exact_venue_label")} maxLength={500} defaultValue={edit.exact_venue ?? ""} />
          <Input name="instructions" label={t("create.meeting_label")} maxLength={500} defaultValue={edit.instructions ?? ""} />
        </fieldset>
        <Button type="submit" isLoading={pending}>{t("edit.save")}</Button>
        {status !== "idle" && <p role={status === "saved" || status === "unchanged" ? "status" : "alert"}>
          {t(status === "conflict" || status === "unchanged" ? `edit.${status}` : `write_status.${status}`)}
        </p>}
      </form>
    </details>
  );
}

export function ParticipationForm({ locale, matchId, action, username }: {
  locale: AppLocale;
  matchId: string;
  action: "request_join" | "leave" | "confirm";
  username?: string;
}) {
  const t = useTranslations("matches");
  const [status, submit, pending] = useActionState(changeCommunityParticipation.bind(null, locale, matchId), "idle");
  return (
    <form action={submit} className="space-y-2">
      <input type="hidden" name="action" value={action} />
      {username && <input type="hidden" name="username" value={username} />}
      <Button type="submit" isLoading={pending} variant={action === "leave" ? "secondary" : "primary"}>
        {t(`connected.${action}`)}
      </Button>
      {status !== "idle" && <p role={status === "saved" ? "status" : "alert"} className="text-sm">{t(`write_status.${status}`)}</p>}
    </form>
  );
}

export function SendInvitationForm({ locale, matchId }: { locale: AppLocale; matchId: string }) {
  const t = useTranslations("matches");
  const [status, submit, pending] = useActionState(sendCommunityInvitation.bind(null, locale, matchId), "idle");
  return (
    <form action={submit} className="space-y-3 rounded-md border border-border-subtle bg-bg-surface p-5">
      <h2 className="text-h3">{t("invitations.send_heading")}</h2>
      <Input name="username" label={t("invitations.username")} required pattern="[A-Za-z0-9_]{3,32}" maxLength={32} />
      <Button type="submit" isLoading={pending}>{t("invitations.send")}</Button>
      {status !== "idle" && <p role={status === "saved" ? "status" : "alert"}>{t(`write_status.${status}`)}</p>}
    </form>
  );
}

export function InvitationResponseForm({ locale, matchId, invitationId }: {
  locale: AppLocale; matchId: string; invitationId: string;
}) {
  const t = useTranslations("matches");
  const [status, submit, pending] = useActionState(respondToCommunityInvitation.bind(null, locale, invitationId, matchId), "idle");
  return (
    <form action={submit} className="flex flex-wrap gap-2">
      <Button type="submit" name="response" value="Accepted" isLoading={pending}>{t("invitations.accept")}</Button>
      <Button type="submit" name="response" value="Declined" isLoading={pending} variant="secondary">{t("invitations.decline")}</Button>
      {status !== "idle" && <p role={status === "saved" ? "status" : "alert"} className="w-full">{t(`write_status.${status}`)}</p>}
    </form>
  );
}
