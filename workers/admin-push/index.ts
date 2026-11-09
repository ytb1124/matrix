import webpush from "web-push";
import { timingSafeEqual } from "node:crypto";
import { pushPayload, validPushEndpoint, type PushJob } from "./protocol";

type Env = { SUPABASE_URL: string; SUPABASE_PUBLISHABLE_KEY: string; PUSH_QUEUE_TOKEN: string; VAPID_PUBLIC_KEY: string; VAPID_PRIVATE_KEY: string };
async function rpc(env: Env, name: string, args: Record<string, unknown>) {
  const response = await fetch(`${env.SUPABASE_URL}/rest/v1/rpc/${name}`, {
    method: "POST", headers: { apikey: env.SUPABASE_PUBLISHABLE_KEY, "Content-Type": "application/json" },
    body: JSON.stringify({ p_token: env.PUSH_QUEUE_TOKEN, ...args }), signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) throw new Error(`Push queue ${name}: ${response.status}`);
  const body = await response.text();
  return body ? JSON.parse(body) : null;
}
export async function deliverJob(env: Env, job: PushJob) {
  let result = "retry";
  try {
    if (!validPushEndpoint(job.subscription.endpoint)) result = "gone";
    else {
      const request = webpush.generateRequestDetails(job.subscription, JSON.stringify(pushPayload(job)), {
        vapidDetails: { subject: "https://stagematrix.site", publicKey: env.VAPID_PUBLIC_KEY, privateKey: env.VAPID_PRIVATE_KEY },
        TTL: 3600, urgency: "high", contentEncoding: "aes128gcm",
      });
      // Workers supports manual/follow redirects. Never forward subscription
      // credentials to a redirect target; treat any 3xx as a retryable failure.
      const response = await fetch(request.endpoint, { method: "POST", headers: request.headers as Record<string, string>, body: new Uint8Array(request.body!), redirect: "manual", signal: AbortSignal.timeout(12_000) });
      if (response.ok) result = "sent";
      else {
        if (response.status === 404 || response.status === 410) result = "gone";
        let reason = "unavailable";
        try { const body = await response.json() as { reason?: unknown }; if (typeof body.reason === "string" && /^[A-Za-z0-9_]{1,80}$/.test(body.reason)) reason = body.reason; } catch { /* Never log raw push-service responses or subscription secrets. */ }
        console.warn("Push service rejected notification", { job: job.id, provider: new URL(job.subscription.endpoint).hostname, status: response.status, reason });
      }
    }
  } catch (error) {
    console.warn("Push preparation or delivery failed", { job: job.id, error: error instanceof Error ? error.name : "UnknownError", detail: error instanceof Error ? error.message.replace(/https?:\/\/\S+/g, "[url]").replace(/[A-Za-z0-9_-]{32,}/g, "[value]").slice(0, 240) : "" });
  }
  await rpc(env, "finish_admin_push_job", { p_id: job.id, p_lease_id: job.lease_id, p_result: result });
  return result;
}
export async function dispatchPush(env: Env) {
  const jobs = await rpc(env, "claim_admin_push_jobs", {}) as PushJob[];
  if (!Array.isArray(jobs)) throw new Error("Invalid push queue response");
  // Bounded concurrency keeps scheduled invocations and push services responsive.
  for (let start = 0; start < jobs.length; start += 5) {
    const results = await Promise.allSettled(jobs.slice(start, start + 5).map(job => deliverJob(env, job)));
    if (results.some(result => result.status === "rejected")) console.error("Some push queue acknowledgements failed; leases will expire.");
  }
  return jobs.length;
}
const worker = {
  async fetch(request: Request, env: Env) {
    if (new URL(request.url).pathname === "/run") {
      const provided = Buffer.from(request.headers.get("authorization") ?? "");
      const expected = Buffer.from(`Bearer ${env.PUSH_QUEUE_TOKEN}`);
      if (request.method !== "POST" || !env.PUSH_QUEUE_TOKEN || provided.length !== expected.length || !timingSafeEqual(provided, expected)) return new Response(null, { status: 404 });
      return Response.json({ processed: await dispatchPush(env) });
    }
    return Response.json({ service: "matrix-admin-push", configured: Boolean(env.PUSH_QUEUE_TOKEN && env.VAPID_PUBLIC_KEY && env.VAPID_PRIVATE_KEY) });
  },
  async scheduled(_controller: ScheduledController, env: Env, ctx: ExecutionContext) {
    ctx.waitUntil(dispatchPush(env));
  },
};

export default worker;
