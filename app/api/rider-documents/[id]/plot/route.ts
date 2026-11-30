import { badRequest, missing, riderAction, uuid } from "@/lib/rider-document-api";

type Context = { params: Promise<{ id: string }> };
const maxPdfBytes = 5 * 1024 * 1024;

function revision(request: Request) {
  const value = request.headers.get("x-plot-revision");
  if (!value || !/^\d{1,10}$/.test(value)) return null;
  const number = Number(value);
  return number < 2147483647 ? number : null;
}

async function readPdf(request: Request) {
  const reader = request.body?.getReader();
  if (!reader) return null;
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const next = await reader.read();
      if (next.done) break;
      size += next.value.byteLength;
      if (size > maxPdfBytes) {
        await reader.cancel();
        return null;
      }
      chunks.push(next.value);
    }
    const bytes = Buffer.concat(chunks, size);
    if (!/^%PDF-(?:1\.[0-7]|2\.0)[\r\n]/.test(bytes.subarray(0, 12).toString("latin1"))
      || !/%%EOF[\x00\x09\x0a\x0c\x0d\x20]*$/.test(bytes.subarray(-1024).toString("latin1"))) return null;
    return bytes.toString("base64");
  } catch {
    return null;
  } finally {
    reader.releaseLock();
  }
}

export async function GET(request: Request, context: Context) {
  const { id } = await context.params;
  return uuid.test(id) ? riderAction(request, "plot_get", { p_id: id }) : missing();
}

export async function POST(request: Request, context: Context) {
  const { id } = await context.params;
  if (!uuid.test(id)) return missing();
  const current = revision(request);
  if (current === null || request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/pdf"
    || Number(request.headers.get("content-length")) > maxPdfBytes) return badRequest();
  const pdf = await readPdf(request);
  if (!pdf) return badRequest();
  return riderAction(request, "plot_put", { p_id: id, p_revision: current, p_plot: pdf });
}

export async function DELETE(request: Request, context: Context) {
  const { id } = await context.params;
  if (!uuid.test(id)) return missing();
  const current = revision(request);
  if (current === null) return badRequest();
  return riderAction(request, "plot_remove", { p_id: id, p_revision: current });
}
