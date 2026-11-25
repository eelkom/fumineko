import { isLocale, LOCALES } from "@nobinobi/i18n/locales";
import { manifestFor } from "@/seo/manifest";

// 빌드 때 세 언어를 만들고, 없는 언어는 404
export const dynamic = "force-static";
export const dynamicParams = false;
export const generateStaticParams = () => LOCALES.map((lang) => ({ lang }));

export async function GET(_request: Request, { params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLocale(lang)) return new Response(null, { status: 404 });
  return Response.json(manifestFor(lang), { headers: { "Content-Type": "application/manifest+json" } });
}
