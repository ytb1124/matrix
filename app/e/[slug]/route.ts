import { getEngineerBySlug } from "@/lib/engineer-data";
import { engineerHomepagePath } from "@/lib/engineer-profile";
import { localizedHref } from "@/lib/i18n";

export const dynamic = "force-dynamic";

export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const engineer = await getEngineerBySlug((await params).slug);
  if (!engineer?.homepageSlug) return new Response(null, { status: 404 });

  const locale = request.headers.get("x-matrix-locale") === "en" ? "en" : "ko";
  const path = localizedHref(engineerHomepagePath(engineer.homepageSlug), locale);
  return new Response(null, {
    status: 308,
    headers: { Location: path + new URL(request.url).search },
  });
}
