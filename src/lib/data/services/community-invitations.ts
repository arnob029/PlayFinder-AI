import { createSupabaseServerClient } from "@/lib/supabase/server";

interface Invitation {
  invitation_id: string;
  match_id: string;
  sport: string;
  district: string;
  starts_at: string;
}

export async function listMyCommunityInvitations(): Promise<Invitation[] | null> {
  const client = await createSupabaseServerClient();
  const result = await client?.rpc("list_my_community_invitations").overrideTypes<Invitation[], { merge: false }>();
  return result && !result.error && Array.isArray(result.data) ? result.data : null;
}
