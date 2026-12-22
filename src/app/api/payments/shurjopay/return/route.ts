import { NextResponse, type NextRequest } from "next/server";
import { hasLocale } from "next-intl";
import { routing } from "@/lib/i18n/routing";
import { DEFAULT_LOCALE } from "@/lib/i18n/config";
import { getShurjoPayConfig } from "@/lib/payments/config";
import { completeGatewayReturn } from "@/lib/payments/gateway-flow";
import { createSupabaseServiceClient } from "@/lib/supabase/service";
import { authRedirectUrl } from "@/lib/auth/callback-url";

// The provider sends the customer back here after checkout (return and cancel). The query only names our own
// payment reference; the result comes from a server-to-server verification with the provider.
export async function GET(request: NextRequest) {
  const requested = request.nextUrl.searchParams.get("locale");
  const locale = hasLocale(routing.locales, requested) ? requested : DEFAULT_LOCALE;
  const config = getShurjoPayConfig();
  const service = createSupabaseServiceClient();
  const outcome = config && service
    ? await completeGatewayReturn({ service, config }, request.nextUrl.searchParams.get("ref"))
    : { bookingId: null, result: "unavailable" as const };
  const destination = authRedirectUrl(request, outcome.bookingId ? `/${locale}/dashboard/bookings/${outcome.bookingId}` : `/${locale}/dashboard/bookings`);
  destination.searchParams.set("payment", outcome.result);
  const response = NextResponse.redirect(destination);
  response.headers.set("Cache-Control", "no-store");
  response.headers.set("Referrer-Policy", "no-referrer");
  return response;
}
