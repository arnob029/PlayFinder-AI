"use client";

import * as React from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";

import type { BookingRecord, BookingSlot, FacilityDetailData } from "@/lib/data/contracts";
import { listPublishedSlots } from "@/lib/data/services/booking-actions";
import { startBookingCheckout } from "@/lib/payments/actions";
import { CheckoutPanel } from "@/components/payments/CheckoutPanel";
import type { PaymentOptions } from "@/lib/payments/types";
import type { AppLocale } from "@/lib/i18n/config";
import { formatBdtFromPaisa, formatDate } from "@/lib/i18n/formatters";
import { useMockAuth } from "@/lib/auth/MockAuthContext";
import { useOptionalPlatformStore } from "@/lib/data/PlatformStoreContext";
import { Breadcrumbs } from "@/components/navigation/Breadcrumbs";
import { BookingSlotChip } from "@/components/ui/BookingSlotChip";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { FacilityMap } from "@/components/map/FacilityMap";
import { isValidCoordinates } from "@/components/map/types";
import { facilityLocationHref } from "@/lib/data/facility-location";
import { SiteImage, IllustrativeBadge } from "@/components/ui/SiteImage";
import { GENERIC_FACILITY_GALLERY, pickGeneric } from "@/lib/assets/site-images";

interface FacilityDetailsPageContentProps {
  facility: FacilityDetailData;
  useFixtureStore?: boolean;
  /** Server-decided payment providers for connected mode; carries no credentials. */
  paymentOptions?: PaymentOptions;
}

const PRESET_DURATIONS = [30, 60, 90] as const;

