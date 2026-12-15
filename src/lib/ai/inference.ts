import type {PlayerSynergyFeatureVector} from "@/lib/data/contracts";
export class InferenceError extends Error{constructor(public code:string){super("Model inference unavailable");}}
export async function predictSynergy(features:PlayerSynergyFeatureVector){
 const endpoint=process.env.PLAYER_SYNERGY_API_URL,key=process.env.PLAYER_SYNERGY_API_KEY;
 if(!endpoint)throw new InferenceError("configuration");
 let code="configuration";
 try{
  const base=new URL(endpoint),local=["localhost","127.0.0.1","[::1]"].includes(base.hostname);
  if(!((local&&base.protocol==="http:")||(base.protocol==="https:"&&key))||base.username||base.password||base.search||base.hash)throw new Error();
  code="network";
  const response=await fetch(`${base.href.replace(/\/$/,"")}/predict`,{method:"POST",headers:{"Content-Type":"application/json",...(key?{"X-API-Key":key}:{})},body:JSON.stringify(features),redirect:"error",signal:AbortSignal.timeout(25000)});
  code=response.status===401||response.status===403?"configuration":"model_unavailable";
  if(!response.ok)throw new Error();
  code="invalid_response";
  const value=await response.json();
  if(!Number.isInteger(value?.compatibility_score)||value.compatibility_score<0||value.compatibility_score>100||typeof value.model_version!=="string"||!/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,79}$/.test(value.model_version))throw new Error();
  return {score:value.compatibility_score as number,modelVersion:value.model_version as string};
 }catch{throw new InferenceError(code);}
}
