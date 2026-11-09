import type { SupabaseClient } from "@supabase/supabase-js";

export type AdminActivity = { user_id: string; display_name: string; email: string | null; last_seen_at: string | null };
export const activityUpdatedEvent = "matrix:admin-activity-updated";

export async function loadAdminActivity(supabase: SupabaseClient) {
  const result = await supabase.rpc("list_admin_activity");
  if (result.error) throw result.error;
  return (result.data ?? []) as AdminActivity[];
}

type Runtime = {
  target: EventTarget;
  visible: () => boolean;
  now: () => number;
  later: (callback: () => void, delay: number) => ReturnType<typeof setTimeout>;
  cancel: (timer: ReturnType<typeof setTimeout>) => void;
};

// Track real interaction and returns to the page. An idle open tab sends no heartbeats.
export function observeAdminActivity(record: () => Promise<void>, runtime: Runtime) {
  let active = true;
  let lastSent = -Infinity;
  let pending: ReturnType<typeof setTimeout> | undefined;
  let inFlight = false;
  const send = async () => {
    pending = undefined;
    if (!active || !runtime.visible() || inFlight) return;
    inFlight = true;
    lastSent = runtime.now();
    try { await record(); } catch { lastSent = -Infinity; }
    finally { inFlight = false; }
  };
  const activity = () => {
    if (!runtime.visible()) {
      if (pending !== undefined) runtime.cancel(pending);
      pending = undefined;
      return;
    }
    const remaining = 60_000 - (runtime.now() - lastSent);
    if (remaining <= 0) void send();
    else if (pending === undefined && !inFlight) pending = runtime.later(() => { void send(); }, remaining);
  };
  const events = ["pointerdown", "keydown", "scroll", "focus", "visibilitychange"];
  for (const event of events) runtime.target.addEventListener(event, activity, { passive: true, capture: true });
  void send();
  return () => {
    active = false;
    if (pending !== undefined) runtime.cancel(pending);
    for (const event of events) runtime.target.removeEventListener(event, activity, { capture: true });
  };
}
