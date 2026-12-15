import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { getAccountSession } from "@/lib/auth/account-session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { OwnerApplicationReviewPanel, type OwnerApplicationReview } from "./OwnerApplicationReviewPanel";

export async function ConnectedOwnerApplications({ locale, after }: { locale: string; after?: string }) {
  const session = await getAccountSession();
  if (!session.isAuthenticated || session.role !== "super_admin" || session.isMockSession) return null;
  const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
  const client = await createSupabaseServerClient();
  const t = await getTranslations("auth.owner_review");
  const result = await client?.rpc("list_owner_applications", { p_after: after && uuid.test(after) ? after : null, p_limit: 26 });
  const valid = !result?.error && Array.isArray(result?.data) && result.data.every((row: OwnerApplicationReview) => row && uuid.test(row.user_id) && typeof row.display_name === "string" && typeof row.business_name === "string" && typeof row.business_email === "string" && typeof row.email_confirmed === "boolean" && Number.isFinite(Date.parse(row.submitted_at)));
  const rows: OwnerApplicationReview[] = valid ? result.data.slice(0, 25).map((row: OwnerApplicationReview) => ({ user_id: row.user_id, display_name: row.display_name, business_name: row.business_name, business_email: row.business_email, submitted_at: row.submitted_at, email_confirmed: row.email_confirmed })) : [];
  return <div className="space-y-3"><OwnerApplicationReviewPanel rows={rows} unavailable={!valid} />
    <nav aria-label={t("pagination")} className="flex gap-4 text-sm font-semibold text-brand-primary">
      {after && <Link href={`/${locale}/admin/dashboard`}>{t("first")}</Link>}
      {valid && result.data.length > 25 && <Link href={`/${locale}/admin/dashboard?ownerAfter=${rows.at(-1)!.user_id}`}>{t("next")}</Link>}
    </nav>
  </div>;
}
