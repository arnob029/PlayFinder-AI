"use client";

import * as React from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";

import type { AppLocale } from "@/lib/i18n/config";
import type { BookingMode } from "@/lib/data/contracts";
import { formatBdtFromPaisa, formatDateTime } from "@/lib/i18n/formatters";
import { useMockAuth } from "@/lib/auth/MockAuthContext";
import { usePlatformStore } from "@/lib/data/PlatformStoreContext";
import { BANGLADESH_DIVISIONS } from "@/lib/data/bangladesh-locations";
import { DashboardLayout } from "@/components/navigation/DashboardLayout";
import { StatusBadge } from "@/components/ui/StatusBadge";
import {
  ImageUploadField,
  type MockSelectedImage,
} from "@/components/ui/ImageUploadField";

import { AccountBookingList } from "./AccountBookingList";
import { PersonalAccountSettings } from "./PersonalAccountSettings";
import type { AccountBooking } from "@/lib/data/services/account-bookings";

export function OwnerDashboardContent({ publishedSlots, accountBookings }: {
  publishedSlots?: React.ReactNode;
  accountBookings?: AccountBooking[] | null;
} = {}) {
  const locale = useLocale() as AppLocale;
  const isBangla = locale === "bn";
  const t = useTranslations("owner");
  const tCommon = useTranslations("common");
  const { session } = useMockAuth();
  const store = usePlatformStore();

  const ownerFacilities = React.useMemo(
    () =>
      store.facilities.filter(
        (f) => f.ownerId === (session.userId ?? "mock-user-owner-1"),
      ),
    [store.facilities, session.userId],
  );

  const [activeFacilityId, setActiveFacilityId] = React.useState(
    ownerFacilities[0]?.facilityId ?? "mock-fac-1",
  );
  const activeFacility =
    ownerFacilities.find((f) => f.facilityId === activeFacilityId) ??
    ownerFacilities[0];

  const [blockDate, setBlockDate] = React.useState("2026-12-15");
  const [facilityImages, setFacilityImages] = React.useState<
    MockSelectedImage[]
  >([]);

  // Register new facility form
  const [newName, setNewName] = React.useState("");
  const [newDivision, setNewDivision] = React.useState("Dhaka");
  const [newDistrict, setNewDistrict] = React.useState("Dhaka");
  const [newArea, setNewArea] = React.useState("");
  const [newAddress, setNewAddress] = React.useState("");
  const [newGroundType, setNewGroundType] = React.useState<
    "indoor_turf" | "outdoor_turf"
  >("outdoor_turf");
  const [newBookingMode, setNewBookingMode] =
    React.useState<BookingMode>("request");
  const [newPrice, setNewPrice] = React.useState(1500);
  const [newDesc, setNewDesc] = React.useState("");

  // Promotion form
  const [promoTitle, setPromoTitle] = React.useState("");
  const [promoDesc, setPromoDesc] = React.useState("");
  const [promoEnds, setPromoEnds] = React.useState("2026-12-31");

  // Settings state (reset overrides when active facility changes)
  const [bookingModeOverride, setBookingModeOverride] =
    React.useState<BookingMode | null>(null);
  const [cancelPolicyOverride, setCancelPolicyOverride] =
    React.useState<string | null>(null);
  const bookingModeEdit =
    bookingModeOverride ?? activeFacility?.bookingMode ?? "request";
  const cancelPolicyEdit =
    cancelPolicyOverride ?? activeFacility?.cancellationPolicySummary ?? "";
  const [settingsSaved, setSettingsSaved] = React.useState(false);

  if (!session.isAuthenticated || session.role !== "owner") {
    return (
      <main className="mx-auto max-w-3xl px-4 py-12">
        <div className="rounded-md border border-border-subtle bg-bg-surface p-6">
          <h1 className="text-h2 text-text-primary">{t("title")}</h1>
          <p className="mt-2 text-sm text-text-secondary">
            {t("auth_required")}
          </p>
          <Link
            href={`/${locale}/login?next=/owner/dashboard`}
            className="mt-4 inline-flex min-h-[44px] items-center rounded-sm bg-brand-primary px-5 text-sm font-semibold text-white no-underline"
          >
            {tCommon("nav.login")}
          </Link>
        </div>
      </main>
    );
  }

  const facilityBookings = activeFacility
    ? store.bookings.filter((b) => b.facilityId === activeFacility.facilityId)
    : [];
  const facilityPromos = activeFacility
    ? store.promotions.filter((p) => p.facilityId === activeFacility.facilityId)
    : [];
  const slotsForDate = activeFacility
    ? store.getSlotsForFacilityDate(activeFacility.slug, blockDate, 60)
    : [];

  const confirmedRevenue = facilityBookings
    .filter((b) => b.status === "Confirmed" || b.status === "Completed")
    .reduce((sum, b) => sum + b.bookedPrice, 0);

  function handleRegisterFacility(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!newName.trim() || !newArea.trim()) return;
    const created = store.createFacility({
      name: newName.trim(),
      division: newDivision,
      district: newDistrict,
      area: newArea.trim(),
      displayAddress: newAddress.trim() || `${newArea.trim()}, ${newDistrict}`,
      sports: ["football", "cricket"],
      groundType: newGroundType,
      bookingMode: newBookingMode,
      pricePer60MinBdt: Number(newPrice) || 1500,
      description: newDesc.trim() || "Owner-submitted facility listing.",
    });
    setActiveFacilityId(created.facilityId);
    setNewName("");
    setNewArea("");
    setNewAddress("");
    setNewDesc("");
  }

  function handleCreatePromo(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!activeFacility || !promoTitle.trim()) return;
    store.createPromotion({
      facilityId: activeFacility.facilityId,
      title: promoTitle.trim(),
      description: promoDesc.trim(),
      endsAt: `${promoEnds}T23:59:59.000Z`,
      promoType: "offer",
    });
    setPromoTitle("");
    setPromoDesc("");
  }

  return (
    <DashboardLayout>
      <div className="space-y-8">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-h1 text-text-primary">{t("title")}</h1>
            {activeFacility && (
              <p className="mt-1 text-sm text-text-secondary">
                {activeFacility.name} · {activeFacility.location.area},{" "}
                {activeFacility.location.district}
              </p>
            )}
          </div>

          {ownerFacilities.length > 0 && (
            <select
              aria-label={t("sidebar.facility_switcher")}
              value={activeFacility?.facilityId ?? ""}
              onChange={(e) => {
                setActiveFacilityId(e.target.value);
                setBookingModeOverride(null);
                setCancelPolicyOverride(null);
                setSettingsSaved(false);
              }}
              className="min-h-[42px] rounded-sm border border-border-strong bg-bg-surface px-3 text-sm font-medium"
            >
              {ownerFacilities.map((f) => (
                <option key={f.facilityId} value={f.facilityId}>
                  {f.name} ({f.verificationStatus})
                </option>
              ))}
            </select>
          )}
        </header>

        {/* KPIs */}
        <section className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-md border border-border-subtle bg-bg-surface p-4">
            <p className="text-xs text-text-secondary">{t("sidebar.bookings")}</p>
            <p className="mt-1 text-2xl font-bold text-brand-primary tabular-nums">
              {facilityBookings.length}
            </p>
          </div>
          <div className="rounded-md border border-border-subtle bg-bg-surface p-4">
            <p className="text-xs text-text-secondary">{t("sidebar.promotions")}</p>
            <p className="mt-1 text-2xl font-bold text-brand-primary tabular-nums">
              {facilityPromos.length}
            </p>
          </div>
          <div className="rounded-md border border-border-subtle bg-bg-surface p-4">
            <p className="text-xs text-text-secondary">{t("sidebar.analytics")}</p>
            <p className="mt-1 text-2xl font-bold text-brand-primary tabular-nums">
              {formatBdtFromPaisa(confirmedRevenue, locale)}
            </p>
          </div>
        </section>

        {/* Booking Requests & Approvals */}
        {publishedSlots}
        <section id="bookings" className="rounded-md border border-border-subtle bg-bg-surface p-5 sm:p-6">
          <h2 className="text-h2 text-text-primary">{t("sections.bookings")}</h2>
          {accountBookings !== undefined ? <AccountBookingList rows={accountBookings} role="owner" /> : facilityBookings.length === 0 ? (
            <p className="mt-3 text-sm text-text-secondary">
              {tCommon("empty_generic")}
            </p>
          ) : (
            <div className="mt-4 divide-y divide-border-subtle">
              {facilityBookings.map((bk) => (
                <div
                  key={bk.bookingId}
                  className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
                >
                  <div>
                    <p className="font-semibold text-text-primary">
                      {bk.playerDisplayName}
                    </p>
                    <p className="text-xs text-text-secondary">
                      {formatDateTime(bk.startsAt, locale)} ·{" "}
                      {formatBdtFromPaisa(bk.bookedPrice, locale)}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge
                      tone={
                        bk.status === "Confirmed"
                          ? "success"
                          : bk.status === "Pending"
                            ? "warning"
                            : "error"
                      }
                    >
                      {bk.status}
                    </StatusBadge>
                    {bk.status === "Pending" && (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            store.ownerRespondBooking(bk.bookingId, "Confirmed")
                          }
                          className="rounded-sm bg-brand-primary px-3 py-1.5 text-xs font-semibold text-white"
                        >
                          {t("actions.approve")}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            store.ownerRespondBooking(bk.bookingId, "Rejected")
                          }
                          className="rounded-sm border border-border-strong px-3 py-1.5 text-xs font-medium text-status-error-text"
                        >
                          {t("actions.reject")}
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Slot Availability & Blocking */}
        {activeFacility && (
          <section id="availability" className="rounded-md border border-border-subtle bg-bg-surface p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-h2 text-text-primary">
                {t("sections.availability")}
              </h2>
              <input
                type="date"
                aria-label="Date"
                value={blockDate}
                onChange={(e) => setBlockDate(e.target.value)}
                className="min-h-[40px] rounded-sm border border-border-strong px-3 text-sm"
              />
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              {slotsForDate.map((slot) => (
                <div
                  key={slot.slotId}
                  className="flex items-center justify-between rounded-sm border border-border-subtle bg-bg-canvas p-3 text-xs"
                >
                  <div>
                    <p className="font-semibold tabular-nums">
                      {slot.startTime} – {slot.endTime}
                    </p>
                    <p className="text-text-secondary">{slot.status}</p>
                  </div>
                  {slot.status !== "booked" && (
                    <button
                      type="button"
                      onClick={() =>
                        store.toggleBlockSlot(
                          activeFacility.facilityId,
                          blockDate,
                          slot.startTime,
                          slot.endTime,
                        )
                      }
                      className="rounded-sm border border-brand-primary px-2.5 py-1 font-semibold text-brand-primary"
                    >
                      {t("actions.block_slot")}
                    </button>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Facility Management & Images */}
        <section className="rounded-md border border-border-subtle bg-bg-surface p-5 sm:p-6">
          <h2 className="text-h2 text-text-primary">
            {t("sections.manage_facility")}
          </h2>

          <div className="mt-4">
            <ImageUploadField
              label={t("sections.manage_facility")}
              selectLabel="Select Facility Images (Preview)"
              removeLabel="Remove image"
              images={facilityImages}
              onChange={setFacilityImages}
            />
          </div>

          <form onSubmit={handleRegisterFacility} className="mt-6 space-y-4 border-t border-border-subtle pt-5">
            <h3 className="text-h3 text-text-primary">
              {t("actions.add_facility")}
            </h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                type="text"
                required
                placeholder="Facility Name"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                className="min-h-[42px] rounded-sm border border-border-strong px-3 text-sm"
              />
              <select
                value={newGroundType}
                onChange={(e) =>
                  setNewGroundType(
                    e.target.value as "indoor_turf" | "outdoor_turf",
                  )
                }
                className="min-h-[42px] rounded-sm border border-border-strong bg-bg-surface px-3 text-sm"
              >
                <option value="outdoor_turf">{tCommon("ground_type.outdoor_turf")}</option>
                <option value="indoor_turf">{tCommon("ground_type.indoor_turf")}</option>
              </select>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <select
                value={newDivision}
                onChange={(e) => setNewDivision(e.target.value)}
                className="min-h-[42px] rounded-sm border border-border-strong bg-bg-surface px-3 text-sm"
              >
                {BANGLADESH_DIVISIONS.map((d) => (
                  <option key={d.slug} value={d.en}>
                    {isBangla ? d.bn : d.en}
                  </option>
                ))}
              </select>
              <input
                type="text"
                required
                placeholder="District"
                value={newDistrict}
                onChange={(e) => setNewDistrict(e.target.value)}
                className="min-h-[42px] rounded-sm border border-border-strong px-3 text-sm"
              />
              <input
                type="text"
                required
                placeholder="Area"
                value={newArea}
                onChange={(e) => setNewArea(e.target.value)}
                className="min-h-[42px] rounded-sm border border-border-strong px-3 text-sm"
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <input
                type="text"
                placeholder="Business Address"
                value={newAddress}
                onChange={(e) => setNewAddress(e.target.value)}
                className="min-h-[42px] rounded-sm border border-border-strong px-3 text-sm"
              />
              <select
                value={newBookingMode}
                onChange={(e) =>
                  setNewBookingMode(e.target.value as BookingMode)
                }
                className="min-h-[42px] rounded-sm border border-border-strong bg-bg-surface px-3 text-sm"
              >
                <option value="request">Request Booking</option>
                <option value="instant">Instant Booking</option>
              </select>
              <input
                type="number"
                min={100}
                value={newPrice}
                onChange={(e) => setNewPrice(Number(e.target.value))}
                placeholder="BDT / 60 min"
                className="min-h-[42px] rounded-sm border border-border-strong px-3 text-sm"
              />
            </div>
            <textarea
              rows={2}
              placeholder="Description"
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              className="w-full rounded-sm border border-border-strong p-3 text-sm"
            />
            <button
              type="submit"
              className="min-h-[42px] rounded-sm bg-brand-primary px-5 text-sm font-semibold text-white"
            >
              {t("actions.add_facility")}
            </button>
          </form>
        </section>

        {/* Promotions */}
        <section id="promotions" className="rounded-md border border-border-subtle bg-bg-surface p-5 sm:p-6">
          <h2 className="text-h2 text-text-primary">{t("sections.promotions")}</h2>
          <form onSubmit={handleCreatePromo} className="mt-4 grid gap-3 sm:grid-cols-3">
            <input
              type="text"
              required
              placeholder="Promotion title"
              value={promoTitle}
              onChange={(e) => setPromoTitle(e.target.value)}
              className="min-h-[42px] rounded-sm border border-border-strong px-3 text-sm"
            />
            <input
              type="text"
              placeholder="Description"
              value={promoDesc}
              onChange={(e) => setPromoDesc(e.target.value)}
              className="min-h-[42px] rounded-sm border border-border-strong px-3 text-sm"
            />
            <div className="flex gap-2">
              <input
                type="date"
                value={promoEnds}
                onChange={(e) => setPromoEnds(e.target.value)}
                className="min-h-[42px] flex-1 rounded-sm border border-border-strong px-3 text-sm"
              />
              <button
                type="submit"
                className="min-h-[42px] rounded-sm bg-brand-primary px-4 text-xs font-semibold text-white"
              >
                {t("actions.publish_promo")}
              </button>
            </div>
          </form>

          {facilityPromos.length > 0 && (
            <ul className="mt-4 space-y-2">
              {facilityPromos.map((p) => (
                <li
                  key={p.id}
                  className="flex items-center justify-between rounded-sm border border-border-subtle bg-bg-canvas p-3 text-sm"
                >
                  <span>{p.title}</span>
                  <StatusBadge tone={p.status === "Active" ? "success" : "warning"}>
                    {p.status ?? "Active"}
                  </StatusBadge>
                </li>
              ))}
            </ul>
          )}
        </section>

        {!session.isMockSession && <PersonalAccountSettings name={session.displayName ?? ""} />}
        {/* Settings */}
        {activeFacility && (
          <section id="settings" className="rounded-md border border-border-subtle bg-bg-surface p-5 sm:p-6">
            <h2 className="text-h2 text-text-primary">{t("sections.settings")}</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <select
                aria-label="Booking mode"
                value={bookingModeEdit}
                onChange={(e) =>
                  setBookingModeOverride(e.target.value as BookingMode)
                }
                className="min-h-[42px] rounded-sm border border-border-strong bg-bg-surface px-3 text-sm"
              >
                <option value="request">Request Booking</option>
                <option value="instant">Instant Booking</option>
              </select>
              <input
                type="text"
                aria-label="Cancellation policy"
                value={cancelPolicyEdit}
                onChange={(e) => setCancelPolicyOverride(e.target.value)}
                placeholder="Cancellation policy summary"
                className="min-h-[42px] rounded-sm border border-border-strong px-3 text-sm"
              />
            </div>
            <button
              type="button"
              onClick={() => {
                store.updateFacilityConfig(activeFacility.facilityId, {
                  bookingMode: bookingModeEdit,
                  cancellationPolicySummary: cancelPolicyEdit,
                });
                setSettingsSaved(true);
              }}
              className="mt-4 min-h-[42px] rounded-sm bg-brand-primary px-5 text-sm font-semibold text-white"
            >
              {t("actions.save_settings")}
            </button>
            {settingsSaved && (
              <p role="status" className="mt-2 text-xs text-status-success-text">
                ✓ {t("actions.save_settings")}
              </p>
            )}
          </section>
        )}
      </div>
    </DashboardLayout>
  );
}
