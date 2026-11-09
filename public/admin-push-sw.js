/* MATRIX admin notifications only. No page caching or offline authentication. */
self.addEventListener("push", (event) => {
  let payload = {};
  try { payload = event.data?.json() ?? {}; } catch { /* Always display a visible notification, including malformed pushes. */ }
  const url = typeof payload.url === "string" && /^\/admin(?:\?|$)/.test(payload.url) ? payload.url : "/admin";
  event.waitUntil(self.registration.showNotification(payload.title || "MATRIX 관리자 알림", {
    body: payload.body || "새 운영 요청이 있습니다. 관리자 화면에서 확인해 주세요.",
    icon: "/icons/matrix-192-v2.png", badge: "/icons/matrix-192-v2.png",
    tag: payload.tag || "matrix-admin", data: { url },
  }));
});
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || "/admin", self.location.origin);
  if (target.origin !== self.location.origin || target.pathname !== "/admin") return;
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const client = windows.find(window => new URL(window.url).pathname === "/admin");
    // An existing admin window may contain unsaved edits. Focus it without
    // navigating, reloading, or switching its current editor.
    if (client) await client.focus();
    else await self.clients.openWindow(target.href);
  })());
});
