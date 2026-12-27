import { NextResponse } from "next/server";
import { studioConfig, guard } from "@/lib/server-config";
import { getRequestAllowance } from "@/lib/rate-limit";
export async function GET(request: Request) {
  return guard(request) ?? NextResponse.json({...studioConfig(), allowance: getRequestAllowance()}, {headers: {"Cache-Control": "no-store"}});
}
