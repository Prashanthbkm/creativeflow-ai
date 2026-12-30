// Production security test using only temporary credentials. No fal calls.
import {spawn} from "node:child_process";
import assert from "node:assert/strict";
import {setTimeout as delay} from "node:timers/promises";
import {createServer} from "node:net";
import {randomBytes} from "node:crypto";
const probe=createServer();
await new Promise(resolve=>probe.listen(0,"127.0.0.1",resolve));
const port=probe.address().port;
await new Promise(resolve=>probe.close(resolve));
const server=spawn(process.execPath,["node_modules/next/dist/bin/next","start","--hostname","127.0.0.1","--port",String(port)],{
  env:{...process.env,WORKSPACE_MODE:"local",FAL_KEY:"",MAX_GENERATIONS:"10",ENABLE_IMAGE_GENERATION:"false",AGENT_MODE:"off",FAL_AGENT_SCOPE_CONFIRMED:"false",EVALUATOR_USERNAME:"test-only",EVALUATOR_PASSWORD:"test-only-password",EVALUATOR_SESSION_SECRET:randomBytes(32).toString("hex"),NEXT_TELEMETRY_DISABLED:"1"},
  stdio:"inherit"
});
const base="http://127.0.0.1:"+port;
try {
  let up=false;
  for(let i=0;i<50;i++){try{await fetch(base+"/login");up=true;break;}catch{await delay(200);}}
  assert.ok(up,"server started");
  const redirect=await fetch(base,{redirect:"manual"});
  assert.equal(redirect.status,307);
  assert.ok(redirect.headers.get("location").endsWith("/login"));
  assert.match(await (await fetch(base+"/login")).text(),/Sign in/);
  for(const path of ["/api/config","/api/generate","/api/agent","/api/agent/stream","/api/auth/logout","/api/billing/checkout","/api/workspace","/api/billing/ledger"]){
    assert.equal((await fetch(base+path,{method:["/api/config","/api/billing/ledger"].includes(path)?"GET":"POST"})).status,401,path);
  }
  const login=async(password,extra={})=>fetch(base+"/api/auth/login",{
    method:"POST",headers:{"Content-Type":"application/json",...extra},body:JSON.stringify({username:"test-only",password})
  });
  assert.equal((await login("wrong")).status,401);
  assert.equal((await login("test-only-password",{Origin:"https://example.invalid"})).status,403);
  const valid=await login("test-only-password");
  assert.equal(valid.status,200);
  const setCookie=valid.headers.get("set-cookie");
  assert.match(setCookie,/HttpOnly/i);
  assert.match(setCookie,/SameSite=lax/i);
  const auth={Cookie:setCookie.split(";")[0]};
  const html=await fetch(base,{headers:auth});
  assert.equal(html.status,200);
  assert.match(await html.text(),/Imagine freely/);
  const config=await fetch(base+"/api/config",{headers:auth});
  assert.deepEqual(await config.json(),{imageEnabled:false,agentEnabled:false,previewOnly:false,allowance:{limit:10,used:0,remaining:10,configured:true,scope:"server-instance"},cloud:false,account:"Evaluator",billingEnabled:false});
  const tampered={Cookie:auth.Cookie+"a"};
  assert.equal((await fetch(base+"/api/config",{headers:tampered})).status,401);
  for(const path of ["/api/generate","/api/agent","/api/agent/stream"]){
    assert.equal((await fetch(base+path,{method:"POST",headers:auth})).status,503,path);
  }
  assert.equal((await fetch(base+"/api/generate",{method:"POST",headers:{...auth,Origin:"https://example.invalid"}})).status,403);
  assert.equal((await fetch(base+"/api/billing/checkout",{method:"POST",headers:auth})).status,503);
  assert.equal((await fetch(base+"/api/billing/webhook",{method:"POST"})).status,503);
  const logout=await fetch(base+"/api/auth/logout",{method:"POST",headers:auth});
  assert.equal(logout.status,200);
  assert.match(logout.headers.get("set-cookie"),/Max-Age=0/);
  console.log("Production smoke test passed: login, protected routes, tamper rejection, logout, disabled live modes. No fal calls.");
}finally{server.kill();}
