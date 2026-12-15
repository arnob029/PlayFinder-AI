/** Locale-neutral in-app destinations only. Never navigate to a supplied origin. */
export function safeReturnPath(value: string | null): string | null {
  if (!value || !value.startsWith("/")) return null;
  try {
    const decoded = decodeURIComponent(value);
    if (decoded.startsWith("//") || /[\\\u0000-\u0020]/.test(decoded)) return null;
    const url = new URL(value, "https://playfinder.invalid");
    if (url.origin !== "https://playfinder.invalid") return null;
    const path = url.pathname.replace(/^\/(en|bn)(?=\/|$)/, "") || "/";
    if (path.startsWith("//")) return null;
    if (/^\/(login|register|auth)(\/|$)/.test(path)) return null;
    return `${path}${url.search}${url.hash}`;
  } catch {
    return null;
  }
}
