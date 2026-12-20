import {NextResponse} from "next/server";
import {getAccountSession} from "@/lib/auth/account-session";
import {createSupabaseServerClient} from "@/lib/supabase/server";
import {getAvatarUrls} from "@/lib/auth/avatars";
import {getPlayerRatingSummaries} from "@/lib/data/services/player-activity";
import {recommendPlayers,RecommendationError,validRecommendationPreferences} from "@/lib/ai/recommendations";
export const maxDuration=300;
export async function POST(request:Request){
 const session=await getAccountSession();
 if(!session.isAuthenticated||session.isMockSession)return NextResponse.json({error:"Authentication required"},{status:401});
 if(session.role!=="player"||!session.username)return NextResponse.json({error:"Player required"},{status:403});
 let input:unknown;try{input=await request.json();}catch{return NextResponse.json({error:"invalid"},{status:400});}
 if(!validRecommendationPreferences(input))return NextResponse.json({error:"invalid"},{status:400});
 const client=await createSupabaseServerClient();if(!client)return NextResponse.json({error:"database"},{status:503});
 try{
  const result=await recommendPlayers(client,session.username,input);
  const usernames=result.players.map(player=>player.username);
  const [avatars,ratings]=await Promise.all([getAvatarUrls(usernames,client),getPlayerRatingSummaries(usernames,client)]);
  return NextResponse.json({...result,players:result.players.map(player=>({...player,avatarUrl:avatars.get(player.username)??null,ratingAverage:ratings.get(player.username)?.average??null,ratingCount:ratings.get(player.username)?.count??null}))},{headers:{"Cache-Control":"private, no-store"}});
 }
 catch(error){const code=error instanceof RecommendationError?error.code:"database";return NextResponse.json({error:code},{status:code==="profile_incomplete"||code==="invalid"?422:code==="denied"?403:503});}
}
