import type { IncomingMessage, ServerResponse } from 'node:http';
import { getSiteUrlForRequest } from './_seo';

export default function handler(req: IncomingMessage, res: ServerResponse) {
  const { siteUrl, isPreview } = getSiteUrlForRequest(req.headers);

  res.statusCode = 200;
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400');

  if (isPreview) {
    res.end('User-agent: *\nDisallow: /\n');
    return;
  }

  // NOTE: Do NOT disallow /security, /admin, or noindex private routes here — crawlers must fetch them to observe X-Robots-Tag: noindex.
  const body = [
    'User-agent: Googlebot',
    'Allow: /',
    '',
    'User-agent: Bingbot',
    'Allow: /',
    '',
    'User-agent: OAI-SearchBot',
    'Allow: /',
    '',
    'User-agent: PerplexityBot',
    'Allow: /',
    '',
    'User-agent: *',
    'Allow: /',
    '',
    `Sitemap: ${siteUrl}/sitemap.xml`,
    '',
  ].join('\n');

  res.end(body);
}
