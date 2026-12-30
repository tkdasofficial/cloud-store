import { buildSitemapXml, getSiteInfoFromRequestHeaders } from '../../lib/seoServer';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const { siteUrl, isPreview } = getSiteInfoFromRequestHeaders(req.headers);
  const xml = await buildSitemapXml('index', siteUrl, isPreview);

  return new Response(xml || '', {
    status: 200,
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      ...(isPreview
        ? { 'X-Robots-Tag': 'noindex, nofollow', 'Cache-Control': 'private, no-store, max-age=0' }
        : { 'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400' }),
    },
  });
}
