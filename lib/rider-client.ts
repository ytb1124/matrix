import type { SupabaseClient } from "@supabase/supabase-js";

export class RiderRequestError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

export async function riderFetch(supabase: SupabaseClient, path: string, init: RequestInit = {}, expectedUserId?: string): Promise<Response> {
  if (!/^\/api\/rider-documents(?:\/[a-zA-Z0-9/-]+)?$/.test(path)) throw new Error("잘못된 라이더 주소입니다.");
  const { data, error } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (error || !token || (expectedUserId && expectedUserId !== data.session?.user.id)) throw new RiderRequestError(401, "다시 로그인해 주세요.");
  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${token}`);
  if (init.body) headers.set("Content-Type", "application/json");
  const response = await fetch(path, { ...init, headers, cache: "no-store", redirect: "error" });
  if (!response.ok) {
    const messages: Record<number, string> = {
      400: "입력 내용을 확인해 주세요.", 401: "다시 로그인해 주세요.",
      403: "이 작업을 할 권한이 없습니다.", 404: "문서가 없거나 접근 권한이 없습니다.",
      409: "다른 편집자가 변경사항을 저장했습니다.", 429: "잠시 후 다시 시도해 주세요.",
    };
    throw new RiderRequestError(response.status, messages[response.status] ?? "문서 서버에 연결할 수 없습니다. 잠시 후 다시 시도해 주세요.");
  }
  return response;
}

export async function riderRequest<T>(supabase: SupabaseClient, path: string, init: RequestInit = {}, expectedUserId?: string): Promise<T> {
  const response = await riderFetch(supabase, path, init, expectedUserId);
  return response.status === 204 ? undefined as T : response.json();
}
