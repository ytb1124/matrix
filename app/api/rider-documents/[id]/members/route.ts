import { badRequest, body, missing, riderAction, uuid } from "@/lib/rider-document-api";

type Context = { params: Promise<{ id: string }> };

export async function GET(request: Request, context: Context) {
  const { id } = await context.params;
  return uuid.test(id) ? riderAction(request, "members", { p_id: id }) : missing();
}

export async function POST(request: Request, context: Context) {
  const { id } = await context.params;
  if (!uuid.test(id)) return missing();
  const input = await body(request);
  const email = typeof input?.email === "string" ? input.email.trim().toLowerCase() : "";
  const role = input?.role;
  const validCode = email.startsWith("mx-") && uuid.test(email.slice(3));
  const validEmail = email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(email);
  if ((!validEmail && !validCode) || (role !== "editor" && role !== "viewer")) return badRequest();
  return riderAction(request, "invite", { p_id: id, p_email: email, p_role: role });
}

export async function DELETE(request: Request, context: Context) {
  const { id } = await context.params;
  if (!uuid.test(id)) return missing();
  const input = await body(request);
  if (typeof input?.id !== "string" || !uuid.test(input.id)) return badRequest();
  return riderAction(request, "revoke", { p_id: id, p_member_id: input.id });
}
