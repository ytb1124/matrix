export type PushKind = "registration" | "update" | "correction" | "test";
export type PushSubscriptionData = { endpoint: string; keys: { p256dh: string; auth: string } };
export type PushJob = { id: string; lease_id: string; event_id: string; kind: PushKind; subscription: PushSubscriptionData };
export function validPushEndpoint(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password && !url.port && !url.hash &&
      ["push.apple.com", "push.services.mozilla.com", "fcm.googleapis.com", "notify.windows.com"].some(host => url.hostname === host || url.hostname.endsWith(`.${host}`));
  } catch { return false; }
}
export function pushPayload(job: Pick<PushJob, "event_id" | "kind">) {
  const messages = {
    registration: ["새 엔지니어 등록 요청", "엔지니어 등록 요청이 접수되었습니다. 관리자 화면에서 확인해 주세요.", "/admin?tab=requests"],
    update: ["새 엔지니어 수정 요청", "공개 프로필 수정 요청이 접수되었습니다. 관리자 화면에서 확인해 주세요.", "/admin?tab=requests&requestType=updates"],
    correction: ["새 공연장 정보 정정 요청", "공연장 정보 정정 요청이 접수되었습니다. 관리자 화면에서 확인해 주세요.", "/admin?tab=corrections"],
    test: ["MATRIX 알림 연결 완료", "이 기기에서 새 등록·수정·정정 요청 알림을 받을 수 있습니다.", "/admin"],
  };
  const [title, body, url] = messages[job.kind];
  return { title, body, url, tag: `matrix-admin-${job.event_id}` };
}
