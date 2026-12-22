"use client";

import { useTransition, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";

type Props = {
  action: string;
  /** Changes whenever the URL's search state changes, so the uncontrolled fields follow Back/Forward. */
  stateKey: string;
  fields: ReactNode;
  submitLabel: string;
  loadingLabel: string;
  children: ReactNode;
};

/**
 * Manual Player search without a document reload: the submit is turned into a client-side navigation to the same
 * URL the plain GET form would have produced, so the server re-renders only the results while the layout stays mounted.
 * Without JavaScript the form still submits as an ordinary GET request.
 */
export function ManualPlayerSearch({ action, stateKey, fields, submitLabel, loadingLabel, children }: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const params = new URLSearchParams();
    for (const [key, value] of new FormData(event.currentTarget)) {
      if (typeof value === "string" && value.trim()) params.set(key, value.trim());
    }
    const query = params.toString();
    startTransition(() => router.push(query ? `${action}?${query}` : action, { scroll: false }));
  }

  return (
    <>
      <form method="get" action={action} onSubmit={submit} aria-busy={pending}
        className="grid items-end gap-4 rounded-2xl border border-border-subtle bg-bg-surface p-5 shadow-sm sm:grid-cols-2 lg:grid-cols-3">
        <div key={stateKey} className="contents">{fields}</div>
        <Button type="submit" isLoading={pending}>{submitLabel}</Button>
      </form>
      <div data-testid="player-search-results" aria-busy={pending} className={`space-y-5 transition-opacity duration-200 ${pending ? "opacity-60" : ""}`}>
        {pending && <p role="status" className="text-sm font-semibold text-brand-primary">{loadingLabel}</p>}
        {children}
      </div>
    </>
  );
}
