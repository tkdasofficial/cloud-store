import { buildRobotsTxt, getSiteInfoFromRequestHeaders } from '../../lib/seoServer';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const { siteUrl, isPreview } = getSiteInfoFromRequestHeaders(req.headers);
  const body = await buildRobotsTxt(siteUrl, isPreview);

  return new Response(body, {
    status: 200,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': isPreview
        ? 'private, no-store, max-age=0'
        : 'public, s-maxage=3600, stale-while-revalidate=86400',
    },
  });
}
