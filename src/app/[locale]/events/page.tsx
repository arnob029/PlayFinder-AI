import Link from "next/link";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { EnrollmentForm } from "@/components/events/EnrollmentForm";
import { getAccountSession } from "@/lib/auth/account-session";
import { formatDateTime } from "@/lib/i18n/formatters";
import { routing } from "@/lib/i18n/routing";
import { createSupabaseServerClient } from "@/lib/supabase/server";

interface PublicEvent {
  id: string;
  title: string;
  description: string;
  facility_name: string;
  facility_slug: string;
  starts_at: string;
  ends_at: string;
  seats_remaining: number;
  enrolled: boolean;
  sponsored: boolean;
}

export default async function EventsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const [t, client, session] = await Promise.all([
    getTranslations("matches.events"), createSupabaseServerClient(), getAccountSession(),
  ]);
  const result = await client?.rpc("list_community_events").overrideTypes<PublicEvent[], { merge: false }>();
  const events = result && !result.error && Array.isArray(result.data) ? result.data : null;
  return (
    <main className="mx-auto max-w-5xl space-y-4 px-4 py-8">
      <h1 className="text-h1">{t("heading")}</h1>
      {!events ? <p role="alert">{t("unavailable")}</p> : events.length === 0 ? <p>{t("empty")}</p> : (
        <ul className="grid gap-4 md:grid-cols-2">
          {events.map((event) => (
            <li key={event.id} className="space-y-3 break-words rounded-md border border-border-subtle bg-bg-surface p-5">
              <h2 className="text-h2">{event.title}</h2>
              {event.sponsored && <p className="text-sm">{t("sponsored")}</p>}
              <p className="whitespace-pre-wrap">{event.description}</p>
              <Link href={`/${locale}/facilities/${encodeURIComponent(event.facility_slug)}`} className="text-brand-primary hover:underline">
                {event.facility_name}
              </Link>
              <p><time dateTime={event.starts_at}>{formatDateTime(event.starts_at, locale)}</time> – <time dateTime={event.ends_at}>{formatDateTime(event.ends_at, locale)}</time></p>
              <p>{t("remaining", { count: event.seats_remaining })}</p>
              {session.role === "player" && session.isAuthenticated && !session.isMockSession &&
                (event.enrolled || event.seats_remaining > 0) &&
                <EnrollmentForm key={`${event.id}:${event.enrolled}`} id={event.id} locale={locale} enrolled={event.enrolled} />}
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
