import {authorizeLive,publicOrigin} from "@/lib/cloud";
import {stripe,billingEnabled} from "@/lib/stripe-server";
import {PACKS,isPack} from "@/lib/billing-packs";
import {NextResponse} from "next/server";
export async function POST(request:Request){
 const user=await authorizeLive(request);if(user instanceof NextResponse)return user;
 if(!user.cloud||!billingEnabled())return NextResponse.json({error:"Test checkout is not configured."},{status:503});
 try{
  const {pack}=await request.json();
  if(!isPack(pack))return NextResponse.json({error:"Invalid pack."},{status:400});
  const item=PACKS[pack],origin=publicOrigin(request);
  const session=await stripe().checkout.sessions.create({
   mode:"payment",
   line_items:[{price_data:{currency:"inr",unit_amount:item.amount,product_data:{name:item.label+" – "+item.credits+" test credits"}},quantity:1}],
   client_reference_id:user.id,metadata:{user_id:user.id,pack},
   success_url:origin+"/?checkout=success",cancel_url:origin+"/?checkout=cancelled"
  });
  if(session.livemode||!session.url)throw new Error();
  return NextResponse.json({url:session.url});
 }catch{return NextResponse.json({error:"Unable to open test checkout."},{status:502});}
}
