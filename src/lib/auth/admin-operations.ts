import { readAccountSession } from "@/lib/auth/account-session";
import { createSupabaseServerClient } from "@/lib/supabase/server";

type AdminOperation =
  | { operation: "facility_status" | "account_status"; state: "active" | "suspended" }
  | { operation: "report_decision"; state: "Resolved" | "Dismissed" }
  | { operation: "promotion_status"; state: "Active" | "Removed" };

export async function applyAdminOperation(command: AdminOperation & { targetId: string; reason?: string }) {
  const { operation, state, targetId, reason } = command;
  if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(targetId) ||
      (reason !== undefined && (typeof reason !== "string" || reason.length > 1000))) return false;

  const client = await createSupabaseServerClient();
  if (!client || (await readAccountSession(client)).role !== "super_admin") return false;
  const { error } = await client.rpc("admin_apply_operation", {
    p_operation: operation,
    p_target_id: targetId,
    p_state: state,
    p_reason: reason ?? null,
  });
  return !error;
}
