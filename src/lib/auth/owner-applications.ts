import { createSupabaseServerClient } from "@/lib/supabase/server";

export interface OwnerApplication { status: "pending" | "approved" | "rejected" | "self_registered"; business_name: string; submitted_at: string; decision_reason: string | null }

export async function getMyOwnerApplication(client?: Awaited<ReturnType<typeof createSupabaseServerClient>>) {
  const connection = client ?? await createSupabaseServerClient();
  if (!connection) return { application: null, unavailable: true };
  const { data, error } = await connection.rpc("get_my_owner_application");
  if (error) return { application: null, unavailable: !["PGRST202", "42883"].includes(error.code) };
  if (data === null) return { application: null, unavailable: false };
  const valid = data && ["pending", "approved", "rejected", "self_registered"].includes(data.status) && typeof data.business_name === "string" && Number.isFinite(Date.parse(data.submitted_at)) && (data.decision_reason === null || typeof data.decision_reason === "string");
  return { application: valid ? { status: data.status, business_name: data.business_name, submitted_at: data.submitted_at, decision_reason: data.decision_reason } as OwnerApplication : null, unavailable: !valid };
}
