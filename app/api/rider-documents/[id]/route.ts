import { badRequest, body, missing, riderAction, uuid, validatedDocument } from "@/lib/rider-document-api";

type Context = { params: Promise<{ id: string }> };

export async function GET(request: Request, context: Context) {
  const { id } = await context.params;
  if (!uuid.test(id)) return missing();
  return riderAction(request, "get", { p_id: id });
}

export async function PATCH(request: Request, context: Context) {
  const { id } = await context.params;
  if (!uuid.test(id)) return missing();
  const input = await body(request);
  const revision = input?.revision;
  const document = validatedDocument(input?.document);
  if (!document || typeof revision !== "number" || !Number.isInteger(revision) || revision < 1 || revision >= 2147483647) {
    return badRequest();
  }
  return riderAction(request, "update", { p_id: id, p_document: document, p_revision: revision });
}

export async function DELETE(request: Request, context: Context) {
  const { id } = await context.params;
  return uuid.test(id) ? riderAction(request, "delete", { p_id: id }) : missing();
}
