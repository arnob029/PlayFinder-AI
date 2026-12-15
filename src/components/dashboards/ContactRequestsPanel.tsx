import { useTranslations } from "next-intl";
import { formatDateTime } from "@/lib/i18n/formatters";
import type { AppLocale } from "@/lib/i18n/config";
import type { ContactInquiry } from "@/lib/data/services/mock-contact-inquiries";
import { ManagementActionForm } from "./ManagementActionForm";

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
            {request.subject && <h3 className="mt-2 font-semibold">{request.subject}</h3>}
            <p className="break-all text-sm text-text-secondary">{request.sender_email}</p>
            {request.sender_phone && <a className="inline-flex min-h-11 items-center text-sm text-brand-primary" href={`tel:${request.sender_phone.replace(/[^+\d]/g,"")}`}>{request.sender_phone}</a>}
            <p className="whitespace-pre-wrap break-words py-2 text-sm">{request.message}</p>
            <time dateTime={request.created_at} className="text-xs text-text-secondary">
              {formatDateTime(request.created_at, locale)}
            </time>
            {!fixture && request.status && <ManagementActionForm id={request.id} kind="contact" state={request.status}/>}
          </li>
        ))}
      </ul>
    </section>
  );
}
