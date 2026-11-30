import { badRequest, body, riderAction, validatedDocument } from "@/lib/rider-document-api";

export function GET(request: Request) {
  return riderAction(request, "list");
}

export async function POST(request: Request) {
  const input = await body(request);
  const document = validatedDocument(input?.document);
  if (!document) return badRequest();
  return riderAction(request, "create", { p_document: document });
}
