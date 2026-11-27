import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { LOCALE_COOKIE_NAME, resolvePreferredLocale } from "@/lib/i18n/config";

export default async function RootRedirectPage() {
  const cookieStore = await cookies();
  const headerStore = await headers();

  const preferredLocale = resolvePreferredLocale({
    cookieLocale: cookieStore.get(LOCALE_COOKIE_NAME)?.value,
    acceptLanguageHeader: headerStore.get("accept-language"),
  });

  redirect(`/${preferredLocale}`);
}
