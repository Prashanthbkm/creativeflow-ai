export const PACKS = {
  starter:{label:"Starter",amount:19900,credits:100},
  pro:{label:"Pro",amount:49900,credits:300},
} as const;
export type Pack = keyof typeof PACKS;
export function isPack(value:unknown):value is Pack {return value==="starter"||value==="pro";}
export function validatePaidPack(session:{livemode:boolean;payment_status?:string;currency?:string|null;amount_total?:number|null;metadata?:Record<string,string>|null}) {
  const pack=session.metadata?.pack;
  return !session.livemode&&session.payment_status==="paid"&&session.currency==="inr"&&isPack(pack)&&session.amount_total===PACKS[pack].amount ? pack : null;
}
