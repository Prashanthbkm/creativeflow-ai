import "server-only";
import Stripe from "stripe";
import {cloudMode,cloudReady} from "./cloud";
export function billingEnabled() {
  return cloudMode()&&cloudReady()&&process.env.STRIPE_SECRET_KEY?.startsWith("sk_test_")===true&&process.env.STRIPE_WEBHOOK_SECRET?.startsWith("whsec_")===true;
}
export function stripe() {
  if(!billingEnabled())throw new Error("Stripe test checkout unavailable.");
  return new Stripe(process.env.STRIPE_SECRET_KEY!);
}
