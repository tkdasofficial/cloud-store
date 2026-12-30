import { generateStaticRouteMetadata, renderStaticStoreRoute } from '../../lib/routePageHelpers';

export const dynamic = 'force-dynamic';
export async function generateMetadata() { return generateStaticRouteMetadata('/settings', { forceNoindex: true }); }
export default async function SettingsRoutePage() { return renderStaticStoreRoute('/settings', { forceNoindex: true, includeSchema: false }); }
