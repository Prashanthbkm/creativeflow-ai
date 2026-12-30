"use client";
import {useState,useEffect} from "react";
import {PACKS} from "@/lib/billing-packs";
import {Wallet,RefreshCcw} from "lucide-react";
export default function BillingPanel({balance,globalRemaining,enabled,previewOnly,onRefresh}:{balance:number;globalRemaining?:number;enabled:boolean;previewOnly?:boolean;onRefresh:()=>void}){
 const [busy,setBusy]=useState(""),[notice,setNotice]=useState("");
 const [entries,setEntries]=useState<{id:number;delta:number;reason:string;created_at:string}[]>([]);
 const [ledgerError,setLedgerError]=useState(false);
 const [refresh,setRefresh]=useState(0);
 useEffect(()=>{let active=true;fetch("/api/billing/ledger",{cache:"no-store"}).then(async r=>{if(!r.ok)throw new Error();return r.json();}).then(d=>{if(active){setEntries(d.entries);setLedgerError(false);}}).catch(()=>{if(active)setLedgerError(true);});return()=>{active=false;};},[balance,refresh]);
 async function checkout(pack:string){setBusy(pack);setNotice("");try{const r=await fetch("/api/billing/checkout",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({pack})});const d=await r.json();if(!r.ok||typeof d.url!=="string")throw new Error(d.error||"Checkout failed.");window.location.assign(d.url);}catch(e){setNotice(e instanceof Error?e.message:"Checkout failed.");setBusy("");}}
 return <section className="gallery-area reveal"><div className="gallery-heading"><h1>Credit wallet</h1><p>One credit per generation, new Agent request or paid-work continuation. Rejection and observation do not use credits.</p></div>
 <div className="cf-wallet-hero"><Wallet size={28}/><div><small>Available test credits</small><strong>{balance}</strong></div><button className="mini-button" onClick={()=>{onRefresh();setRefresh(n=>n+1);}}><RefreshCcw size={15}/> Refresh</button></div>
 <p className="cf-billing-notice">Test mode only · No real payment or subscription. {globalRemaining!==undefined?"Shared evaluation budget: "+globalRemaining+" attempts remaining. Test purchases do not increase this limit.":""}</p>
 <div className="cf-pack-grid">{Object.entries(PACKS).map(([key,pack])=><article className="skill-card cf-pack" key={key}><h3>{pack.label}</h3><strong>₹{pack.amount/100}</strong><p>{pack.credits} test credits · one-time payment simulation</p><button className="gold-button cf-panel-action" disabled={!enabled||!!busy} onClick={()=>checkout(key)}>{busy===key?"Opening checkout…":"Buy test credits"}</button></article>)}</div>
 {!enabled&&<p className="error-banner">{previewOnly?"Test checkout and live generation are reserved for evaluation accounts.":"Stripe test checkout is not configured. The wallet and generation limit still work."}</p>}{notice&&<p className="error-banner" role="alert">{notice}</p>}
 <h2 className="skill-section-label">Recent credit activity</h2>
 {ledgerError?<p className="cf-billing-notice">Credit history unavailable. Refresh to retry.</p>:entries.length?<div className="cf-ledger">{entries.map(entry=><div key={entry.id}><div><strong>{({welcome:"Welcome credits",image:"Image creation",edit:"Image editing",agent:"Agent request",approve:"Generation approval",clarify:"Clarification",stripe_test:"Stripe test top-up"} as Record<string,string>)[entry.reason]||entry.reason}</strong><small>{new Date(entry.created_at).toLocaleString()}</small></div><span className={entry.delta>0?"positive":""}>{entry.delta>0?"+":""}{entry.delta}</span></div>)}</div>:<p className="cf-billing-notice">No activity yet.</p>}
 </section>;
}
