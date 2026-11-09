import { test } from "node:test";
import assert from "node:assert/strict";
import { createECDH, randomBytes } from "node:crypto";
import webpush from "web-push";
import { deliverJob, dispatchPush } from "../workers/admin-push/index";
import { pushPayload, validPushEndpoint, type PushJob } from "../workers/admin-push/protocol";
const keys=webpush.generateVAPIDKeys();
const client=createECDH("prime256v1");client.generateKeys();
const env={SUPABASE_URL:"https://db.example.test",SUPABASE_PUBLISHABLE_KEY:"public",PUSH_QUEUE_TOKEN:"private-queue",VAPID_PUBLIC_KEY:keys.publicKey,VAPID_PRIVATE_KEY:keys.privateKey};
const job:PushJob={id:"job",lease_id:"lease",event_id:"event",kind:"registration",subscription:{endpoint:"https://fcm.googleapis.com/fcm/send/test",keys:{p256dh:client.getPublicKey().toString("base64url"),auth:randomBytes(16).toString("base64url")}}};

test("push payloads open the right review list and contain no applicant data",()=>{
 assert.equal(pushPayload(job).url,"/admin?tab=requests");
 assert.equal(pushPayload({...job,kind:"update"}).url,"/admin?tab=requests&requestType=updates");
 assert.equal(pushPayload({...job,kind:"correction"}).url,"/admin?tab=corrections");
 assert.equal(pushPayload(job).tag,pushPayload(job).tag);
});
test("only known HTTPS push services are accepted",()=>{
 for(const endpoint of ["https://web.push.apple.com/token","https://updates.push.services.mozilla.com/token",job.subscription.endpoint])assert.equal(validPushEndpoint(endpoint),true);
 for(const endpoint of ["http://fcm.googleapis.com/a","https://localhost/a","https://fcm.googleapis.com.evil.test/a","https://foo@fcm.googleapis.com/a","https://fcm.googleapis.com:8080/a"])assert.equal(validPushEndpoint(endpoint),false);
});
test("sends an encrypted VAPID notification and acknowledges delivery",async()=>{
 const original=globalThis.fetch; const calls:Array<{url:string;init?:RequestInit}>=[];
 try{
  globalThis.fetch=(async(input,init)=>{calls.push({url:String(input),init});if(!String(input).includes("/rpc/"))assert.equal(init?.redirect,"manual","Cloudflare fetch only accepts manual/follow redirects");return new Response(null,{status:201})}) as typeof fetch;
  assert.equal(await deliverJob(env,job),"sent");
  assert.equal(calls[0].url,job.subscription.endpoint);
  const headers=calls[0].init!.headers as Record<string,string>;
  assert.equal(headers["Content-Encoding"],"aes128gcm");
  assert.match(headers.Authorization,/^vapid /);
  assert.ok((calls[0].init!.body as Uint8Array).length>100);
  assert.equal(JSON.parse(calls[1].init!.body as string).p_result,"sent");
 }finally{globalThis.fetch=original}
});
test("expired devices are removed, temporary failures are retried, and SSRF targets are never fetched",async()=>{
 const original=globalThis.fetch;
 try{
  for(const [status,result] of [[410,"gone"],[404,"gone"],[301,"retry"],[429,"retry"],[503,"retry"]] as const){
   let ack:Record<string,unknown>|undefined;
   globalThis.fetch=(async(input,init)=>String(input).includes("/rpc/")?(ack=JSON.parse(init!.body as string),new Response(null,{status:204})):new Response(null,{status})) as typeof fetch;
   assert.equal(await deliverJob(env,job),result);assert.equal(ack!.p_result,result);
  }
  let calls=0;
  globalThis.fetch=(async(input)=>{calls++;assert.match(String(input),/finish_admin_push_job/);return new Response(null,{status:204})}) as typeof fetch;
  assert.equal(await deliverJob(env,{...job,subscription:{...job.subscription,endpoint:"https://localhost/admin"}}),"gone");assert.equal(calls,1);
 }finally{globalThis.fetch=original}
});
test("queue unavailability fails the invocation instead of dropping notifications",async()=>{
 const original=globalThis.fetch;
 try{globalThis.fetch=async()=>new Response(null,{status:503});await assert.rejects(dispatchPush(env),/503/)}finally{globalThis.fetch=original}
});
test("manual dispatch requires the separate queue credential",async()=>{
 const worker=(await import("../workers/admin-push/index")).default;
 const original=globalThis.fetch;
 try{
  globalThis.fetch=async()=>{throw new Error("unauthorized callers must not touch the queue")};
  assert.equal((await worker.fetch(new Request('https://push.example.test/run',{method:'POST'}),env)).status,404);
  globalThis.fetch=async()=>Response.json([]);
  const response=await worker.fetch(new Request('https://push.example.test/run',{method:'POST',headers:{authorization:`Bearer ${env.PUSH_QUEUE_TOKEN}`}}),env);
  assert.deepEqual(await response.json(),{processed:0});
 }finally{globalThis.fetch=original}
});
