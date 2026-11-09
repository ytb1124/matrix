import type { SupabaseClient } from "@supabase/supabase-js";

export async function adminPushRegistration() {
  if (!("serviceWorker" in navigator)) return undefined;
  const registrations = await navigator.serviceWorker.getRegistrations();
  return registrations.find(registration => [registration.active, registration.waiting, registration.installing].some(worker => worker?.scriptURL.endsWith("/admin-push-sw.js")));
}
export function applicationServerKey(value: string): Uint8Array<ArrayBuffer> {
  const raw = atob(value.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - value.length % 4) % 4));
  return Uint8Array.from(raw, letter => letter.charCodeAt(0));
}
export async function removeDevicePush(supabase: SupabaseClient) {
  const registration = await adminPushRegistration();
  const subscription = await registration?.pushManager.getSubscription();
  if (!subscription) return;
  const { error } = await supabase.rpc("remove_admin_push_subscription", { p_endpoint: subscription.endpoint });
  if (error) throw new Error("알림 연결 해제에 실패했습니다. 다시 시도해 주세요.");
  await subscription.unsubscribe();
}
export async function signOutWithAdminPush(supabase: SupabaseClient) {
  try { await removeDevicePush(supabase); }
  catch (error) { return { error: error as Error }; }
  return supabase.auth.signOut();
}

export async function withPushTimeout<T>(operation: Promise<T>, delay = 20_000): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([operation, new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error("PUSH_TIMEOUT")), delay); })]);
  } finally { if (timer !== undefined) clearTimeout(timer); }
}
