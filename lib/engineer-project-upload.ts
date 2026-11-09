import type { SupabaseClient } from "@supabase/supabase-js";
import { prepareImageUpload } from "./prepare-image-upload";

export async function uploadEngineerProjectImage(supabase: SupabaseClient, original: File): Promise<string> {
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) throw new Error("로그인 후 사진을 등록해 주세요.");
  const file = await prepareImageUpload(original);
  const extension = file.type === "image/webp" ? "webp" : file.type.split("/")[1];
  const path = `${data.user.id}/projects/${crypto.randomUUID()}.${extension}`;
  const result = await supabase.storage.from("engineer-images").upload(path, file, { contentType: file.type, upsert: false });
  if (result.error) throw result.error;
  return supabase.storage.from("engineer-images").getPublicUrl(path).data.publicUrl;
}
