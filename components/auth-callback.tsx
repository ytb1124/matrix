"use client";

import { useEffect } from "react";
import { useSiteAuth } from "@/components/site-auth-provider";
import { authCompletionPath, safeAuthNext } from "@/lib/account-auth";

export function AuthCallback() {
  const { user, loading, authError, memberProfile, memberLoading, memberError } = useSiteAuth();
  const profileError = user?.kakaoLinked ? memberError : "";
  useEffect(() => {
    if (loading || authError || !user || (user.kakaoLinked && (memberLoading || profileError))) return;
    const next = safeAuthNext(new URLSearchParams(window.location.search).get("next"));
    window.location.replace(authCompletionPath(next, user.kakaoLinked, Boolean(memberProfile)));
  }, [user, loading, authError, memberProfile, memberLoading, profileError]);
  if (loading || (user && !authError && !profileError)) return <p role="status">로그인을 완료하고 있습니다.</p>;
  return <><h1>로그인 확인</h1><p role="alert">{authError || profileError || "로그인을 완료하지 못했습니다. 다시 시도해 주세요."}</p>{profileError && <button type="button" onClick={() => window.location.reload()}>다시 확인</button>}<a href="/login" onClick={(event) => {
    event.currentTarget.href = `/login?${new URLSearchParams({ next: safeAuthNext(new URLSearchParams(window.location.search).get("next")) })}`;
  }}>로그인 다시 시도</a></>;
}