export function FacilityDetailsPageContent({
  facility: propFacility,
  useFixtureStore = true,
  paymentOptions = { providers: ["demo_simulated"], defaultProvider: "demo_simulated" },
}: FacilityDetailsPageContentProps) {
  const locale = useLocale() as AppLocale;
  const t = useTranslations("facility");
  const tCommon = useTranslations("common");
  const tPlayers = useTranslations("players");
  const tPay = useTranslations("payments");
  const tDiscover = useTranslations("discover");

  const { session } = useMockAuth();
  const fixtureStore = useOptionalPlatformStore();
  const store = useFixtureStore ? fixtureStore : null;

  const facility =
    store?.facilities.find((f) => f.slug === propFacility.slug) ?? propFacility;
  const locationUrl = facilityLocationHref({name:facility.name,displayAddress:facility.location.displayAddress,area:facility.location.area,district:facility.location.district,verifiedCoordinates:isValidCoordinates(facility.location)?{lat:facility.location.lat,lng:facility.location.lng}:undefined});

  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Dhaka" });
  const [selectedDate, setSelectedDate] = React.useState(useFixtureStore ? "2026-12-15" : today);
  const [durationMode, setDurationMode] = React.useState<"30" | "60" | "90" | "custom">("60");
  const [customMinutes, setCustomMinutes] = React.useState(120);
  const [selectedSlotId, setSelectedSlotId] = React.useState<string | null>(null);
  const [bookingNotes, setBookingNotes] = React.useState("");
  const [slotResult, setSlotResult] = React.useState<{ query: string; slots: BookingSlot[] | null }>();
  const [bookingFailed, setBookingFailed] = React.useState(false);
  const [slotRefresh, setSlotRefresh] = React.useState(0);
  const [panelFlash, setPanelFlash] = React.useState(false);
  React.useEffect(() => {
    if (!panelFlash) return;
    const timer = window.setTimeout(() => setPanelFlash(false), 1800);
    return () => window.clearTimeout(timer);
  }, [panelFlash]);
  // The booking panel can already be partly in view, so scrolling alone may show nothing: also move focus into it and highlight it.
  function goToBooking(event: React.MouseEvent<HTMLAnchorElement>) {
    const panel = document.getElementById("booking-panel");
    if (!panel) return;
    event.preventDefault();
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    panel.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
    (document.getElementById("booking-date") ?? panel).focus({ preventScroll: true });
    setPanelFlash(true);
  }
  const [lastCreatedBooking, setLastCreatedBooking] =
    React.useState<Pick<BookingRecord, "bookingId" | "status"> | null>(null);

  const activeDuration =
    durationMode === "custom"
      ? Math.max(15, Math.min(240, Number(customMinutes) || 60))
      : Number(durationMode);

  const isBookable =
    facility.verificationStatus === "active" &&
    facility.verifiedType !== "public_playground";
  const slotQuery = `${facility.facilityId}/${selectedDate}/${activeDuration}/${slotRefresh}`;
  const currentSlots = slotResult?.query === slotQuery ? slotResult.slots : undefined;

  React.useEffect(() => {
    if (useFixtureStore || !isBookable || !selectedDate) return;
    let stopped = false;
    void listPublishedSlots(facility.facilityId, selectedDate, activeDuration)
      .then((result) => {
        if (!stopped) setSlotResult({ query: slotQuery, slots: result });
      })
      .catch(() => {
        if (!stopped) setSlotResult({ query: slotQuery, slots: null });
      });
    return () => { stopped = true; };
  }, [useFixtureStore, isBookable, facility.facilityId, selectedDate, activeDuration, slotQuery]);

  const slots = React.useMemo(() => {
    if (!useFixtureStore) return (currentSlots ?? []).filter((slot) =>
      slot.date === selectedDate && slot.durationMin === activeDuration);
    if (!store) return [];
    return store.getSlotsForFacilityDate(
      facility.slug,
      selectedDate,
      activeDuration,
    );
  }, [useFixtureStore, currentSlots, store, facility.slug, selectedDate, activeDuration]);

  const selectedSlot = slots.find((s) => s.slotId === selectedSlotId) ?? null;
  const isFavourite = store
    ? store.favouriteFacilityIds.includes(facility.facilityId)
    : false;

  const facilityBookingsForUser = React.useMemo(() => {
    if (!store || !session.isAuthenticated) return [];
    return store.bookings.filter(
      (b) =>
        b.facilityId === facility.facilityId &&
        b.playerUserId === session.userId,
    );
  }, [store, session.isAuthenticated, session.userId, facility.facilityId]);

  async function handleConfirmBooking(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedSlot || selectedSlot.status !== "available" || session.role !== "player") return;
    setBookingFailed(false);
    setLastCreatedBooking(null);
    // Connected bookings are created by the payment checkout below, never by a direct reservation.
    if (!useFixtureStore) return;
    if (!store || !selectedSlot || selectedSlot.status !== "available") return;
    const created = store.createBooking({
      facilityId: facility.facilityId,
      facilitySlug: facility.slug,
      facilityName: facility.name,
      date: selectedSlot.date,
      startTime: selectedSlot.startTime,
      endTime: selectedSlot.endTime,
      durationMin: selectedSlot.durationMin ?? activeDuration,
      slotId: selectedSlot.slotId,
      bookedPrice: selectedSlot.pricePerSlot,
      bookingMode: facility.bookingMode,
      notes: bookingNotes.trim() || undefined,
    });
    setLastCreatedBooking(created);
    setSelectedSlotId(null);
    setBookingNotes("");
  }

  const mapLabels = {
    regionLabel: facility.name,
    loading: tCommon("loading"),
    unavailable: tDiscover("results.map_heading"),
    error: tCommon("error_generic"),
    retry: tCommon("button.try_again"),
    coordinatesLabel: t("tabs.location"),
    emptyMarkers: tDiscover("empty.title"),
  };

  const isPubliclyVisible =
    facility.verificationStatus === "active" ||
    facility.verificationStatus === "under_construction";

  const canViewUnapproved =
    session.isAuthenticated &&
    (session.role === "super_admin" ||
      (session.role === "owner" && facility.ownerId === session.userId));

  if (!isPubliclyVisible && !canViewUnapproved) {
    return (
      <main className="min-h-screen bg-bg-canvas text-text-primary">
        <div className="mx-auto max-w-3xl px-4 py-12">
          <div className="rounded-md border border-border-subtle bg-bg-surface p-8 text-center">
            <h1 className="text-h2 text-text-primary">
              {tCommon("empty_generic")}
            </h1>
            <Link
              href={`/${locale}/discover`}
              className="mt-4 inline-flex min-h-[44px] items-center rounded-sm bg-brand-primary px-5 text-sm font-semibold text-white no-underline hover:bg-brand-primary-hover"
            >
              {t("back_to_discover")}
            </Link>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-bg-canvas text-text-primary">
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
        <Breadcrumbs
          items={[
            { label: tCommon("nav.discover"), href: "/discover" },
            { label: facility.name },
          ]}
        />

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <Link
            href={`/${locale}/discover`}
            className="inline-flex min-h-[40px] items-center gap-2 text-sm font-medium text-brand-primary hover:underline"
          >
            <span aria-hidden="true">←</span>
            {t("back_to_discover")}
          </Link>

          {store && (
            <button
              type="button"
              onClick={() => store.toggleFavouriteFacility(facility.facilityId)}
              aria-pressed={isFavourite}
              className={`inline-flex min-h-[40px] items-center rounded-sm border px-4 text-sm font-medium transition-colors ${
                isFavourite
                  ? "border-brand-primary bg-brand-primary text-white"
                  : "border-border-strong bg-bg-surface text-text-primary hover:border-brand-primary"
              }`}
            >
              {isFavourite ? `★ ${t("saved_favourite")}` : `☆ ${t("save_favourite")}`}
            </button>
          )}
        </div>

        {/* Under Construction Banner (Module K) */}
        {facility.verificationStatus === "under_construction" && (
          <div
            role="status"
            className="mt-5 rounded-md border border-status-warning-border bg-status-warning-bg p-4 text-sm text-status-warning-text"
          >
            <p className="font-bold">{t("under_construction_title")}</p>
            <p className="mt-1">
              {t("under_construction_desc", {
                date: facility.expectedOpeningDate ?? "TBD",
              })}
            </p>
          </div>
        )}

        {/* Header & Image Gallery */}
        <section className="mt-6 overflow-hidden rounded-lg border border-border-subtle bg-bg-surface">
          <div className="flex min-h-56 items-center justify-center bg-[#1A2823] px-6 py-10 text-white">
            {facility.images.length > 0 ? (
              <div className="grid w-full grid-cols-1 gap-3 sm:grid-cols-2">
                {facility.images.map((image, index) => (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    key={`${image}-${index}`}
                    src={image}
                    alt={`${facility.name} - ${index + 1}`}
                    className="h-60 w-full rounded-md object-cover"
                  />
                ))}
              </div>
            ) : (
              <div className="w-full">
                <div className="grid w-full grid-cols-1 gap-3 sm:grid-cols-2">
                  {[0, 1].map((offset) => (
                    <div key={offset} className={`relative h-60 overflow-hidden rounded-md ${offset ? "hidden sm:block" : ""}`}>
                      <SiteImage src={GENERIC_FACILITY_GALLERY[(pickGeneric([0, 1, 2, 3], facility.slug) + offset) % GENERIC_FACILITY_GALLERY.length]} sizes="(min-width: 640px) 50vw, 100vw" />
                      <IllustrativeBadge label={tCommon("illustrative_image")} />
                    </div>
                  ))}
                </div>
                <p className="mt-3 text-center text-sm font-medium text-[#D2DCD6]">
                  {t("no_images")}
                </p>
              </div>
            )}
          </div>

          <div className="p-5 sm:p-8">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge tone="info" size="md">
                {tDiscover(`types.${facility.verifiedType}`)}
              </StatusBadge>
              {facility.groundType && (
                <StatusBadge tone="neutral" size="md">
                  {tDiscover(`types.${facility.groundType}`)}
                </StatusBadge>
              )}
              <StatusBadge
                tone={
                  facility.verificationStatus === "active"
                    ? "success"
                    : facility.verificationStatus === "under_construction"
                      ? "warning"
                      : "unavailable"
                }
                size="md"
              >
                {facility.verificationStatus.replaceAll("_", " ")}
              </StatusBadge>
            </div>

            <h1 className="text-h1 mt-4 text-text-primary">{facility.name}</h1>
            <a href="#booking-panel" onClick={goToBooking} data-testid="book-this-turf" className="mt-4 inline-flex min-h-[48px] items-center rounded-full bg-brand-accent px-6 text-sm font-bold text-brand-primary no-underline hover:brightness-95">{t("booking.book_this_turf")}</a>

            <p className="mt-2 text-sm text-text-secondary">
              {facility.location.displayAddress}
            </p>

            <div className="mt-4 flex flex-wrap items-center gap-5 text-sm">
              <span className="font-semibold tabular-nums">
                ★{" "}
                {facility.ratingAvg !== null
                  ? facility.ratingAvg.toFixed(1)
                  : t("no_rating")}
                <span className="ml-1 font-normal text-text-secondary">
                  ({t("reviews_count", { count: facility.reviewCount })})
                </span>
              </span>

              <span className="text-text-secondary">
                {facility.location.area}, {facility.location.district},{" "}
                {facility.location.division}
              </span>
            </div>
          </div>
        </section>

        <div className="mt-6 grid gap-6 lg:grid-cols-12">
          {/* Left: Facility Information */}
          <div className="space-y-6 lg:col-span-7">
            <section className="rounded-xl border border-border-subtle bg-bg-surface p-5 shadow-sm sm:p-6">
              <h2 className="text-h3 text-text-primary">{t("tabs.about")}</h2>
              <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-text-secondary">
                {facility.description}
              </p>
              {facility.cancellationPolicySummary && (
                <p className="mt-3 rounded-sm bg-bg-canvas p-3 text-xs text-text-secondary">
                  {facility.cancellationPolicySummary}
                </p>
              )}
            </section>

            <section className="rounded-xl border border-border-subtle bg-bg-surface p-5 shadow-sm sm:p-6">
              <h2 className="text-h3 text-text-primary">{t("tabs.sports")}</h2>
              <div className="mt-4 flex flex-wrap gap-2">
                {facility.sports.map((sport) => (
                  <span
                    key={sport}
                    className="rounded-sm bg-brand-primary-subtle px-3 py-1.5 text-sm font-medium text-brand-primary"
                  >
                    {tCommon(`sport.${sport}`)}
                  </span>
                ))}
              </div>
            </section>

            <section className="rounded-xl border border-border-subtle bg-bg-surface p-5 shadow-sm sm:p-6">
              <h2 className="text-h3 text-text-primary">
                {t("tabs.amenities")}
              </h2>
              {facility.amenities.length > 0 ? (
                <div className="mt-4 flex flex-wrap gap-2">
                  {facility.amenities.map((amenity) => (
                    <span
                      key={amenity}
                      className="rounded-sm border border-border-subtle px-3 py-1.5 text-sm text-text-secondary"
                    >
                      {amenity}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="mt-3 text-sm text-text-secondary">
                  {t("no_amenities")}
                </p>
              )}
            </section>

            <section className="rounded-xl border border-border-subtle bg-bg-surface p-5 shadow-sm sm:p-6">
              <h2 className="text-h3 text-text-primary">{t("tabs.pricing")}</h2>
              {facility.priceInfo.length > 0 ? (
                <div className="mt-4 grid gap-3 sm:grid-cols-3">
                  {facility.priceInfo.map((price, idx) => (
                    <div
                      key={`${price.slotDurationMin}-${idx}`}
                      className="rounded-sm border border-border-subtle bg-bg-canvas p-4"
                    >
                      <p className="text-xs text-text-secondary">
                        {price.slotDurationMin} {t("minutes")}
                      </p>
                      <p className="mt-1 text-lg font-bold text-brand-primary tabular-nums">
                        {formatBdtFromPaisa(price.pricePerSlot, locale)}
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="mt-3 text-sm text-text-secondary">
                  {t("no_pricing")}
                </p>
              )}
            </section>

            <section className="rounded-xl border border-border-subtle bg-bg-surface p-5 shadow-sm sm:p-6">
              <h2 className="text-h3 text-text-primary">{t("tabs.hours")}</h2>
              {facility.openingHours.length > 0 ? (
                <div className="mt-4 divide-y divide-border-subtle">
                  {facility.openingHours.map((hours) => (
                    <div
                      key={hours.day}
                      className="flex items-center justify-between gap-4 py-2.5 text-sm"
                    >
                      <span className="font-medium text-text-primary">
                        {hours.day}
                      </span>
                      <span className="text-text-secondary tabular-nums">
                        {hours.closed
                          ? t("closed")
                          : `${hours.open} – ${hours.close}`}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="mt-3 text-sm text-text-secondary">
                  {t("no_hours")}
                </p>
              )}
            </section>

            <section className="rounded-xl border border-border-subtle bg-bg-surface p-5 shadow-sm sm:p-6">
              <h2 className="text-h3 text-text-primary">
                {t("tabs.location")}
              </h2>
              <p className="mt-2 text-sm text-text-secondary">
                {facility.location.displayAddress}
              </p>
              <a href={locationUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center font-semibold text-brand-primary hover:underline">{tDiscover("results.show_on_map")}</a>
              <div className="mt-4">
                {facility.mapPinUnavailable ? <p role="alert">{tDiscover("map_pins_unavailable")}</p>
                  : isValidCoordinates(facility.location) ? <FacilityMap
                  markers={[
                    {
                      id: facility.facilityId,
                      title: facility.name,
                      subtitle: facility.location.displayAddress,
                      coordinates: {
                        lat: facility.location.lat,
                        lng: facility.location.lng,
                      },
                      facilityType: facility.verifiedType,
                    },
                  ]}
                  center={{
                    lat: facility.location.lat,
                    lng: facility.location.lng,
                  }}
                  zoom={15}
                  selectedMarkerId={facility.facilityId}
                  labels={mapLabels}
                /> : <p className="text-sm text-text-secondary">{t("no_verified_pin")}</p>}
              </div>
            </section>

            {(facility.contact.phone || facility.contact.email) && (
              <section className="rounded-xl border border-border-subtle bg-bg-surface p-5 shadow-sm sm:p-6">
                <h2 className="text-h3 text-text-primary">
                  {t("tabs.contact")}
                </h2>
                {facility.contact.phone && (
                  <p className="mt-2 text-sm text-text-secondary">
                    <a
                      href={`tel:${facility.contact.phone}`}
                      className="font-medium text-brand-primary hover:underline"
                    >
                      {facility.contact.phone}
                    </a>
                  </p>
                )}
                {facility.contact.email && (
                  <p className="mt-1 text-sm text-text-secondary">
                    <a
                      href={`mailto:${facility.contact.email}`}
                      className="font-medium text-brand-primary hover:underline"
                    >
                      {facility.contact.email}
                    </a>
                  </p>
                )}
              </section>
            )}

            {/* Facility Reviews */}
            <section className="rounded-xl border border-border-subtle bg-bg-surface p-5 shadow-sm sm:p-6">
              <h2 className="text-h3 text-text-primary">{t("tabs.reviews")}</h2>
              {facility.reviews && facility.reviews.length > 0 ? (
                <div className="mt-4 space-y-3">
                  {facility.reviews.map((rev) => (
                    <article
                      key={rev.reviewId}
                      className="rounded-sm border border-border-subtle bg-bg-canvas p-4"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-text-primary">
                          {rev.reviewerDisplayName}
                        </span>
                        <span className="text-xs font-semibold text-brand-primary tabular-nums">
                          ★ {rev.rating.toFixed(1)}
                        </span>
                      </div>
                      <p className="mt-2 text-sm text-text-secondary">
                        {rev.comment}
                      </p>
                      <p className="mt-1 text-xs text-text-secondary">
                        {formatDate(rev.createdAt, locale)}
                      </p>
                    </article>
                  ))}
                </div>
              ) : (
                <p className="mt-3 text-sm text-text-secondary">
                  {t("no_reviews")}
                </p>
              )}
            </section>
          </div>

          {/* Right: Sticky Booking Panel */}
          <aside id="booking-panel" tabIndex={-1} className="scroll-mt-24 outline-none lg:col-span-5">
            <div className="sticky top-20 space-y-6">
              <section className={`rounded-xl border bg-bg-surface p-5 shadow-sm transition-shadow duration-300 sm:p-6 ${panelFlash ? "border-brand-primary ring-4 ring-brand-accent" : "border-border-subtle"}`}>
                <h2 className="text-h2 text-text-primary">
                  {t("booking.calendar_title")}
                </h2>
                <p className="mt-1 text-xs font-medium text-brand-primary">
                  {useFixtureStore
                    ? (facility.bookingMode === "instant" ? t("booking.mode_instant") : t("booking.mode_request"))
                    : (facility.bookingMode === "instant" ? tPay("mode_instant") : tPay("mode_request"))}
                </p>

                {!isBookable ? (
                  <p className="mt-4 rounded-sm bg-bg-surface-muted p-4 text-sm text-text-secondary">
                    {t("booking.no_slots")}
                  </p>
                ) : (
                  <form onSubmit={handleConfirmBooking} className="mt-5 space-y-4">
                    <div>
                      <label
                        htmlFor="booking-date"
                        className="mb-1.5 block text-sm font-medium text-text-primary"
                      >
                        {t("booking.date_label")}
                      </label>
                      <input
                        id="booking-date"
                        type="date"
                        value={selectedDate}
                        onChange={(e) => {
                          setSelectedDate(e.target.value);
                          setSelectedSlotId(null);
                        }}
                        className="min-h-[44px] w-full rounded-sm border border-border-strong bg-bg-surface px-3 text-sm"
                      />
                    </div>

                    <div>
                      <p className="mb-1.5 text-sm font-medium text-text-primary">
                        {t("booking.duration_label")}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {PRESET_DURATIONS.map((dur) => (
                          <button
                            key={dur}
                            type="button"
                            onClick={() => {
                              setDurationMode(String(dur) as "30" | "60" | "90");
                              setSelectedSlotId(null);
                            }}
                            aria-pressed={durationMode === String(dur)}
                            className={`min-h-[36px] rounded-full border px-4 text-xs font-semibold ${
                              durationMode === String(dur)
                                ? "border-brand-primary bg-brand-primary text-white"
                                : "border-border-strong bg-bg-surface text-text-primary"
                            }`}
                          >
                            {dur} {t("minutes")}
                          </button>
                        ))}
                        <button
                          type="button"
                          onClick={() => {
                            setDurationMode("custom");
                            setSelectedSlotId(null);
                          }}
                          aria-pressed={durationMode === "custom"}
                          className={`min-h-[36px] rounded-full border px-4 text-xs font-semibold ${
                            durationMode === "custom"
                              ? "border-brand-primary bg-brand-primary text-white"
                              : "border-border-strong bg-bg-surface text-text-primary"
                          }`}
                        >
                          {t("booking.custom_duration")}
                        </button>
                      </div>

                      {durationMode === "custom" && (
                        <input
                          type="number"
                          min={15}
                          max={240}
                          step={15}
                          aria-label={t("booking.custom_duration")}
                          value={customMinutes}
                          onChange={(e) =>
                            setCustomMinutes(Number(e.target.value))
                          }
                          className="mt-2 min-h-[40px] w-32 rounded-sm border border-border-strong px-3 text-sm"
                        />
                      )}
                    </div>

                    {/* Slots Grid */}
                    <div>
                      {!useFixtureStore && selectedDate && currentSlots === undefined ? (
                        <p role="status" className="text-sm text-text-secondary">{t("booking.loading_slots")}</p>
                      ) : !useFixtureStore && currentSlots === null ? (
                        <div className="space-y-2">
                          <p role="alert" className="text-sm text-status-error-text">{t("booking.slots_unavailable")}</p>
                          <button type="button" onClick={() => setSlotRefresh((value) => value + 1)} className="text-sm font-semibold text-brand-primary">{t("booking.retry_slots")}</button>
                        </div>
                      ) : slots.length === 0 ? (
                        <p className="text-sm text-text-secondary">
                          {t("booking.no_slots")}
                        </p>
                      ) : (
                        <div className="grid grid-cols-2 gap-2.5">
                          {slots.map((slot) => {
                            const isSelected = selectedSlotId === slot.slotId;
                            const chipState = isSelected
                              ? "selected"
                              : slot.status === "expired"
                                ? "blocked"
                                : slot.status;
                            const statusLabel = isSelected
                              ? t("booking.slot_selected")
                              : slot.status === "available"
                                ? t("booking.slot_available")
                                : slot.status === "booked"
                                  ? t("booking.slot_booked")
                                  : t("booking.slot_blocked");
                            return (
                              <BookingSlotChip
                                key={slot.slotId}
                                timeLabel={`${slot.startTime} – ${slot.endTime}`}
                                priceLabel={formatBdtFromPaisa(
                                  slot.pricePerSlot,
                                  locale,
                                )}
                                state={chipState}
                                statusLabel={statusLabel}
                                onSelect={
                                  slot.status === "available"
                                    ? () =>
                                        setSelectedSlotId(
                                          isSelected ? null : slot.slotId,
                                        )
                                    : undefined
                                }
                              />
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {selectedSlot && (
                      <div>
                        <label
                          htmlFor="booking-notes"
                          className="mb-1.5 block text-sm font-medium text-text-primary"
                        >
                          {t("booking.notes_label")}
                        </label>
                        <input
                          id="booking-notes"
                          type="text"
                          value={bookingNotes}
                          onChange={(e) => setBookingNotes(e.target.value)}
                          placeholder={t("booking.notes_placeholder")}
                          className="min-h-[40px] w-full rounded-sm border border-border-strong px-3 text-sm"
                        />
                      </div>
                    )}

                    {useFixtureStore && <p className="text-xs text-text-secondary">
                      {t("booking.payment_mvp_note")}
                    </p>}

                    {!session.isAuthenticated ? (
                      <div className="rounded-sm border border-border-subtle bg-bg-canvas p-4">
                        <p className="text-sm text-text-secondary">
                          {t("booking.login_required")}
                        </p>
                        <Link
                          href={`/${locale}/login?next=${encodeURIComponent(`/facilities/${facility.slug}`)}`}
                          className="mt-3 inline-flex min-h-[44px] w-full items-center justify-center rounded-sm bg-brand-primary px-4 text-sm font-semibold text-white no-underline hover:bg-brand-primary-hover"
                        >
                          {t("booking.login_cta")}
                        </Link>
                      </div>
                    ) : useFixtureStore ? (
                      <button
                        type="submit"
                        disabled={!selectedSlot || session.role !== "player"}
                        className="inline-flex min-h-[48px] w-full items-center justify-center rounded-full bg-brand-accent px-4 text-sm font-bold text-brand-primary transition-colors hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {facility.bookingMode === "instant"
                          ? t("booking.book_cta")
                          : t("booking.request_cta")}
                      </button>
                    ) : selectedSlot && session.role === "player" ? (
                      <div className="space-y-4 rounded-xl border border-border-subtle bg-bg-canvas p-4" data-testid="booking-summary">
                        <h3 className="text-h3">{tPay("review_title")}</h3>
                        <dl className="divide-y divide-border-subtle text-sm">
                          {[[tPay("summary.facility"), facility.name], [tPay("summary.address"), facility.location.displayAddress],
                            [tPay("summary.date"), formatDate(`${selectedSlot.date}T12:00:00+06:00`, locale)],
                            [tPay("summary.start"), selectedSlot.startTime], [tPay("summary.end"), selectedSlot.endTime],
                            [tPay("summary.duration"), tPay("summary.minutes", { count: selectedSlot.durationMin ?? activeDuration })],
                            [tPay("summary.price"), formatBdtFromPaisa(selectedSlot.pricePerSlot, locale)]].map(([label, value]) => (
                            <div key={label} className="flex flex-wrap justify-between gap-2 py-1.5"><dt className="text-text-secondary">{label}</dt><dd className="text-right font-medium">{value}</dd></div>
                          ))}
                          <div className="flex justify-between gap-2 py-2 text-base font-bold"><dt>{tPay("summary.total")}</dt><dd data-testid="total-payable">{formatBdtFromPaisa(selectedSlot.pricePerSlot, locale)}</dd></div>
                        </dl>
                        <CheckoutPanel options={paymentOptions} submitLabel={tPay("pay_cta")} disabled={selectedSlot.status !== "available"}
                          onSubmit={(provider, method) => startBookingCheckout({ slotId: selectedSlot.slotId, notes: bookingNotes, provider, method, locale })} />
                      </div>
                    ) : null}
                  </form>
                )}

                {bookingFailed && <p role="alert" className="mt-3 text-sm">{t("booking.slot_unavailable")}</p>}
                {lastCreatedBooking && (
                  <div
                    role="status"
                    className={`mt-4 rounded-sm border p-4 text-sm ${
                      lastCreatedBooking.status === "Confirmed"
                        ? "border-status-success-border bg-status-success-bg text-status-success-text"
                        : "border-status-warning-border bg-status-warning-bg text-status-warning-text"
                    }`}
                  >
                    <p className="font-semibold">
                      {lastCreatedBooking.status === "Confirmed"
                        ? t("booking_status_context.instant_confirmed", {
                            bookingId: lastCreatedBooking.bookingId,
                          })
                        : t("booking_status_context.request_submitted")}
                    </p>
                    {!useFixtureStore && (
                      <div className="mt-3 space-y-1">
                        <Link
                          href={`/${locale}/players?booking=${encodeURIComponent(lastCreatedBooking.bookingId)}`}
                          data-testid="find-players"
                          className="inline-flex min-h-[40px] items-center rounded-sm bg-brand-primary px-4 text-xs font-semibold text-white no-underline hover:bg-brand-primary-hover"
                        >
                          {tPlayers("invitation.find_players")} →
                        </Link>
                        <p className="text-xs">{tPlayers("invitation.find_players_hint")}</p>
                      </div>
                    )}
                    {useFixtureStore && lastCreatedBooking.status === "Confirmed" && (
                      <Link
                        href={`/${locale}/matches/create?bookingId=${encodeURIComponent(lastCreatedBooking.bookingId)}`}
                        className="mt-3 inline-flex min-h-[40px] items-center rounded-sm bg-brand-primary px-4 text-xs font-semibold text-white no-underline hover:bg-brand-primary-hover"
                      >
                        {t("booking.create_match_cta")} →
                      </Link>
                    )}
                  </div>
                )}

                {facilityBookingsForUser.length > 0 && (
                  <div className="mt-6 border-t border-border-subtle pt-4">
                    <h3 className="text-sm font-semibold text-text-primary">
                      {tCommon("nav.dashboard")} · {facility.name}
                    </h3>
                    <ul className="mt-3 space-y-2">
                      {facilityBookingsForUser.slice(0, 3).map((bk) => (
                        <li
                          key={bk.bookingId}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-sm border border-border-subtle bg-bg-canvas p-3 text-xs"
                        >
                          <div>
                            <p className="font-semibold text-text-primary">
                              {formatDate(bk.startsAt, locale)}
                            </p>
                            <p className="text-text-secondary">
                              {formatBdtFromPaisa(bk.bookedPrice, locale)} ·{" "}
                              {bk.status}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            {bk.status === "Confirmed" && (
                              <Link
                                href={`/${locale}/matches/create?bookingId=${encodeURIComponent(bk.bookingId)}`}
                                className="font-semibold text-brand-primary hover:underline"
                              >
                                {t("booking.create_match_cta")}
                              </Link>
                            )}
                            {(bk.status === "Pending" ||
                              bk.status === "Confirmed") &&
                              store && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    store.cancelBooking(bk.bookingId)
                                  }
                                  className="font-semibold text-status-error-text hover:underline"
                                >
                                  {tCommon("button.cancel")}
                                </button>
                              )}
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </section>

              {facility.promotions.length > 0 && (
                <section className="rounded-md border border-brand-accent bg-brand-accent-subtle p-5">
                  <h2 className="text-h3 text-brand-primary">
                    {t("tabs.promotions")}
                  </h2>
                  <div className="mt-3 space-y-3">
                    {facility.promotions.map((promotion) => (
                      <div
                        key={promotion.id}
                        className="rounded-sm border border-border-subtle bg-bg-surface p-4"
                      >
                        <p className="text-sm font-semibold text-text-primary">
                          {promotion.title}
                        </p>
                        {promotion.description && (
                          <p className="mt-1 text-xs text-text-secondary">
                            {promotion.description}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </div>
          </aside>
        </div>
      </div>
    </main>
  );
}
