"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";

export function announceAuthSuccess() {
  window.dispatchEvent(new Event("playfinder-auth-success"));
}

export function AuthNotice() {
  const t = useTranslations("auth");
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const show = () => {
      setVisible(true);
      clearTimeout(timer);
      timer = setTimeout(() => setVisible(false), 8000);
    };
    window.addEventListener("playfinder-auth-success", show);
    return () => { clearTimeout(timer); window.removeEventListener("playfinder-auth-success", show); };
  }, []);
  return <div aria-live="polite" aria-atomic="true" className="fixed right-4 bottom-5 left-4 z-50 sm:left-auto sm:max-w-sm">
    {visible && <div className="flex items-center gap-4 rounded-xl border border-status-success-border bg-status-success-bg p-4 text-status-success-text shadow-md"><p>{t("login.success")}</p><button type="button" className="min-h-11 min-w-11 text-xl" onClick={() => setVisible(false)} aria-label={t("design.dismiss")}>×</button></div>}
  </div>;
}
