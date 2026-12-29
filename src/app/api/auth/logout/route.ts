import {NextResponse} from "next/server";
import {SESSION_COOKIE,sessionCookieOptions,sameOrigin} from "@/lib/auth";
import {authorize,authClient,cloudMode,cloudReady} from "@/lib/cloud";
export async function POST(request:Request){
 if(!sameOrigin(request))return NextResponse.json({error:"Invalid origin."},{status:403});
 const user=await authorize(request);if(user instanceof NextResponse)return user;
 if(cloudMode()&&cloudReady())await(await authClient()).auth.signOut({scope:"local"});
 const response=NextResponse.json({success:true},{headers:{"Cache-Control":"no-store"}});
 response.cookies.set(SESSION_COOKIE,"",{...sessionCookieOptions(request),maxAge:0});return response;
}
