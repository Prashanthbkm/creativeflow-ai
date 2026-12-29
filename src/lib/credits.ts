import "server-only";
import {db,type Identity} from "./cloud";
import {getRequestAllowance,reserveGeneration,releaseGeneration} from "./rate-limit";
export const costs = {agent:1,approve:1,clarify:1,image:1,edit:1} as const;
export async function reserve(user:Identity, reason:keyof typeof costs) {
  if (!user.cloud) return reserveGeneration();
  const cap=Number(process.env.MAX_GENERATIONS || "10");
  const {data,error}=await db().rpc("cf_reserve",{p_user:user.id,p_cap:Number.isSafeInteger(cap)?cap:0,p_cost:costs[reason],p_reason:reason});
  if(error) throw new Error("Credit database unavailable.");
  return data as {allowed:boolean;remaining?:number;error?:string};
}
export function release(user:Identity) {if(!user.cloud) releaseGeneration();}
export async function allowance(user:Identity) {
  if(!user.cloud) return getRequestAllowance();
  const client=db();
  const [wallet,budget]=await Promise.all([client.rpc("cf_init_wallet",{p_user:user.id}),client.from("cf_budget").select("attempts").eq("id",1).single()]);
  if(wallet.error||budget.error) throw new Error("Credit database unavailable.");
  const cap=Number(process.env.MAX_GENERATIONS || "10");
  const configured=Number.isSafeInteger(cap)&&cap>0;
  return {limit:configured?cap:0,remaining:Number(wallet.data),used:budget.data.attempts,configured,scope:"cloud" as const,globalRemaining:configured?Math.max(0,cap-budget.data.attempts):0};
}
export async function ownsProvider(user:Identity,kind:"response"|"conversation",id:string) {
  if(!user.cloud) return true;
  const {data,error}=await db().from("cf_provider_ids").select("user_id").eq("kind",kind).eq("provider_id",id).maybeSingle();
  if(error) throw error;
  return data?.user_id===user.id;
}
export async function rememberProvider(user:Identity,kind:"response"|"conversation",id?:string) {
  if(!user.cloud||!id)return;
  const {error}=await db().from("cf_provider_ids").upsert({kind,provider_id:id,user_id:user.id},{onConflict:"kind,provider_id",ignoreDuplicates:true});
  if(error||!await ownsProvider(user,kind,id))throw new Error("Unable to register Agent task ownership.");
}
