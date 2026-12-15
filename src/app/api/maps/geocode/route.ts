import {NextResponse} from "next/server";
import {requireApiAccount} from "@/lib/auth/api-account";
import {isValidCoordinates} from "@/components/map/types";
const cache=new Map<string,{expires:number;candidates:unknown[]}>();
let lastRequest=0;
// Optional human-review suggestions only. Results can never authorize a facility pin.
export async function GET(request:Request){
 const denied=await requireApiAccount();if(denied)return denied;
 const params=new URL(request.url).searchParams,address=params.get("address")?.trim();
 const point={lat:params.has("lat")?Number(params.get("lat")):NaN,lng:params.has("lng")?Number(params.get("lng")):NaN};
 if(!(address&&address.length>=2&&address.length<=300)&&!isValidCoordinates(point))return NextResponse.json({error:"Provide an address (2–300 characters) or valid coordinates."},{status:400});
 const base={configured:true,provider:"Photon",verified:false,result:null};
 // No background geocoding, autocomplete or bulk requests; an explicit review request is required.
 if(params.get("review")!=="1")return NextResponse.json({...base,message:"Only stored verified coordinates may locate a facility. Geocoding suggestions require manual review."});
 const url=new URL(address?"https://photon.komoot.io/api/":"https://photon.komoot.io/reverse");
 if(address){url.searchParams.set("q",address);url.searchParams.set("limit","3");}else{url.searchParams.set("lat",String(point.lat));url.searchParams.set("lon",String(point.lng));}
 const key=url.href,now=Date.now(),hit=cache.get(key);
 if(hit&&hit.expires>now)return NextResponse.json({...base,candidates:hit.candidates});
 if(now-lastRequest<1000)return NextResponse.json({error:"Geocoding request limit; retry later."},{status:429,headers:{"Retry-After":"1"}});
 lastRequest=now;
 try{
  const response=await fetch(url,{headers:{"User-Agent":"PlayFinder-AI/1.0 (staging facility location review)",Accept:"application/json"},signal:AbortSignal.timeout(5000),redirect:"error"});
  if(!response.ok)throw new Error();
  const data=await response.json();if(!Array.isArray(data.features))throw new Error();
  const candidates=data.features.slice(0,3).flatMap((f:{geometry?:{coordinates?:number[]};properties?:{name?:string;city?:string;country?:string;osm_id?:number;osm_type?:string}})=>{
   const coordinates={lat:f.geometry?.coordinates?.[1]??NaN,lng:f.geometry?.coordinates?.[0]??NaN};
   return isValidCoordinates(coordinates)?[{coordinates,name:f.properties?.name,city:f.properties?.city,country:f.properties?.country,osmId:f.properties?.osm_id,osmType:f.properties?.osm_type}]:[];
  });
  if(cache.size>=256)cache.delete(cache.keys().next().value!);cache.set(key,{expires:now+86400000,candidates});
  return NextResponse.json({...base,candidates});
 }catch{return NextResponse.json({...base,error:"Geocoding temporarily unavailable."},{status:503});}
}
