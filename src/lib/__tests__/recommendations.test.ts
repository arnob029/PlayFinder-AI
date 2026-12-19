import {beforeEach,describe,expect,it,vi} from "vitest";
import type {SupabaseClient} from "@supabase/supabase-js";
import {recommendPlayers,validRecommendationPreferences,RECOMMENDATION_MODEL} from "@/lib/ai/recommendations";
import {POST} from "@/app/api/ai/recommendations/route";
const {predict,rpc,session,connect}=vi.hoisted(()=>({predict:vi.fn(),rpc:vi.fn(),session:vi.fn(),connect:vi.fn()}));
vi.mock("@/lib/ai/inference",()=>({predictSynergy:predict}));
vi.mock("@/lib/auth/account-session",()=>({getAccountSession:session}));
vi.mock("@/lib/supabase/server",()=>({createSupabaseServerClient:connect}));
const client={rpc} as unknown as SupabaseClient;
const preferences={sport:"football" as const,position:"",skill:"",district:"",style:""};
const features={sport:"football",position_pair:"defender__forward",skill_gap:1,experience_gap_years:2,availability_overlap_ratio:.5,distance_km:6.5,previous_shared_matches:0,prior_teamwork_rating:null,average_reliability_score:.9,playing_style_pair:"balanced__balanced"};
const candidate=(n:number)=>({username:`synthetic_${String(n).padStart(3,"0")}`,display_name:`Synthetic local test ${n}`,skill_level:"intermediate",preferred_district:"Dhaka",features:{...features,experience_gap_years:n%50}});
beforeEach(()=>{vi.resetAllMocks();rpc.mockResolvedValue({data:[],error:null});connect.mockResolvedValue(client);session.mockResolvedValue({isAuthenticated:true,isMockSession:false,role:"player",username:"self"});predict.mockImplementation(async f=>({score:Math.round(f.experience_gap_years),modelVersion:RECOMMENDATION_MODEL}));});
describe("real candidate recommendation pipeline",()=>{
 it("validates exact supported preferences and rejects injected profile/features",()=>{
  expect(validRecommendationPreferences(preferences)).toBe(true);
  for(const bad of [{...preferences,sport:"tennis"},{...preferences,position:"batter"},{...preferences,email:"private"},{...preferences,style:"competitive"},{...preferences,district:"invented"}])expect(validRecommendationPreferences(bad)).toBe(false);
 });
 it("scores every page and returns the actual top ten descending, including late candidates",async()=>{
  rpc.mockResolvedValueOnce({data:Array.from({length:51},(_,n)=>candidate(n)),error:null}).mockResolvedValueOnce({data:[candidate(51),candidate(52),{...candidate(53),features:{...features,experience_gap_years:50}}],error:null});
  const result=await recommendPlayers(client,"self",preferences);
  expect(result.candidateCount).toBe(54);expect(result.players.map(p=>p.score)).toEqual([50,49,48,47,46,45,44,43,42,41]);expect(result.players[0].username).toBe(candidate(53).username);
  expect(rpc).toHaveBeenLastCalledWith("list_player_recommendation_inputs",expect.objectContaining({p_after:candidate(50).username,p_limit:51}));
 });
 it("returns every eligible player when fewer than ten exist, without duplicates",async()=>{
  rpc.mockResolvedValue({data:[candidate(1),candidate(2),candidate(3)],error:null});
  const result=await recommendPlayers(client,"self",preferences);
  expect(result.players).toHaveLength(3);expect(new Set(result.players.map(p=>p.username)).size).toBe(3);
 });
 it("preserves real public identities and strips accidental PII projections",async()=>{
  rpc.mockResolvedValue({data:[{...candidate(1),email:"private@example.test",phone:"private"}],error:null});
  const result=await recommendPlayers(client,"self",preferences);expect(result.players).toHaveLength(1);expect(result.players[0].username).toBe(candidate(1).username);expect(JSON.stringify(result)).not.toMatch(/private|email|phone/);
  expect(predict).toHaveBeenCalledWith(candidate(1).features);
 });
 it("handles zero candidates without inventing scores or calling inference",async()=>{
  expect((await recommendPlayers(client,"self",preferences)).players).toEqual([]);expect(predict).not.toHaveBeenCalled();
 });
 it("rejects self, duplicate and malformed candidate records",async()=>{
  for(const data of [[{...candidate(1),username:"self"}],[candidate(1),candidate(1)],[{...candidate(1),features:{...features,email:"private"}}]]){rpc.mockResolvedValue({data,error:null});await expect(recommendPlayers(client,"self",preferences)).rejects.toMatchObject({code:"database"});}
 });
 it("fails honestly on missing RPC, incomplete profile and Supabase failure",async()=>{
  for(const [code,result,hint] of [["PGRST202","setup_required"],["22023","profile_incomplete"],["22023","profile_incomplete","profile_incomplete"],["22023","invalid","invalid"],["42501","denied"],["08006","database"]]){rpc.mockResolvedValue({error:{code,hint}});await expect(recommendPlayers(client,"self",preferences)).rejects.toMatchObject({code:result});}
 });
 it("never presents a partial Top 10 after a model failure or wrong model",async()=>{
  rpc.mockResolvedValue({data:[candidate(1)],error:null});predict.mockRejectedValueOnce(new Error());await expect(recommendPlayers(client,"self",preferences)).rejects.toMatchObject({code:"model"});
  predict.mockResolvedValue({score:80,modelVersion:"wrong"});await expect(recommendPlayers(client,"self",preferences)).rejects.toMatchObject({code:"model"});
 });
 it("reuses identical feature predictions while preserving separate identities",async()=>{
  rpc.mockResolvedValue({data:[candidate(1),{...candidate(2),features:candidate(1).features}],error:null});expect((await recommendPlayers(client,"self",preferences)).players).toHaveLength(2);expect(predict).toHaveBeenCalledTimes(1);
 });
 it("denies guests, mock accounts, Owners and Super Admins before data access",async()=>{
  for(const value of [{isAuthenticated:false},{isAuthenticated:true,isMockSession:true},{isAuthenticated:true,role:"owner"},{isAuthenticated:true,role:"super_admin"}]){session.mockResolvedValue(value);expect([401,403]).toContain((await POST(new Request("http://localhost/api/ai/recommendations",{method:"POST",body:JSON.stringify(preferences)}))).status);}
  expect(rpc).not.toHaveBeenCalled();
 });
 it("returns an authenticated empty result through the gateway",async()=>{
  const result=await POST(new Request("http://localhost/api/ai/recommendations",{method:"POST",body:JSON.stringify(preferences)}));expect(result.status).toBe(200);expect(await result.json()).toMatchObject({players:[],candidateCount:0,modelVersion:RECOMMENDATION_MODEL});
 });
});
