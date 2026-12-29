import { NextResponse } from "next/server";
import { studioConfig,fail } from "@/lib/server-config";
import { authorize } from "@/lib/cloud";
import { allowance } from "@/lib/credits";
import {billingEnabled} from "@/lib/stripe-server";
export async function GET(request: Request) {
 const user=await authorize(request);if(user instanceof NextResponse)return user;
 try{return NextResponse.json({...studioConfig(),allowance:await allowance(user),cloud:user.cloud,account:user.name,billingEnabled:billingEnabled()},{headers:{"Cache-Control":"no-store"}});}
 catch{return fail("Credit database unavailable. Check cloud setup.",503);}
}
