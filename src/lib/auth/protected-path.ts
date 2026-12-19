import { stripLocalePrefix } from "@/lib/i18n/switch-href";

export function isProtectedPath(pathname: string) {
  const path = stripLocalePrefix(pathname).replace(/\/$/, "") || "/";
  return path !== "/" && path !== "/about" &&
    !/^\/(login|register|verify-email|email-verified)(\/|$)/.test(path) && !/^\/auth\/(confirm|recovery|reset-password)(\/|$)/.test(path);
}
