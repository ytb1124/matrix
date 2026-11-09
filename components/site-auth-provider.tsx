"use client";

import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { getSupabaseBrowserClient } from "@/lib/supabase-browser";
import { observeSiteSession, siteAccount, type SiteAccount } from "@/lib/account-auth";
import { loadMemberProfile, memberProfileError, type MemberProfile } from "@/lib/member-profile";

const SiteAuthContext = createContext<{
  supabase: SupabaseClient | null;
  user: SiteAccount | null;
  loading: boolean;
  authError: string;
  memberProfile: MemberProfile | null;
  memberLoading: boolean;
  memberError: string;
  refreshMemberProfile: () => Promise<void>;
} | null>(null);

export function SiteAuthProvider({ config, children }: { config: { url: string; publishableKey: string }; children: React.ReactNode }) {
  const supabase = useMemo(() => getSupabaseBrowserClient({ url: config.url, publishableKey: config.publishableKey }), [config.url, config.publishableKey]);
  const [user, setUser] = useState<SiteAccount | null>(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState("");
  const [member, setMember] = useState<{ userId: string; profile: MemberProfile | null; error: string } | null>(null);
  const userId = user?.id;
  const memberSequence = useRef({ value: 0 });
  useEffect(() => {
    const sequence = memberSequence.current;
    sequence.value++;
    if (!supabase || !userId) return;
    let active = true;
    void loadMemberProfile(supabase, userId).then((profile) => {
      if (active) setMember({ userId, profile, error: "" });
    }).catch((reason: unknown) => {
      if (active) setMember({ userId, profile: null, error: memberProfileError(reason) });
    });
    return () => { active = false; sequence.value++; };
  }, [supabase, userId]);
  const refreshMemberProfile = async () => {
    if (!supabase || !userId) return;
    const sequence = memberSequence.current.value;
    const profile = await loadMemberProfile(supabase, userId);
    if (sequence === memberSequence.current.value) setMember({ userId, profile, error: "" });
  };
  useEffect(() => {
    if (!supabase) return;
    const update = (next: User | null) => {
      const account = siteAccount(next);
      // Focus and token refresh must not replace the profile owner's reference
      // or reload and overwrite an unsaved engineer draft.
      setUser((current) => current?.id === account?.id && current?.email === account?.email && current?.name === account?.name && current?.kakaoLinked === account?.kakaoLinked ? current : account);
      setLoading(false);
    };
    return observeSiteSession(supabase.auth, window.location.href, update, setAuthError);
  }, [supabase]);
  const memberProfile = member?.userId === userId ? member?.profile ?? null : null;
  return <SiteAuthContext.Provider value={{ supabase, user, loading: Boolean(supabase) && loading, authError, memberProfile, memberLoading: Boolean(userId && member?.userId !== userId), memberError: member && member.userId === userId ? member.error : "", refreshMemberProfile }}>{children}</SiteAuthContext.Provider>;
}

export function useSiteAuth() {
  const context = useContext(SiteAuthContext);
  if (!context) throw new Error("SiteAuthProvider is required");
  return context;
}
