import Link from "next/link";
import type { AppLocale } from "@/lib/i18n/config";
import type { CommunityPlayerContact } from "@/lib/data/services/player-contact";
import { formatPhoneDisplay, whatsappUrl } from "@/lib/data/services/player-contact-format";

type Translate = (key: string, values?: Record<string, string>) => string;
export type ContactViewer = "guest" | "self" | "player";

const PhoneIcon = () => (
  <svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z" />
  </svg>
);
const ChatIcon = () => (
  <svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 11.5a8.4 8.4 0 0 1-12.4 7.4L3 20.5l1.7-5.3A8.5 8.5 0 1 1 21 11.5z" />
  </svg>
);

/** Contact section for a Player profile. `contact` is what the database returned for this viewer; null means unavailable. */
export function PlayerContact({ locale, username, viewer, contact, t }: {
  locale: AppLocale; username: string; viewer: ContactViewer; contact: CommunityPlayerContact | null; t: Translate;
}) {
  const link = whatsappUrl(contact?.whatsapp);
  return (
    <section aria-labelledby="player-contact-heading" className="rounded-2xl border border-border-subtle bg-bg-surface p-6 sm:p-8" data-testid="player-contact">
      <h2 id="player-contact-heading" className="text-h2">{t("contact.heading")}</h2>
      {viewer === "guest" ? (
        <p className="mt-3 text-sm text-text-secondary">
          {t("contact.login_required")}{" "}
          <Link href={`/${locale}/login?next=${encodeURIComponent(`/players/${username}`)}`} className="font-semibold text-brand-primary hover:underline">{t("contact.login")}</Link>
        </p>
      ) : viewer === "self" ? (
        <p className="mt-3 text-sm">
          <Link href={`/${locale}/dashboard/profile`} className="font-semibold text-brand-primary hover:underline">{t("contact.manage")}</Link>
        </p>
      ) : contact === null ? (
        <p role="status" className="mt-3 text-sm text-text-secondary">{t("contact.unavailable")}</p>
      ) : (
        <dl className="mt-4 grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl bg-bg-canvas p-4">
            <dt className="flex items-center gap-2 text-sm text-text-secondary"><PhoneIcon />{t("contact.number")}</dt>
            <dd className="mt-2 text-lg font-semibold tabular-nums" data-testid="contact-number">
              {contact.shared && contact.phone ? <span dir="ltr">{formatPhoneDisplay(contact.phone)}</span> : <span className="text-base font-normal text-text-secondary">{t("contact.not_shared")}</span>}
            </dd>
          </div>
          <div className="rounded-xl bg-bg-canvas p-4">
            <dt className="flex items-center gap-2 text-sm text-text-secondary"><ChatIcon />{t("contact.whatsapp")}</dt>
            <dd className="mt-2">
              {link ? (
                <a href={link} target="_blank" rel="noopener noreferrer" data-testid="whatsapp-button"
                  className="inline-flex min-h-11 items-center gap-2 rounded-full border-2 border-[#72E6C2] bg-[#123D38] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#194C45] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#72E6C2] focus-visible:ring-offset-2">
                  <ChatIcon />{t("contact.whatsapp_cta")}
                </a>
              ) : (
                <span className="text-base text-text-secondary" data-testid="whatsapp-unavailable">{t("contact.whatsapp_unavailable")}</span>
              )}
            </dd>
          </div>
        </dl>
      )}
    </section>
  );
}
