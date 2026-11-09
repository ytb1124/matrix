const storagePrefix = "/storage/v1/object/public/venue-equipment-files/";

export function validEquipmentPath(parts: string[]) {
  return parts.length >= 2 && parts.every((part) => part.length > 0 && part !== "." && part !== ".." && !/[\\/\u0000-\u001f\u007f]/.test(part));
}

/** Keep the stored object path intact while presenting links on the site's domain. */
export function equipmentFileUrl(storagePath: string | null | undefined, publicUrl = "") {
  let path = storagePath;
  if (!path && publicUrl) {
    try {
      const url = new URL(publicUrl);
      if (url.pathname.startsWith(storagePrefix)) path = decodeURIComponent(url.pathname.slice(storagePrefix.length));
    } catch { /* An unrelated legacy URL remains unchanged. */ }
  }
  const parts = path?.split("/") ?? [];
  return validEquipmentPath(parts) ? `/files/venue-equipment/${parts.map(encodeURIComponent).join("/")}` : publicUrl;
}

/** Proxy public equipment files only, with range requests for browser PDF viewers. */
export async function serveEquipmentFile(request: Request, parts: string[], storageUrl: string, fetcher: typeof fetch = fetch) {
  if (!validEquipmentPath(parts)) return new Response("File not found", { status: 404 });
  let upstream: URL;
  try {
    upstream = new URL(storageUrl);
    if (upstream.protocol !== "https:") throw new Error("Invalid storage origin");
    upstream.pathname = storagePrefix + parts.map(encodeURIComponent).join("/");
    upstream.search = "";
    upstream.hash = "";
  } catch {
    return new Response("File service unavailable", { status: 503 });
  }
  const headers = new Headers({ "Accept-Encoding": "identity" });
  for (const name of ["range", "if-range", "if-none-match", "if-modified-since"]) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }
  let result: Response;
  try {
    result = await fetcher(upstream, { method: request.method === "HEAD" ? "HEAD" : "GET", headers, redirect: "manual" });
  } catch (error) {
    console.error("Equipment file fetch failed:", error instanceof Error ? error.message : "Unknown fetch failure");
    return new Response("File service unavailable", { status: 502, headers: { "Cache-Control": "no-store" } });
  }
  const responseHeaders = new Headers({ "X-Content-Type-Options": "nosniff" });
  for (const name of ["content-type", "content-length", "content-range", "accept-ranges", "etag", "last-modified", "cache-control"]) {
    const value = result.headers.get(name);
    if (value && (name !== "content-length" || !result.headers.has("content-encoding"))) responseHeaders.set(name, value);
  }
  if (result.status === 304 || result.status === 416) return new Response(null, { status: result.status, headers: responseHeaders });
  if (!result.ok) {
    await result.body?.cancel();
    return new Response("File not found", { status: result.status === 404 ? 404 : 502, headers: { "Cache-Control": "no-store" } });
  }
  const mime = result.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
  const inline = mime === "application/pdf" || /^image\/(png|jpeg|webp|gif|avif|bmp|tiff)$/.test(mime ?? "");
  const filename = encodeURIComponent(parts.at(-1)!).replace(/['()*]/g, (char) => `%${char.charCodeAt(0).toString(16)}`);
  responseHeaders.set("Content-Disposition", `${inline ? "inline" : "attachment"}; filename*=UTF-8''${filename}`);
  if (!inline) responseHeaders.set("Content-Security-Policy", "sandbox; default-src 'none'");
  return new Response(request.method === "HEAD" ? null : result.body, { status: result.status, headers: responseHeaders });
}
