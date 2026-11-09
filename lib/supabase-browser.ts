"use client";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
const clients = new Map<string, SupabaseClient>();
export function getSupabaseBrowserClient(config: { url: string; publishableKey: string }): SupabaseClient | null {
  if (!config.url || !config.publishableKey) return null;
  if (typeof window === "undefined") return createClient(config.url, config.publishableKey, { auth: { persistSession: false } });
  const key = `${config.url}|${config.publishableKey}`;
  let client = clients.get(key);
  if (!client) { client = createClient(config.url, config.publishableKey); clients.set(key, client); }
  return client;
}
