"use client";

import * as React from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";

import type { AppLocale } from "@/lib/i18n/config";
import { formatDateTime } from "@/lib/i18n/formatters";
import { useMockAuth } from "@/lib/auth/MockAuthContext";
import { usePlatformStore } from "@/lib/data/PlatformStoreContext";
import { DashboardLayout } from "@/components/navigation/DashboardLayout";
import { ContactRequestsPanel } from "./ContactRequestsPanel";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { AccountBookingList } from "./AccountBookingList";
import type { AccountBooking } from "@/lib/data/services/account-bookings";
import {
  type ContactInquiry,
  getEmptyMockContactInquiries,
  getMockContactInquiries,
  subscribeToMockContactInquiries,
} from "@/lib/data/services/mock-contact-inquiries";

export function AdminDashboardContent({ contactRequests, accountBookings }: {
  contactRequests?: ContactInquiry[] | null;
  accountBookings?: AccountBooking[] | null;
} = {}) {
  const locale = useLocale() as AppLocale;
  const t = useTranslations("admin");
  const tCommon = useTranslations("common");
  const mockInquiries = React.useSyncExternalStore(
    subscribeToMockContactInquiries, getMockContactInquiries, getEmptyMockContactInquiries,
  );
  const inquiries = contactRequests === undefined ? mockInquiries : contactRequests;
  const { session } = useMockAuth();
  const store = usePlatformStore();

  const isSuperAdmin = session.role === "super_admin";

  if (!session.isAuthenticated || !isSuperAdmin) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-12">
        <div className="rounded-md border border-border-subtle bg-bg-surface p-6">
          <h1 className="text-h2 text-text-primary">
            {t("title_super_admin")}
          </h1>
          <p className="mt-2 text-sm text-text-secondary">
            {t("auth_required")}
          </p>
          <Link
            href={`/${locale}/login?next=/admin/dashboard`}
            className="mt-4 inline-flex min-h-[44px] items-center rounded-sm bg-brand-primary px-5 text-sm font-semibold text-white no-underline"
          >
            {tCommon("nav.login")}
          </Link>
        </div>
      </main>
    );
  }

  const pendingFacilities = store.facilities.filter(
    (f) => f.verificationStatus === "pending_verification",
  );

  return (
    <DashboardLayout>
      <div className="space-y-8">
        <header>
          <h1 className="text-h1 text-text-primary">
            {t("title_super_admin")}
          </h1>
        </header>

        {/* Facility Verification Queue */}
        <section id="facilities" className="rounded-md border border-border-subtle bg-bg-surface p-5 sm:p-6">
          <h2 className="text-h2 text-text-primary">
            {t("sections.verification")}
          </h2>
          {pendingFacilities.length === 0 ? (
            <p className="mt-3 text-sm text-text-secondary">
              {tCommon("empty_generic")}
            </p>
          ) : (
            <div className="mt-4 divide-y divide-border-subtle">
              {pendingFacilities.map((f) => (
                <div
                  key={f.facilityId}
                  className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
                >
                  <div>
                    <p className="font-semibold text-text-primary">{f.name}</p>
                    <p className="text-xs text-text-secondary">
                      {f.location.area}, {f.location.district}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        store.adminVerifyFacility(f.facilityId, "active")
                      }
                      className="rounded-sm bg-brand-primary px-3 py-1.5 text-xs font-semibold text-white"
                    >
                      {t("actions.approve_facility")}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        store.adminVerifyFacility(f.facilityId, "suspended")
                      }
                      className="rounded-sm border border-border-strong px-3 py-1.5 text-xs font-medium text-status-error-text"
                    >
                      {t("actions.suspend_facility")}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Misconduct Reports & Moderation */}
        <section id="reports" className="rounded-md border border-border-subtle bg-bg-surface p-5 sm:p-6">
          <h2 className="text-h2 text-text-primary">{t("sections.reports")}</h2>
          <div className="mt-4 divide-y divide-border-subtle">
            {store.misconductReports.map((rep) => (
              <div
                key={rep.reportId}
                className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
              >
                <div>
                  <p className="font-semibold text-text-primary">
                    @{rep.reportedUsername} ({rep.reportType})
                  </p>
                  <p className="text-xs text-text-secondary">
                    Reported by @{rep.reporterUsername} ·{" "}
                    {formatDateTime(rep.createdAt, locale)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge
                    tone={
                      rep.status === "Resolved"
                        ? "success"
                        : rep.status === "Dismissed"
                          ? "unavailable"
                          : "warning"
                    }
                  >
                    {rep.status}
                  </StatusBadge>
                  {(rep.status === "Submitted" ||
                    rep.status === "Under Review" ||
                    rep.status === "Appealed") && (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          store.adminResolveReport(rep.reportId, "Resolved")
                        }
                        className="rounded-sm bg-brand-primary px-3 py-1.5 text-xs font-semibold text-white"
                      >
                        {t("actions.resolve_report")}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          store.adminResolveReport(rep.reportId, "Dismissed")
                        }
                        className="rounded-sm border border-border-strong px-3 py-1.5 text-xs font-medium"
                      >
                        {t("actions.dismiss_report")}
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Super Admin Only Sections */}
        {isSuperAdmin && (
          <>
            <section id="users" className="rounded-md border border-border-subtle bg-bg-surface p-5 sm:p-6">
              <h2 className="text-h2 text-text-primary">{t("sections.users")}</h2>
              <div className="mt-4 divide-y divide-border-subtle">
                {store.adminUsers.map((u) => (
                  <div
                    key={u.userId}
                    className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
                  >
                    <div>
                      <p className="font-semibold">
                        {u.displayName} (@{u.username})
                      </p>
                      <p className="text-xs text-text-secondary">
                        {u.role} · {u.district}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge
                        tone={u.status === "active" ? "success" : "error"}
                      >
                        {u.status}
                      </StatusBadge>
                      {u.status === "active" ? (
                        <button
                          type="button"
                          onClick={() =>
                            store.adminUpdateUserStatus(u.userId, "suspended")
                          }
                          className="rounded-sm border border-border-strong px-3 py-1 text-xs font-medium text-status-error-text"
                        >
                          {t("actions.suspend_user")}
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            store.adminUpdateUserStatus(u.userId, "active")
                          }
                          className="rounded-sm bg-brand-primary px-3 py-1 text-xs font-semibold text-white"
                        >
                          {t("actions.activate_user")}
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <section className="rounded-md border border-border-subtle bg-bg-surface p-5 sm:p-6">
              <h2 className="text-h2 text-text-primary">
                {t("sections.promotions")}
              </h2>
              <div className="mt-4 divide-y divide-border-subtle">
                {store.promotions.map((p) => (
                  <div
                    key={p.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
                  >
                    <div>
                      <p className="font-semibold">{p.title}</p>
                      <p className="text-xs text-text-secondary">
                        {p.facilityName}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge
                        tone={p.status === "Active" ? "success" : "warning"}
                      >
                        {p.status ?? "Active"}
                      </StatusBadge>
                      {p.status !== "Active" && (
                        <button
                          type="button"
                          onClick={() =>
                            store.adminApprovePromotion(p.id, "Active")
                          }
                          className="rounded-sm bg-brand-primary px-3 py-1 text-xs font-semibold text-white"
                        >
                          {t("actions.approve_promo")}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          store.adminApprovePromotion(p.id, "Removed")
                        }
                        className="rounded-sm border border-border-strong px-3 py-1 text-xs text-status-error-text"
                      >
                        {t("actions.remove_promo")}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <section id="analytics" className="rounded-md border border-border-subtle bg-bg-surface p-5 sm:p-6">
              <h2 className="text-h2 text-text-primary">
                {t("sections.analytics")}
              </h2>
              <div className="mt-4 grid gap-4 sm:grid-cols-4">
                <div className="rounded-sm bg-bg-canvas p-4">
                  <p className="text-xs text-text-secondary">Facilities</p>
                  <p className="mt-1 text-2xl font-bold text-brand-primary tabular-nums">
                    {store.facilities.length}
                  </p>
                </div>
                <div className="rounded-sm bg-bg-canvas p-4">
                  <p className="text-xs text-text-secondary">Bookings</p>
                  <p className="mt-1 text-2xl font-bold text-brand-primary tabular-nums">
                    {store.bookings.length}
                  </p>
                </div>
                <div className="rounded-sm bg-bg-canvas p-4">
                  <p className="text-xs text-text-secondary">Matches</p>
                  <p className="mt-1 text-2xl font-bold text-brand-primary tabular-nums">
                    {store.matches.length}
                  </p>
                </div>
                <div className="rounded-sm bg-bg-canvas p-4">
                  <p className="text-xs text-text-secondary">Audit Events</p>
                  <p className="mt-1 text-2xl font-bold text-brand-primary tabular-nums">
                    {store.auditLogs.length}
                  </p>
                </div>
              </div>
            </section>
          </>
        )}

        {accountBookings !== undefined && (
          <section id="bookings" className="rounded-md border border-border-subtle bg-bg-surface p-5 sm:p-6">
            <h2 className="text-h2 text-text-primary">{t("sections.bookings")}</h2>
            <AccountBookingList rows={accountBookings} role="super_admin" />
          </section>
        )}
        <ContactRequestsPanel inquiries={inquiries} locale={locale} fixture={contactRequests === undefined} />

        {/* Immutable Audit Log */}
        <section id="moderation-log" className="rounded-md border border-border-subtle bg-bg-surface p-5 sm:p-6">
          <h2 className="text-h2 text-text-primary">{t("sections.audit_log")}</h2>
          <div className="mt-4 divide-y divide-border-subtle">
            {store.auditLogs.map((log) => (
              <div
                key={log.logId}
                className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs"
              >
                <span>
                  <strong className="text-text-primary">{log.action}</strong> on{" "}
                  {log.targetEntityType} ({log.targetEntityId}) by{" "}
                  <span className="font-medium">{log.actor}</span>
                </span>
                <span className="text-text-secondary">
                  {formatDateTime(log.timestamp, locale)}
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </DashboardLayout>
  );
}
