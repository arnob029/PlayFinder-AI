"use client";

import * as React from "react";
import { useTranslations } from "next-intl";
import { InvitePlayerModal } from "./InvitePlayerModal";

interface PlayerProfileActionsProps {
  username: string;
  displayName: string;
}

export function PlayerProfileActions({
  username,
  displayName,
}: PlayerProfileActionsProps) {
  const t = useTranslations("players");
  const [inviteOpen, setInviteOpen] = React.useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setInviteOpen(true)}
        className="inline-flex min-h-[44px] items-center justify-center rounded-sm bg-brand-primary px-5 text-sm font-semibold text-white transition-colors hover:bg-brand-primary-hover"
      >
        {t("discovery.invite_to_match")}
      </button>

      <InvitePlayerModal
        open={inviteOpen}
        onClose={() => setInviteOpen(false)}
        playerUsername={username}
        playerDisplayName={displayName}
      />
    </>
  );
}
