import { NextResponse } from "next/server";
import { studioConfig,fail } from "@/lib/server-config";
import { authorize,liveAccess } from "@/lib/cloud";
import { allowance } from "@/lib/credits";
import {billingEnabled} from "@/lib/stripe-server";
export async function GET(request: Request) {
 const user=await authorize(request);if(user instanceof NextResponse)return user;
 try{const live=liveAccess(user),cfg=studioConfig();return NextResponse.json({imageEnabled:live&&cfg.imageEnabled,agentEnabled:live&&cfg.agentEnabled,previewOnly:!live,allowance:await allowance(user),cloud:user.cloud,account:user.name,billingEnabled:live&&billingEnabled()},{headers:{"Cache-Control":"no-store"}});}
 catch{return fail("Credit database unavailable. Check cloud setup.",503);}
}
