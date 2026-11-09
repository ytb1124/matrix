"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { getSupabaseBrowserClient } from "@/lib/supabase-browser";

export function PageviewTracker({ config }: { config: { url: string; publishableKey: string } }) {
  const pathname = usePathname();
  const lastPath = useRef<string | null>(null);
  useEffect(() => {
    // Development previews and protected/account pages are not public traffic.
    if (process.env.NODE_ENV !== "production" || !pathname ||
      /^\/(admin|auth|login|signup)(\/|$)/.test(pathname) ||
      /^\/engineers\/me(\/|$)/.test(pathname)) {
      lastPath.current = null;
      return;
    }
    if (lastPath.current === pathname) return;
    lastPath.current = pathname;
    const client = getSupabaseBrowserClient(config);
    if (!client) return;
    // No identifiers, path, query string or contact data are transmitted.
    // Failure must never interrupt the public site; the dashboard shows setup state.
    void Promise.resolve(client.rpc("record_site_pageview")).catch(() => {});
  }, [pathname, config]);
  return null;
}
