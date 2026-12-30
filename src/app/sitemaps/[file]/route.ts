import { buildSitemapXml, getSiteInfoFromRequestHeaders } from '../../../lib/seoServer';

export const dynamic = 'force-dynamic';

export async function GET(
  req: Request,
  context: { params: Promise<{ file: string }> }
) {
  const { file } = await context.params;
  const typeParam = file.replace(/\.xml$/i, '').trim().toLowerCase();
  const { siteUrl, isPreview } = getSiteInfoFromRequestHeaders(req.headers);
  const xml = await buildSitemapXml(typeParam, siteUrl, isPreview);

  if (xml === null) {
    return new Response('Not found', {
      status: 404,
      headers: { 'X-Robots-Tag': 'noindex, nofollow' },
    });
  }

  return new Response(xml, {
    status: 200,
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      ...(isPreview
        ? { 'X-Robots-Tag': 'noindex, nofollow', 'Cache-Control': 'private, no-store, max-age=0' }
        : { 'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400' }),
    },
  });
}
