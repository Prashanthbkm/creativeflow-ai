import test from "node:test";
import assert from "node:assert/strict";
import { allowedModels, isAllowedModel, isFalImageUrl, safeApproval, validateImageSettings } from "../src/lib/policy";
import { IMAGE_MODELS, EDIT_MODELS } from "../src/lib/models";
test("only the six employer-approved endpoints are allowed", () => {
  assert.equal(allowedModels.length,6);
  assert.equal(isAllowedModel("fal-ai/flux/schnell"),true);
  assert.equal(isAllowedModel("fal-ai/flux/dev/image-to-image"),false);
  assert.equal(isAllowedModel("fal-ai/video"),false);
});
test("all approved create and edit models validate in their respective mode", () => {
  for (const model of IMAGE_MODELS) assert.doesNotThrow(()=>validateImageSettings({prompt:"A ceramic mug",model:model.id,aspectRatio:"1:1"},false));
  for (const model of EDIT_MODELS) assert.doesNotThrow(()=>validateImageSettings({prompt:"Warmer lighting",model:model.id,aspectRatio:"16:9"},true));
  assert.throws(()=>validateImageSettings({prompt:"Edit",model:IMAGE_MODELS[0].id,aspectRatio:"1:1"},true));
  assert.throws(()=>validateImageSettings({prompt:"",model:IMAGE_MODELS[0].id,aspectRatio:"1:1"},false));
  assert.throws(()=>validateImageSettings({prompt:"Create",model:IMAGE_MODELS[0].id,aspectRatio:"1:6"},false));
});
test("only a single explicit approved image endpoint may be approved", () => {
  assert.equal(safeApproval([{endpoint_id:"fal-ai/flux/schnell"}]),true);
  assert.equal(safeApproval([{endpoint_id:"google/nano-banana-2.1/edit"}]),true);
  assert.equal(safeApproval([{label:"Unknown model"}]),false);
  assert.equal(safeApproval([{endpoint_id:"fal-ai/video"}]),false);
  assert.equal(safeApproval([{endpoint_id:"fal-ai/flux/schnell"},{endpoint_id:"fal-ai/flux/dev"}]),false);
});
test("references are restricted to known HTTPS fal media hosts", () => {
  assert.equal(isFalImageUrl("https://v3.fal.media/files/image.png"),true);
  for (const url of ["http://fal.media/a","https://fal.media.example.com/a","https://example.com/a","https://fal.media@127.0.0.1/a","https://fal.media:8080/a","data:image/png;base64,AAAA"]) assert.equal(isFalImageUrl(url),false);
});

import { allowanceSnapshot, consumeRequest, type RequestState } from "../src/lib/request-allowance";
test("request credits decrement on accepted attempts and enforce the limit", () => {
  const state: RequestState = {count:0,last:0,busy:false};
  assert.equal(allowanceSnapshot(state,2).remaining,2);
  assert.equal(consumeRequest(state,2,1000).allowed,true);
  assert.equal(allowanceSnapshot(state,2).remaining,1);
  assert.equal(consumeRequest(state,2,4001).allowed,false);
  state.busy=false;
  assert.equal(consumeRequest(state,2,1001).allowed,false);
  assert.equal(consumeRequest(state,2,4001).allowed,true);
  state.busy=false;
  assert.equal(consumeRequest(state,2,8000).allowed,false);
  assert.equal(allowanceSnapshot(state,2).remaining,0);
});
test("invalid allowance fails closed", () => {
  const state: RequestState={count:0,last:0,busy:false};
  assert.equal(consumeRequest(state,0,1000).allowed,false);
  assert.equal(allowanceSnapshot(state,NaN).configured,false);
  assert.equal(state.count,0);
});

import { validateSkill } from "../src/lib/saved-skills";
test("saved edit recipes cannot select an unapproved creation model", () => {
  const skill = validateSkill({name:"Edit",prompt:"Improve light",mode:"edit",model:"fal-ai/flux/schnell",ratio:"1:1"});
  assert.equal(skill.model,"google/nano-banana-2.1/edit");
});
test("saved skills validate name, prompt and mode", () => {
  assert.throws(()=>validateSkill({name:"",prompt:"prompt",mode:"agent"}));
  assert.throws(()=>validateSkill({name:"x",prompt:"",mode:"image"}));
  assert.equal(validateSkill({name:"  Campaign ",prompt:"  Product photo ",mode:"image"}).name,"Campaign");
});
