"use client";

import { useEffect, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { Bell, BellOff } from "lucide-react";
import { adminPushRegistration, applicationServerKey, removeDevicePush, withPushTimeout } from "@/lib/admin-push-browser";

type PushState = "checking" | "off" | "on" | "install" | "unsupported" | "denied" | "error";
function pushError(error: unknown) {
  if (error instanceof Error && error.message === "PUSH_TIMEOUT") return "알림 권한 창에서 허용해 주세요. 창이 뜨지 않으면 Safari 또는 Chrome에서 관리자 화면을 다시 열어 주세요.";
  if (error instanceof Error && /permission|denied|notallowed/i.test(error.message)) return "기기 설정에서 MATRIX 알림을 허용한 뒤 다시 시도해 주세요.";
  return "알림을 연결하지 못했습니다. 네트워크 연결을 확인하고 다시 시도해 주세요.";
}
export function AdminPushSettings({ supabase }: { supabase: SupabaseClient }) {
  const [state, setState] = useState<PushState>("checking");
  const [publicKey, setPublicKey] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  useEffect(() => {
    let active = true;
    const check = async () => {
      const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
      const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone;
      if (ios && !standalone) { if (active) setState("install"); return; }
      if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) { if (active) setState("unsupported"); return; }
      if (Notification.permission === "denied") { if (active) setState("denied"); return; }
      const response = await fetch("/admin-push-config.json", { cache: "no-store" });
      if (!response.ok) throw new Error("config");
      const config = await response.json() as { publicKey: string };
      if (!config.publicKey) throw new Error("key");
      if (active) setPublicKey(config.publicKey);
      await navigator.serviceWorker.register("/admin-push-sw.js", { scope: "/", updateViaCache: "none" });
      const registration = await withPushTimeout(navigator.serviceWorker.ready);
      const subscription = await registration.pushManager.getSubscription();
      let enabled = false;
      if (subscription) {
        const { data, error } = await supabase.rpc("has_admin_push_subscription", { p_endpoint: subscription.endpoint });
        if (error) throw error;
        enabled = data === true;
      }
      if (active) setState(enabled ? "on" : "off");
    };
    void check().catch(() => { if (active) { setState("error"); setMessage("알림 설정을 확인하지 못했습니다. 화면을 새로고침해 주세요."); } });
    return () => { active = false; };
  }, [supabase]);
  const enable = async () => {
    // Request permission directly from the tap, before any awaited network work.
    const permission = Notification.requestPermission();
    setBusy(true); setMessage("");
    try {
      if (await withPushTimeout(permission) !== "granted") { setState(Notification.permission === "denied" ? "denied" : "off"); setMessage("알림을 받으려면 알림 권한을 허용해 주세요."); return; }
      const registration = await withPushTimeout(navigator.serviceWorker.ready);
      const subscription = await registration.pushManager.getSubscription() ?? await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: applicationServerKey(publicKey) });
      const { error } = await supabase.rpc("save_admin_push_subscription", { p_subscription: subscription.toJSON() });
      if (error) throw error;
      setState("on"); setMessage("이 기기의 알림을 켰습니다. ‘테스트 알림’으로 수신을 확인하세요.");
    } catch (error) { setMessage(pushError(error)); }
    finally { setBusy(false); }
  };
  const disable = async () => {
    setBusy(true); setMessage("");
    try { await removeDevicePush(supabase); setState("off"); setMessage("이 기기의 관리자 알림을 껐습니다."); }
    catch (error) { setMessage(pushError(error)); }
    finally { setBusy(false); }
  };
  const test = async () => {
    setBusy(true); setMessage("");
    try {
      const subscription = await (await adminPushRegistration())?.pushManager.getSubscription();
      if (!subscription) { setState("off"); throw new Error("subscription"); }
      const { error } = await supabase.rpc("test_admin_push_subscription", { p_endpoint: subscription.endpoint });
      if (error) { setMessage(error.message || "테스트 알림을 요청하지 못했습니다."); return; }
      setMessage("테스트 알림을 요청했습니다. 보통 1분 이내 도착하며, 기기·네트워크 상태에 따라 지연될 수 있습니다.");
    } catch (error) { setMessage(pushError(error)); }
    finally { setBusy(false); }
  };
  const captions: Record<PushState, string> = {
    checking: "이 기기의 알림 설정을 확인하고 있습니다.",
    off: "새 등록·수정·정정 요청을 화면이 닫혀 있어도 받아보세요. 기기마다 한 번씩 켜 주세요.",
    on: "이 기기에서 새 등록·수정·정정 요청을 받습니다. 보통 1분 이내 전송됩니다.",
    install: "아이폰·아이패드: Safari 공유 → 홈 화면에 추가 → MATRIX 아이콘으로 열기 → 관리자 로그인 → 알림 켜기 순서로 설정하세요.",
    unsupported: "이 브라우저는 웹 푸시를 지원하지 않습니다. 최신 Safari 또는 Chrome을 이용해 주세요.",
    denied: "알림 권한이 차단되어 있습니다. 기기 또는 브라우저 설정에서 MATRIX 알림을 허용해 주세요.",
    error: "알림 설정을 불러오지 못했습니다. 새로고침 후 다시 시도해 주세요.",
  };
  return <section className="ta-push" aria-label="관리자 웹 푸시 알림" aria-busy={busy || state === "checking"}>
    <Bell size={20} aria-hidden="true"/><div><h2>관리자 알림 <span>{state === "on" ? "켜짐" : state === "off" ? "꺼짐" : ""}</span></h2><p>{captions[state]}</p>{message && <p role="status" className="ta-push-message">{message}</p>}</div>
    <div className="ta-push-actions">{state === "on" ? <><button disabled={busy} onClick={() => void test()}>테스트 알림</button><button disabled={busy} onClick={() => void disable()}><BellOff size={14}/>알림 끄기</button></> : state === "off" ? <button disabled={busy || !publicKey} onClick={() => void enable()}>{busy ? "알림 설정 중…" : "알림 켜기"}</button> : null}</div>
  </section>;
}
