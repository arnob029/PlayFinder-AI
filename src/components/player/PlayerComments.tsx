"use client";

import * as React from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import type { AppLocale } from "@/lib/i18n/config";
import { formatDateTime } from "@/lib/i18n/formatters";
import { addPlayerComment } from "@/lib/data/services/player-interactions";
import { COMMENT_MAX, validateComment, type PlayerComment } from "@/lib/data/services/player-interactions-parse";

export type CommentViewer = "guest" | "player" | "self" | "other";

export function PlayerComments({ username, locale, viewer, initialComments }: {
  username: string; locale: AppLocale; viewer: CommentViewer; initialComments: PlayerComment[] | null;
}) {
  const t = useTranslations("players.comments");
  const [comments, setComments] = React.useState<PlayerComment[]>(initialComments ?? []);
  const [body, setBody] = React.useState("");
  const [status, setStatus] = React.useState<"idle" | "pending" | "posted" | "empty" | "long" | "failed" | "rate">("idle");
  const submitting = React.useRef(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    const problem = validateComment(body);
    if (problem) { setStatus(problem); return; }
    submitting.current = true;
    setStatus("pending");
    try {
      const result = await addPlayerComment(username, body);
      if (result.ok) {
        setComments((current) => [result.comment, ...current.filter((item) => item.id !== result.comment.id)]);
        setBody("");
        setStatus("posted");
      } else {
        setStatus(result.error === "rate" ? "rate" : "failed");
      }
    } catch {
      setStatus("failed");
    } finally {
      submitting.current = false;
    }
  }

  return (
    <section aria-labelledby="player-comments-heading" className="rounded-2xl border border-border-subtle bg-bg-surface p-6 sm:p-8" data-testid="player-comments">
      <h2 id="player-comments-heading" className="text-h2">{t("heading")}</h2>
      {viewer === "player" || viewer === "other" ? (
        <form onSubmit={submit} className="mt-4 space-y-2" noValidate>
          <label htmlFor="player-comment-body" className="block text-sm font-medium">{t("label")}</label>
          <textarea
            id="player-comment-body" value={body} rows={3} maxLength={COMMENT_MAX + 50} placeholder={t("placeholder")}
            onChange={(event) => { setBody(event.target.value); if (status !== "pending") setStatus("idle"); }}
            className="w-full rounded-sm border border-border-strong bg-bg-surface p-3 text-sm"
          />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-text-secondary tabular-nums">{t("characters", { count: body.trim().length, max: COMMENT_MAX })}</span>
            <button type="submit" disabled={status === "pending"} className="inline-flex min-h-11 items-center rounded-sm bg-brand-primary px-5 text-sm font-semibold text-white disabled:opacity-60">
              {status === "pending" ? t("submitting") : t("submit")}
            </button>
          </div>
          {status === "posted" && <p role="status" className="text-sm text-status-success-text">{t("posted")}</p>}
          {status === "empty" && <p role="alert" className="text-sm text-status-error-text">{t("empty_error")}</p>}
          {status === "long" && <p role="alert" className="text-sm text-status-error-text">{t("too_long", { max: COMMENT_MAX })}</p>}
          {status === "failed" && <p role="alert" className="text-sm text-status-error-text">{t("failed")}</p>}
          {status === "rate" && <p role="alert" className="text-sm text-status-error-text">{t("rate")}</p>}
        </form>
      ) : viewer === "self" ? (
        <p className="mt-3 text-sm text-text-secondary">{t("own_profile")}</p>
      ) : (
        <p className="mt-3 text-sm text-text-secondary">
          {t("login_required")}{" "}
          <Link href={`/${locale}/login?next=${encodeURIComponent(`/players/${username}`)}`} className="font-semibold text-brand-primary hover:underline">{t("login")}</Link>
        </p>
      )}
      {initialComments === null && comments.length === 0 ? <p role="alert" className="mt-4 text-sm">{t("unavailable")}</p>
        : comments.length === 0 ? <p className="mt-4 text-sm text-text-secondary">{t("empty")}</p> : (
        <ul className="mt-5 space-y-3">
          {comments.map((comment) => (
            <li key={comment.id} className="rounded-xl bg-bg-canvas p-4" data-testid="player-comment">
              <p className="flex flex-wrap items-center justify-between gap-2 text-sm">
                {comment.authorUsername
                  ? <Link href={`/${locale}/players/${encodeURIComponent(comment.authorUsername)}`} className="font-semibold text-brand-primary hover:underline">{comment.authorName}</Link>
                  : <span className="font-semibold">{comment.authorName}</span>}
                <time dateTime={comment.createdAt} className="text-text-secondary">{formatDateTime(comment.createdAt, locale)}</time>
              </p>
              <p className="mt-2 whitespace-pre-wrap break-words text-sm">{comment.body}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
