"use client";

import { useTranslations } from "next-intl";

export default function LocaleErrorPage({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const tErrors = useTranslations("errors");
  const tCommon = useTranslations("common");

  return (
    <main className="auth-state-bg flex items-center justify-center px-4 py-16 text-center">
      <div
        role="alert"
        className="mx-auto w-full max-w-lg rounded-3xl border border-status-error-border bg-status-error-bg p-8 text-status-error-text shadow-md"
      >
        <h1 className="text-h2 text-status-error-text">
          {tErrors("server_error_title")}
        </h1>
        <p className="mt-2 text-sm">{tErrors("server_error_message")}</p>
        <button
          type="button"
          onClick={reset}
          className="mt-6 inline-flex min-h-12 items-center rounded-full bg-brand-accent px-8 text-sm font-bold text-brand-primary transition hover:brightness-95"
        >
          {tCommon("button.try_again")}
        </button>
      </div>
    </main>
  );
}
