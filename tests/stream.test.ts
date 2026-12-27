import test from "node:test";
import assert from "node:assert/strict";
import { streamAgent } from "../src/lib/stream-client";
import { observeAgent } from "../src/lib/agent-client";
test("NDJSON handles split UTF-8 and emits complete snapshots", async t => {
  const events=[{type:"start",mode:"live"},{type:"snapshot",data:{success:true,outputText:"idée"}},{type:"snapshot",data:{success:true,outputText:"idée finale"}},{type:"done"}];
  const bytes=new TextEncoder().encode(events.map(event=>JSON.stringify(event)).join("\n")+"\n");
  const mock=t.mock.method(globalThis,"fetch",async()=>new Response(new ReadableStream({start(controller){for(let i=0;i<bytes.length;i+=7)controller.enqueue(bytes.slice(i,i+7));controller.close();}})));
  const snapshots:string[]=[];
  const result=await observeAgent({action:"run",prompt:"test"},snapshot=>snapshots.push(snapshot.outputText??""));
  assert.deepEqual(snapshots,["idée","idée finale"]);
  assert.equal(result.outputText,"idée finale");
  assert.equal(mock.mock.callCount(),1);
});
test("interrupted streaming does not pretend success", async t => {
  t.mock.method(globalThis,"fetch",async()=>new Response('{"type":"snapshot","data":{"responseId":"r1"}}\n'));
  const received:unknown[]=[];
  await assert.rejects(streamAgent(new FormData(),event=>received.push(event)),/ended unexpectedly/);
  assert.equal(received.length,1);
});
test("provider errors are surfaced", async t => {
  t.mock.method(globalThis,"fetch",async()=>new Response('{"type":"error","status":402,"error":"Insufficient credits"}\n'));
  await assert.rejects(streamAgent(new FormData(),()=>{}),/Insufficient credits/);
});
