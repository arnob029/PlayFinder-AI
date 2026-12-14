import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { DashboardLayout } from "@/components/navigation/DashboardLayout";
import type { AccountBooking } from "@/lib/data/services/account-bookings";
import { AccountBookingList } from "./AccountBookingList";

const dashboards = {
  player: { namespace: "dashboard", path: "/dashboard", title: "title" },
  owner: { namespace: "owner", path: "/owner/dashboard", title: "title" },
  super_admin: { namespace: "admin", path: "/admin/dashboard", title: "title_super_admin" },
} as const;

export async function ConnectedDashboard({ locale, role, bookings, accessIssue, children }: {
  locale: string;
  role: keyof typeof dashboards;
  bookings?: AccountBooking[] | null;
  accessIssue?: "denied" | "unavailable";
  children?: React.ReactNode;
}) {
  const { namespace, path, title } = dashboards[role];
  const t = await getTranslations({ locale, namespace });
  if (bookings === undefined) {
    const common = await getTranslations({ locale, namespace: "common" });
    const errors = await getTranslations({ locale, namespace: "auth.errors" });
    return (
      <main className="mx-auto max-w-3xl px-4 py-12">
        <h1 className="text-h2 text-text-primary">{t(title)}</h1>
        <p role="status" className="mt-2 text-sm text-text-secondary">
          {accessIssue ? errors(accessIssue) : t("auth_required")}
        </p>
        <Link href={`/${locale}/login?next=${path}`} className="mt-4 inline-flex min-h-[44px] items-center rounded-sm bg-brand-primary px-5 text-sm font-semibold text-white">
          {common("nav.login")}
        </Link>
      </main>
    );
  }
  return (
    <DashboardLayout connected>
      <div className="space-y-8">
        <h1 className="text-h1 text-text-primary">{t(title)}</h1>
        <section id="bookings" className="rounded-md border border-border-subtle bg-bg-surface p-5 sm:p-6">
          <h2 className="text-h2 text-text-primary">{t("sections.bookings")}</h2>
          <AccountBookingList rows={bookings} role={role} />
        </section>
        {children}
      </div>
    </DashboardLayout>
  );
}
