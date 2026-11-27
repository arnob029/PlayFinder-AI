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
    <main className="mx-auto flex min-h-screen max-w-lg flex-col items-center justify-center p-6 text-center">
      <div
        role="alert"
        className="rounded-md border border-status-error-border bg-status-error-bg p-6 text-status-error-text"
      >
        <h1 className="text-h2 text-status-error-text">
          {tErrors("server_error_title")}
        </h1>
        <p className="mt-2 text-sm">{tErrors("server_error_message")}</p>
        <button
          type="button"
          onClick={reset}
          className="mt-4 rounded-sm bg-brand-primary px-4 py-2 text-sm font-medium text-text-inverse"
        >
          {tCommon("button.try_again")}
        </button>
      </div>
    </main>
  );
}
