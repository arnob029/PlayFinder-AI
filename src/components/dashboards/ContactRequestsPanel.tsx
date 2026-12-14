import { useTranslations } from "next-intl";
import { formatDateTime } from "@/lib/i18n/formatters";
import type { AppLocale } from "@/lib/i18n/config";
import type { ContactInquiry } from "@/lib/data/services/mock-contact-inquiries";

export function ContactRequestsPanel({ inquiries, locale, fixture }: {
  inquiries: ContactInquiry[] | null;
  locale: AppLocale;
  fixture?: boolean;
}) {
  const t = useTranslations("admin");
  return (
    <section id="contact-requests" className="rounded-md border border-border-subtle bg-bg-surface p-5 sm:p-6">
      <h2 className="text-h2 text-text-primary">{t("sections.contact_requests")}</h2>
      {fixture && <p className="text-sm text-text-secondary">{t("contact_mock_notice")}</p>}
      {inquiries === null && <p role="status">{t("contact_unavailable")}</p>}
      {inquiries?.length === 0 && <p>{t("contact_empty")}</p>}
      <ul className="mt-3 divide-y divide-border-subtle">
        {inquiries?.map((request) => (
          <li key={request.id} className="py-3">
            <p className="font-semibold">{request.sender_name}</p>
            <p className="break-all text-sm text-text-secondary">{request.sender_email}</p>
            <p className="whitespace-pre-wrap break-words py-2 text-sm">{request.message}</p>
            <time dateTime={request.created_at} className="text-xs text-text-secondary">
              {formatDateTime(request.created_at, locale)}
            </time>
          </li>
        ))}
      </ul>
    </section>
  );
}
