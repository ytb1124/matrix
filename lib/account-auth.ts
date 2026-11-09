import type { SupabaseClient, User } from "@supabase/supabase-js";

export type SiteAccount = { id: string; email: string; name: string; kakaoLinked: boolean };

export function siteAccount(user: User | null): SiteAccount | null {
  if (!user) return null;
  const metadata = user.user_metadata;
  const name = [metadata?.name, metadata?.full_name, metadata?.preferred_username]
    .find((value) => typeof value === "string" && value.trim());
  return {
    id: user.id,
    email: user.email ?? "",
    name: name || user.email?.split("@")[0] || "회원",
    kakaoLinked: user.identities?.some((identity) => identity.provider === "kakao") ?? false,
  };
}

/** Only return to a path on this site, never an externally supplied origin. */
export function safeAuthNext(value: string | null | undefined): string {
  if (!value?.startsWith("/") || value.startsWith("//") || /[\\\u0000-\u0020]/.test(value)) return "/";
  const url = new URL(value, "https://matrix.invalid");
  if (url.origin !== "https://matrix.invalid" || /^\/(?:en\/)?(login|auth\/callback)(\/|$)/.test(url.pathname)) return "/";
  return `${url.pathname}${url.search}${url.hash}`;
}

export function authCallbackUrl(origin: string, next: string): string {
  const url = new URL("/auth/callback", origin);
  url.searchParams.set("next", safeAuthNext(next));
  return url.href;
}

export function authCompletionPath(next: string | null, kakaoLinked: boolean, profileComplete: boolean): string {
  const path = safeAuthNext(next);
  if (!kakaoLinked || profileComplete) return path;
  const requested = new URL(path, "https://matrix.invalid");
  const accountPath = /^\/en(?:\/|$)/.test(requested.pathname) ? "/en/account" : "/account";
  const destination = requested.pathname === accountPath ? safeAuthNext(requested.searchParams.get("next")) : path;
  return `${accountPath}?${new URLSearchParams({ next: accountPath === "/en/account" && destination === "/" ? "/en" : destination, setup: "1" })}`;
}

export function accountAuthError(error: unknown): string {
  const detail = error && typeof error === "object" ? error as { code?: string; status?: number; message?: string; name?: string } : {};
  if (detail.code === "access_denied" || detail.code === "user_cancelled") return "카카오 로그인이 취소되었습니다. 다시 로그인할 수 있습니다.";
  if (detail.code === "identity_already_exists") return "이미 다른 회원 계정에 연결된 카카오 계정입니다. 해당 계정으로 로그인해 주세요.";
  if (detail.code === "manual_linking_disabled") return "카카오 계정 연결이 아직 준비되지 않았습니다. 운영자에게 문의해 주세요.";
  if (detail.code === "provider_disabled" || detail.code === "oauth_provider_not_supported" || /provider.*not enabled/i.test(detail.message ?? "")) return "카카오 로그인이 아직 준비되지 않았습니다. 잠시 후 다시 시도해 주세요.";
  if (detail.status === 429 || detail.code === "over_email_send_rate_limit" || detail.code === "over_request_rate_limit") return "인증 요청이 많아 잠시 제한되었습니다. 이미 받은 메일을 확인하거나 잠시 후 다시 시도해 주세요.";
  if (detail.code === "otp_expired") return "이메일 인증 링크가 만료되었거나 이미 사용되었습니다. 새 링크를 받아주세요.";
  if (detail.code === "email_address_not_authorized" || detail.code === "email_provider_disabled") return "이메일 인증 설정을 확인해야 합니다. 운영자에게 문의해 주세요.";
  if (detail.name === "AuthRetryableFetchError" || detail.name === "TypeError") return "로그인 서버에 연결하지 못했습니다. 인터넷 연결을 확인하고 다시 시도해 주세요.";
  return "로그인을 완료하지 못했습니다. 잠시 후 다시 시도해 주세요.";
}

/** OAuth failures arrive in either the query string or fragment. Never display raw provider text. */
export function authCallbackError(href: string): string | null {
  const url = new URL(href);
  const hash = new URLSearchParams(url.hash.slice(1));
  const read = (key: string) => hash.get(key) ?? url.searchParams.get(key);
  if (!read("error") && !read("error_code") && !read("error_description")) return null;
  const code = read("error_code") || read("error") || undefined;
  return accountAuthError({ code, message: read("error_description") ?? undefined });
}

export function observeSiteSession(
  auth: Pick<SupabaseClient["auth"], "getSession" | "onAuthStateChange">,
  href: string,
  onUser: (user: User | null) => void,
  onError: (message: string) => void,
) {
  let active = true;
  let events = 0;
  const callbackError = authCallbackError(href);
  if (callbackError) onError(callbackError);
  const { data } = auth.onAuthStateChange((_event, session) => {
    events++;
    if (active) onUser(session?.user ?? null);
  });
  const initialEvents = events;
  void auth.getSession().then(({ data, error }) => {
    if (!active || events !== initialEvents) return;
    if (error) onError(accountAuthError(error));
    onUser(data.session?.user ?? null);
  }).catch((error: unknown) => {
    if (active && events === initialEvents) { onError(accountAuthError(error)); onUser(null); }
  });
  return () => { active = false; data.subscription.unsubscribe(); };
}

/** The same Supabase user ID owns both site membership and engineer profiles. */
export async function kakaoAuthUrl(
  auth: Pick<SupabaseClient["auth"], "signInWithOAuth" | "linkIdentity">,
  redirectTo: string,
  link = false,
): Promise<string> {
  // Supabase appends `scopes` to Kakao's email/photo defaults. Override the
  // provider's singular `scope` parameter to request only the configured item.
  const credentials = { provider: "kakao" as const, options: { redirectTo, queryParams: { scope: "profile_nickname" }, skipBrowserRedirect: true } };
  const result = link ? await auth.linkIdentity(credentials) : await auth.signInWithOAuth(credentials);
  if (result.error) throw result.error;
  if (!result.data.url) throw new Error("Missing OAuth URL");
  return result.data.url;
}
