"use client";

import * as React from "react";

/** Keeps <html lang> aligned with the active locale after client-side language switches. */
export function HtmlLangSync({ locale }: { locale: string }) {
  React.useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);
  return null;
}
