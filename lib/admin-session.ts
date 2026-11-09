import type { SupabaseClient } from "@supabase/supabase-js";

export type AdminAuthState = "loading" | "signed_out" | "checking" | "admin" | "denied";

/** Confirm access once per signed-in identity, without remounting editors on tab focus. */
export function observeAdminSession(
  supabase: SupabaseClient,
  onState: (state: AdminAuthState) => void,
  onAuthorized: () => void | Promise<void>,
) {
  let active = true;
  let lastUserId: string | null | undefined;
  let revision = 0;
  let authEvents = 0;
  const timers = new Set<ReturnType<typeof setTimeout>>();

  const checkIdentity = async (userId: string | null) => {
    if (!active || lastUserId === userId) return;
    lastUserId = userId;
    const currentRevision = ++revision;
    if (!userId) {
      onState("signed_out");
      return;
    }
    onState("checking");
    try {
      const { data, error } = await supabase.from("admin_users")
        .select("user_id").eq("user_id", userId).maybeSingle();
      if (!active || currentRevision !== revision) return;
      if (error || !data) {
        onState("denied");
        return;
      }
      onState("admin");
      await onAuthorized();
    } catch {
      if (active && currentRevision === revision) onState("denied");
    }
  };

  // Supabase can emit SIGNED_IN when a tab regains focus. Defer API calls until
  // the auth callback has returned so they cannot contend with its session lock.
  const { data } = supabase.auth.onAuthStateChange((_event, session) => {
    authEvents++;
    const userId = session?.user.id ?? null;
    if (!active) return;
    const eventVersion = authEvents;
    const timer = setTimeout(() => {
      timers.delete(timer);
      if (eventVersion === authEvents) void checkIdentity(userId);
    }, 0);
    timers.add(timer);
  });
  const initialEventCount = authEvents;
  void supabase.auth.getSession().then(({ data: sessionData }) => {
    if (active && authEvents === initialEventCount) {
      void checkIdentity(sessionData.session?.user.id ?? null);
    }
  }).catch(() => {
    if (active && authEvents === initialEventCount) void checkIdentity(null);
  });

  return () => {
    active = false;
    revision++;
    for (const timer of timers) clearTimeout(timer);
    data.subscription.unsubscribe();
  };
}
