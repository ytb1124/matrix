import { serveEquipmentFile } from "@/lib/equipment-files";

type Context = { params: Promise<{ path: string[] }> };

async function serve(request: Request, { params }: Context) {
  return serveEquipmentFile(request, (await params).path, process.env.NEXT_PUBLIC_SUPABASE_URL ?? "");
}

export const GET = serve;
export const HEAD = serve;
