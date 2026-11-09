"use client";

import { useEffect, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { observeAdminActivity, activityUpdatedEvent } from "@/lib/admin-activity";
import { observeAdminSession, type AdminAuthState } from "@/lib/admin-session";

export function useAdminSession(supabase: SupabaseClient | null, onAuthorized: () => void | Promise<void>) {
  const [auth, setAuth] = useState<AdminAuthState>("loading");
  useEffect(() => {
    if (!supabase) return;
    return observeAdminSession(supabase, setAuth, onAuthorized);
  }, [supabase, onAuthorized]);
  useEffect(() => {
    if (!supabase || auth !== "admin") return;
    return observeAdminActivity(async () => {
      const { error } = await supabase.rpc("record_admin_activity");
      if (error) throw error;
      window.dispatchEvent(new Event(activityUpdatedEvent));
    }, {
      target: window, visible: () => document.visibilityState === "visible", now: Date.now,
      later: (callback, delay) => setTimeout(callback, delay), cancel: clearTimeout,
    });
  }, [supabase, auth]);
  return auth;
}
