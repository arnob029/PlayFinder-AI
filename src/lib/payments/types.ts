export const PAYMENT_PROVIDERS = ["demo_simulated", "shurjopay_sandbox"] as const;
export type PaymentProviderId = (typeof PAYMENT_PROVIDERS)[number];
export const PAYMENT_METHODS = ["bkash", "nagad", "rocket", "card"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];
/** The stored method for a gateway checkout where the gateway, not PlayFinder, offers the methods. */
export type StoredPaymentMethod = PaymentMethod | "gateway";
export type PaymentStatus = "pending" | "successful" | "failed" | "cancelled";

/** Provider choices the server is willing to offer. Sent to the browser; contains no credentials. */
export type PaymentOptions = { providers: PaymentProviderId[]; defaultProvider: PaymentProviderId };

export type BookingPaymentView = {
  booking: {
    id: string; status: "Pending" | "Confirmed" | "Rejected" | "Cancelled" | "Expired" | "Completed";
    paymentStatus: PaymentStatus | null; bookingMode: "request" | "instant"; durationMin: number; pricePaisa: number;
    notes: string | null; createdAt: string; date: string; startTime: string; endTime: string; expiresAt: string;
  };
  facility: { id: string; name: string; slug: string; address: string };
  payment: {
    id: string; reference: string; provider: PaymentProviderId; method: StoredPaymentMethod; status: PaymentStatus;
    amountPaisa: number; paidAt: string | null; failureReason: string | null;
  } | null;
};

const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
export const isUuid = (value: unknown): value is string => typeof value === "string" && uuid.test(value);
export const PAYMENT_REFERENCE = /^PF[0-9A-F]{12}$/;

const bookingStatuses = ["Pending", "Confirmed", "Rejected", "Cancelled", "Expired", "Completed"];
const paymentStatuses = ["pending", "successful", "failed", "cancelled"];

/** Validates the database JSON before the UI trusts it. */
export function parseBookingPayment(raw: unknown): BookingPaymentView | null {
  if (!raw || typeof raw !== "object") return null;
  const { booking: b, facility: f, payment: p } = raw as Record<string, Record<string, unknown> | null>;
  if (!b || !f) return null;
  if (!isUuid(b.id) || !bookingStatuses.includes(b.status as string) || typeof b.duration_min !== "number" ||
      !Number.isSafeInteger(b.price_paisa) || typeof b.date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(b.date) ||
      typeof b.start_time !== "string" || typeof b.end_time !== "string" || typeof b.created_at !== "string" ||
      typeof b.expires_at !== "string" || !["request", "instant"].includes(b.booking_mode as string) ||
      !(b.payment_status === null || paymentStatuses.includes(b.payment_status as string)) ||
      !isUuid(f.id) || typeof f.name !== "string" || typeof f.slug !== "string" || typeof f.address !== "string") return null;
  let payment: BookingPaymentView["payment"] = null;
  if (p) {
    if (!isUuid(p.id) || typeof p.reference !== "string" || !PAYMENT_PROVIDERS.includes(p.provider as PaymentProviderId) ||
        typeof p.method !== "string" || !paymentStatuses.includes(p.status as string) || !Number.isSafeInteger(p.amount_paisa)) return null;
    payment = { id: p.id, reference: p.reference, provider: p.provider as PaymentProviderId, method: p.method as StoredPaymentMethod,
      status: p.status as PaymentStatus, amountPaisa: p.amount_paisa as number,
      paidAt: typeof p.paid_at === "string" ? p.paid_at : null, failureReason: typeof p.failure_reason === "string" ? p.failure_reason : null };
  }
  return {
    booking: { id: b.id, status: b.status as BookingPaymentView["booking"]["status"], paymentStatus: (b.payment_status as PaymentStatus | null) ?? null,
      bookingMode: b.booking_mode as "request" | "instant", durationMin: b.duration_min, pricePaisa: b.price_paisa as number,
      notes: typeof b.notes === "string" ? b.notes : null, createdAt: b.created_at, date: b.date, startTime: b.start_time, endTime: b.end_time, expiresAt: b.expires_at },
    facility: { id: f.id, name: f.name, slug: f.slug, address: f.address }, payment,
  };
}
