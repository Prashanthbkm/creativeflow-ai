import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import Stripe from "stripe";
import {PGlite} from "@electric-sql/pglite";
import {PACKS,validatePaidPack} from "../src/lib/billing-packs";
import {brandPrompt,buildBrief,photographicPrompt,validateBrand} from "../src/lib/creative-brief";
import {isReferenceUrl} from "../src/lib/policy";
import {isVerifiedGoogleAccount,hasLiveAccess} from "../src/lib/account-policy";

test("public verified Google sign-in is independent of live generation entitlement",()=>{
  const visitor={email:"visitor@example.com",email_confirmed_at:"2026-12-30",app_metadata:{provider:"google"}};
  assert.equal(isVerifiedGoogleAccount(visitor),true);
  assert.equal(isVerifiedGoogleAccount({...visitor,email_confirmed_at:undefined}),false);
  assert.equal(isVerifiedGoogleAccount({...visitor,app_metadata:{provider:"email"}}),false);
  assert.equal(hasLiveAccess({evaluator:false,name:visitor.email},"owner@example.com"),false);
  assert.equal(hasLiveAccess({evaluator:false,name:"OWNER@example.com"},"owner@example.com"),true);
  assert.equal(hasLiveAccess({evaluator:false,name:"visitor@example.com"},""),false);
  assert.equal(hasLiveAccess({evaluator:true,name:"Evaluator"},""),true);
});


test("only paid test sessions with the exact server pack amount qualify",()=>{
  const valid={livemode:false,payment_status:"paid",currency:"inr",amount_total:PACKS.starter.amount,metadata:{pack:"starter"}};
  assert.equal(validatePaidPack(valid),"starter");
  for(const invalid of [{livemode:true},{payment_status:"unpaid"},{currency:"usd"},{amount_total:1},{metadata:{pack:"free"}}])assert.equal(validatePaidPack({...valid,...invalid}),null);
});
test("cloud media references are exact UUID routes or approved fal URLs",()=>{
  const valid="/api/media/12345678-1234-1234-1234-123456789abc";
  assert.equal(isReferenceUrl(valid),true);
  assert.equal(isReferenceUrl("https://v3.fal.media/foo.jpeg"),true);
  for(const bad of [valid+"?x=1",valid+"/../secret","//127.0.0.1","/api/media/../../config","https://example.com/image"])assert.equal(isReferenceUrl(bad),false);
});
test("creative brief replaces placeholders, retains constraints and adds photography direction only when selected",()=>{
  const brief={subject:"coffee cup",audience:"designers",placement:"website hero",light:"window light",details:"preserve logo"};
  const result=buildBrief("Photograph [product]",brief,true);
  assert.match(result,/Photograph coffee cup/);assert.match(result,/preserve logo/);assert.match(result,/plausible shadows/);
  assert.doesNotMatch(buildBrief("Photograph [product]",brief,false),/plausible shadows/);
  assert.match(photographicPrompt("Product","Photorealistic"),/Photography direction/);
  assert.equal(photographicPrompt("Anime","Anime"),"Anime");
  const brand=validateBrand({name:"Ember",palette:"Black",audience:"Coffee fans",tone:"Premium"});
  assert.match(brandPrompt("Create",brand),/Ember/);assert.throws(()=>validateBrand({name:5}));
});
test("actual Postgres schema: welcome, atomic debit, isolation, idempotent test payments and shared cap",async()=>{
  const db=new PGlite();
  const user="11111111-1111-4111-8111-111111111111";
  const other="22222222-2222-4222-8222-222222222222";
  try{
    // Minimal local Supabase role/bucket fixture; no remote credentials or calls.
    await db.exec("create role anon; create role authenticated; create role service_role bypassrls; create schema storage; create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);");
    const schema=await readFile(new URL("../supabase/schema.sql",import.meta.url),"utf8");
    await db.exec(schema);await db.exec(schema); // migration rerunnable
    async function init(id:string){return (await db.query<{balance:number}>("select cf_init_wallet($1) as balance",[id])).rows[0].balance;}
    async function reserve(id:string,cap:number){return (await db.query<{result:{allowed:boolean;remaining?:number;error?:string}}>("select cf_reserve($1,$2,1,'image') as result",[id,cap])).rows[0].result;}
    async function pay(id:string,session:string){return (await db.query<{credited:boolean}>("select cf_credit_payment($1,$2,'starter',19900,100) as credited",[id,session])).rows[0].credited;}
    assert.equal(await init(user),5);assert.equal(await init(user),5);
    assert.equal(await init(other),5);
    const attempts=await Promise.all(Array.from({length:6},()=>reserve(user,20)));
    assert.equal(attempts.filter(x=>x.allowed).length,5);
    assert.equal(await init(user),0);assert.equal(await init(other),5);
    assert.equal(await pay(user,"cs_test_unique"),true);assert.equal(await pay(user,"cs_test_unique"),false);
    assert.equal(await init(user),100);
    assert.equal((await reserve(user,5)).allowed,false);
    assert.equal(await init(user),100);
    assert.equal((await reserve(other,6)).allowed,true);
    assert.equal(await init(other),4);
    assert.equal((await reserve(user,6)).allowed,false);
    await assert.rejects(db.query("select cf_credit_payment($1,'invalid','starter',1,100)",[user]));
    const records=await db.query<{count:number}>("select count(*)::int as count from cf_payments");
    assert.equal(records.rows[0].count,1);
    await db.exec("set role authenticated");
    await assert.rejects(db.query("select * from public.cf_wallets"));
    await assert.rejects(db.query("select public.cf_credit_payment($1,'hack','starter',19900,100)",[user]));
    await db.exec("reset role");
    const bucket=await db.query<{public:boolean}>("select public from storage.buckets where id='creativeflow-private'");
    assert.equal(bucket.rows[0].public,false);
  }finally{await db.close();}
});

test("Stripe webhook signature rejects tampered body and wrong signing secret",()=>{
 const stripe=new Stripe("sk_test_placeholder");
 const payload=JSON.stringify({id:"evt_test",type:"checkout.session.completed",livemode:false,data:{object:{id:"cs_test"}}});
 const secret="whsec_test_fixture";
 const header=stripe.webhooks.generateTestHeaderString({payload,secret});
 assert.equal(stripe.webhooks.constructEvent(payload,header,secret).id,"evt_test");
 assert.throws(()=>stripe.webhooks.constructEvent(payload+" ",header,secret));
 assert.throws(()=>stripe.webhooks.constructEvent(payload,header,"whsec_wrong"));
});
