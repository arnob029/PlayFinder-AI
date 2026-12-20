import type {SupabaseClient} from "@supabase/supabase-js";
import {isValidSynergyFeatures} from "./features";
import {predictSynergy} from "./inference";
import {PLAYER_SKILLS} from "@/lib/data/services/connected-players";
import {findDistrictBySlugOrName,SPORT_POSITIONS_BY_SPORT} from "@/lib/data/bangladesh-locations";
import type {PlayerSynergyFeatureVector} from "@/lib/data/contracts";

export const RECOMMENDATION_MODEL="player-synergy-rf-prototype-1.0.0";
export const RECOMMENDATION_LIMIT=10;
export type RecommendationPreferences={sport:"football"|"cricket"|"badminton";position:string;skill:string;district:string;style:string};
export type RecommendedPlayer={username:string;displayName:string;skillLevel:string;preferredDistrict:string|null;score:number;skillGap:number;availabilityOverlap:number;avatarUrl?:string|null;ratingAverage?:number|null;ratingCount?:number|null};
export class RecommendationError extends Error{constructor(public code:"invalid"|"profile_incomplete"|"denied"|"database"|"setup_required"|"model"){super(code);}}
export function validRecommendationPreferences(value:unknown):value is RecommendationPreferences{
 if(!value||typeof value!=="object"||Array.isArray(value))return false;
 const v=value as RecommendationPreferences;
 return Object.keys(v).sort().join(",")==="district,position,skill,sport,style"&&["football","cricket","badminton"].includes(v.sport)&&typeof v.position==="string"&&(!v.position||SPORT_POSITIONS_BY_SPORT[v.sport].some(p=>p.key===v.position))&&typeof v.skill==="string"&&(!v.skill||PLAYER_SKILLS.some(s=>s===v.skill))&&typeof v.district==="string"&&(!v.district||findDistrictBySlugOrName(v.district)?.slug===v.district)&&["","attacking","balanced","defensive","strategic","supportive"].includes(v.style);
}
export async function recommendPlayers(client:SupabaseClient,viewerUsername:string,preferences:RecommendationPreferences){
 if(!validRecommendationPreferences(preferences))throw new RecommendationError("invalid");
 const top:RecommendedPlayer[]=[],seen=new Set<string>(),predictions=new Map<string,Promise<{score:number;modelVersion:string}>>();
 let after:string|null=null,candidateCount=0;
 while(true){
  const response:{data:unknown;error:{code:string;hint?:string|null}|null}=await client.rpc("list_player_recommendation_inputs",{p_after:after,p_sport:preferences.sport,p_position:preferences.position||null,p_skill:preferences.skill||null,p_district:preferences.district||null,p_style:preferences.style||null,p_limit:51});
  const {data,error}=response;
  if(error)throw new RecommendationError(["PGRST202","42883"].includes(error.code)?"setup_required":error.code==="22023"?(error.hint==="invalid"?"invalid":"profile_incomplete"):error.code==="42501"?"denied":"database");
  if(!Array.isArray(data)||data.length>51)throw new RecommendationError("database");
  if(!data.length)break;
  for(let offset=0;offset<data.length;offset+=16){
   const batch=await Promise.all(data.slice(offset,offset+16).map(async row=>{
    if(typeof row?.username!=="string"||row.username===viewerUsername||seen.has(row.username)||typeof row.display_name!=="string"||!PLAYER_SKILLS.includes(row.skill_level)||!(row.preferred_district===null||typeof row.preferred_district==="string")||!isValidSynergyFeatures(row.features)||row.features.sport!==preferences.sport)throw new RecommendationError("database");
    seen.add(row.username);
    const features:PlayerSynergyFeatureVector=row.features,key=JSON.stringify(features);
    let prediction=predictions.get(key);
    if(!prediction){prediction=predictSynergy(features);predictions.set(key,prediction);}
    let result;try{result=await prediction;}catch{throw new RecommendationError("model");}
    if(result.modelVersion!==RECOMMENDATION_MODEL)throw new RecommendationError("model");
    return {username:row.username as string,displayName:row.display_name as string,skillLevel:row.skill_level as string,preferredDistrict:row.preferred_district as string|null,score:result.score,skillGap:features.skill_gap,availabilityOverlap:features.availability_overlap_ratio};
   }));
   candidateCount+=batch.length;top.push(...batch);top.sort((a,b)=>b.score-a.score||(a.username<b.username?-1:a.username>b.username?1:0));top.splice(RECOMMENDATION_LIMIT);
  }
  if(data.length<51)break;
  const next:string=data.at(-1).username;if(after!==null&&next<=after)throw new RecommendationError("database");after=next;
 }
 return {players:top,candidateCount,modelVersion:RECOMMENDATION_MODEL};
}
