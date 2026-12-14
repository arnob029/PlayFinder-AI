"use client";

import * as React from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";

import type { AppLocale } from "@/lib/i18n/config";
import { useMockAuth } from "@/lib/auth/MockAuthContext";
import { useOptionalPlatformStore } from "@/lib/data/PlatformStoreContext";
import { Modal } from "@/components/ui/Modal";
import { formatDate } from "@/lib/i18n/formatters";

interface InvitePlayerModalProps {
  open: boolean;
  onClose: () => void;
  playerUsername: string;
  playerDisplayName: string;
}

export function InvitePlayerModal({
  open,
  onClose,
  playerUsername,
  playerDisplayName,
}: InvitePlayerModalProps) {
  const locale = useLocale() as AppLocale;
  const t = useTranslations("players");
  const { session } = useMockAuth();
  const store = useOptionalPlatformStore();

  const [selectedMatchId, setSelectedMatchId] = React.useState("");
  const [inviteSent, setInviteSent] = React.useState(false);

  const organizerMatches = React.useMemo(() => {
    if (!store || !session.isAuthenticated) return [];
    return store.matches.filter(
      (m) =>
        (m.organizer.userId === session.userId ||
          m.organizer.username === session.username) &&
        m.status !== "Cancelled" &&
        m.status !== "Completed" &&
        m.status !== "Verified",
    );
  }, [store, session.isAuthenticated, session.userId, session.username]);

  const effectiveMatchId = selectedMatchId || organizerMatches[0]?.matchId || "";

  function handleClose() {
    setInviteSent(false);
    setSelectedMatchId("");
    onClose();
  }

  function handleSendInvite() {
    if (!store || !effectiveMatchId) return;
    store.invitePlayerToMatch(effectiveMatchId, playerUsername);
    setInviteSent(true);
  }

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title={t("invite_modal.title", { name: playerDisplayName })}
      closeLabel={t("invite_modal.close")}
    >
      {!session.isAuthenticated ? (
        <div className="space-y-4">
          <p className="text-sm text-text-secondary">
            {t("invite_modal.login_required")}
          </p>
          <Link
            href={`/${locale}/login?next=${encodeURIComponent(`/players/${playerUsername}`)}`}
            onClick={onClose}
            className="inline-flex min-h-[44px] items-center rounded-sm bg-brand-primary px-4 text-sm font-semibold text-white no-underline hover:bg-brand-primary-hover"
          >
            Log In
          </Link>
        </div>
      ) : inviteSent ? (
        <div className="space-y-4">
          <div
            role="status"
            className="rounded-sm border border-status-success-border bg-status-success-bg p-3 text-sm text-status-success-text"
          >
            {t("invite_modal.invite_sent", { username: playerUsername })}
          </div>
          <div className="flex justify-end gap-2">
            <Link
              href={`/${locale}/matches/${encodeURIComponent(effectiveMatchId)}`}
              onClick={handleClose}
              className="inline-flex min-h-[40px] items-center rounded-sm bg-brand-primary px-4 text-sm font-semibold text-white no-underline"
            >
              View Match
            </Link>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {organizerMatches.length > 0 ? (
            <>
              <div>
                <label
                  htmlFor="invite-match-select"
                  className="mb-1.5 block text-sm font-medium text-text-primary"
                >
                  {t("invite_modal.select_match")}
                </label>
                <select
                  id="invite-match-select"
                  value={effectiveMatchId}
                  onChange={(e) => setSelectedMatchId(e.target.value)}
                  className="min-h-[44px] w-full rounded-sm border border-border-strong bg-bg-surface px-3 text-sm"
                >
                  {organizerMatches.map((m) => (
                    <option key={m.matchId} value={m.matchId}>
                      {m.sport} · {m.generalLocation} ·{" "}
                      {formatDate(m.startsAt, locale)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={handleSendInvite}
                  disabled={!effectiveMatchId}
                  className="inline-flex min-h-[44px] items-center rounded-sm bg-brand-primary px-5 text-sm font-semibold text-white hover:bg-brand-primary-hover disabled:opacity-50"
                >
                  {t("invite_modal.send_invite")}
                </button>

                <Link
                  href={`/${locale}/matches/create?invite=${encodeURIComponent(playerUsername)}`}
                  onClick={onClose}
                  className="inline-flex min-h-[44px] items-center rounded-sm border border-brand-primary px-4 text-sm font-semibold text-brand-primary no-underline hover:bg-brand-primary-subtle"
                >
                  {t("invite_modal.create_with_player")}
                </Link>
              </div>
            </>
          ) : (
            <div className="space-y-4">
              <p className="text-sm text-text-secondary">
                {t("invite_modal.no_matches")}
              </p>
              <Link
                href={`/${locale}/matches/create?invite=${encodeURIComponent(playerUsername)}`}
                onClick={onClose}
                className="inline-flex min-h-[44px] items-center rounded-sm bg-brand-primary px-5 text-sm font-semibold text-white no-underline hover:bg-brand-primary-hover"
              >
                {t("invite_modal.create_with_player")}
              </Link>
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}
