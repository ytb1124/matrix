import { createClient } from "@supabase/supabase-js";
import { getPublicSupabaseConfig, getVenueBySlug } from "@/lib/venue-data";
import { parseRider } from "@/lib/technical-rider";

export const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const headers = { "Cache-Control": "private, no-store", Vary: "Authorization" };
export const badRequest = () => json({ error: "잘못된 요청입니다." }, 400);
export const missing = () => json({ error: "문서를 찾을 수 없습니다." }, 404);
const noContent = () => new Response(null, { status: 204, headers });
function json(data: unknown, status = 200) {
  return Response.json(data, { status, headers });
}

export async function body(request: Request): Promise<Record<string, unknown> | null> {
  if (Number(request.headers.get("content-length")) > 131072) return null;
  try {
    const reader = request.body?.pipeThrough(new TextDecoderStream()).getReader();
    if (!reader) return null;
    let raw = "";
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      raw += value;
      if (raw.length > 131072) {
        await reader.cancel();
        return null;
      }
    }
    const parsed: unknown = JSON.parse(raw);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed as Record<string, unknown> : null;
  } catch {
    return null;
  }
}

export function validatedDocument(value: unknown) {
  return value && typeof value === "object" ? parseRider(JSON.stringify(value)) : null;
}

type Action = "list" | "create" | "get" | "update" | "delete" | "members" | "invite" | "revoke"
  | "plot_get" | "plot_put" | "plot_remove";

export async function riderAction(request: Request, action: Action, args: {
  p_id?: string;
  p_document?: unknown;
  p_revision?: number;
  p_email?: string;
  p_role?: string;
  p_member_id?: string;
  p_plot?: string;
} = {}) {
  const token = request.headers.get("authorization")?.match(/^Bearer (\S+)$/i)?.[1];
  if (!token) return json({ error: "로그인해 주세요." }, 401);
  const { url, publishableKey } = getPublicSupabaseConfig();
  if (!url || !publishableKey) return json({ error: "문서 저장소를 연결할 수 없습니다." }, 503);
  const client = createClient(url, publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const { data, error, status } = await client.rpc("matrix_rider_documents", { p_action: action, ...args });
  if (status === 401 || error?.code === "42501") return json({ error: "로그인해 주세요." }, 401);
  if (error?.code === "22023" || error?.code === "23514") return badRequest();
  if (error) return json({ error: "문서 요청을 처리하지 못했습니다." }, 503);
  if (data === null) return missing();
  if (data?.conflict) return json({ error: "다른 사용자가 문서를 먼저 저장했습니다." }, 409);
  if (action === "plot_get") {
    if (typeof data.pdf !== "string" || !Number.isInteger(data.plotRevision)) return missing();
    return new Response(new Uint8Array(Buffer.from(data.pdf, "base64")), { headers: {
      ...headers,
      "Content-Type": "application/pdf",
      "Content-Disposition": 'attachment; filename="stage-plot.pdf"',
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "sandbox",
      "X-Plot-Revision": String(data.plotRevision),
    } });
  }
  if (action === "plot_put" || action === "plot_remove") return json(data);
  if (action === "delete" || action === "invite" || action === "revoke") return noContent();
  if (action === "members") return json({ members: data });
  if (action === "list") return json({ documents: data });
  // The RPC is also reachable by authenticated clients using the Supabase API.
  const document = validatedDocument(data.document);
  if (!document) return json({ error: "저장된 문서 형식을 읽을 수 없습니다." }, 422);
  if (action === "get" && document.venue && request.headers.get("x-matrix-include-venue") === "1") {
    const venue = await getVenueBySlug(document.venue);
    if (venue) {
      const { slug, name, audio, backline, stageSize, updatedAt } = venue;
      return json({ ...data, document, venue: { slug, name, audio, backline, stageSize, updatedAt } });
    }
  }
  return json({ ...data, document }, action === "create" ? 201 : 200);
}
