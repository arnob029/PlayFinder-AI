import type { SupabaseClient } from "@supabase/supabase-js";
import type { FacilityTaxonomyOption, OwnerFacilityData } from "@/lib/data/contracts/owner-facility";

export async function getOwnerFacilityData(client: SupabaseClient): Promise<OwnerFacilityData | null> {
  const [facilities, sports, amenities] = await Promise.all([
    client.rpc("list_owned_facilities"),
    client.from("sports").select("slug, name_en, name_bn").order("name_en")
      .overrideTypes<FacilityTaxonomyOption[], { merge: false }>(),
    client.from("amenities").select("slug, name_en, name_bn").order("name_en")
      .overrideTypes<FacilityTaxonomyOption[], { merge: false }>(),
  ]);
  if (facilities.error || !Array.isArray(facilities.data) || sports.error || amenities.error ||
      !Array.isArray(sports.data) || !Array.isArray(amenities.data)) return null;
  return { facilities: facilities.data, sports: sports.data, amenities: amenities.data };
}
