import {stripe,billingEnabled} from "@/lib/stripe-server";
import {db,uuid} from "@/lib/cloud";
import {PACKS,validatePaidPack} from "@/lib/billing-packs";
import {NextResponse} from "next/server";
export async function POST(request:Request){
 if(!billingEnabled())return new Response("Disabled",{status:503});
 const signature=request.headers.get("stripe-signature");
 if(!signature)return new Response("Missing signature",{status:400});
 let event;
 try{event=stripe().webhooks.constructEvent(await request.text(),signature,process.env.STRIPE_WEBHOOK_SECRET!);}
 catch{return new Response("Invalid signature",{status:400});}
 if(event.livemode)return new Response("Live events are not supported",{status:400});
 if(event.type==="checkout.session.completed"||event.type==="checkout.session.async_payment_succeeded"){
   const session=event.data.object;
   if(session.payment_status!=="paid")return NextResponse.json({received:true});
   const pack=validatePaidPack(session),user=session.metadata?.user_id;
   if(!pack||!uuid(user)||session.client_reference_id!==user)return new Response("Unrecognized session",{status:400});
   const {error}=await db().rpc("cf_credit_payment",{p_user:user,p_session:session.id,p_pack:pack,p_amount:PACKS[pack].amount,p_credits:PACKS[pack].credits});
   if(error)return new Response("Retry fulfillment",{status:500});
 }
 return NextResponse.json({received:true});
}
