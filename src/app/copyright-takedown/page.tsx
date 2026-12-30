import { generateStaticRouteMetadata, renderStaticStoreRoute } from '../../lib/routePageHelpers';

export const revalidate = 300;
export async function generateMetadata() { return generateStaticRouteMetadata('/copyright-takedown'); }
export default async function CopyrightTakedownRoutePage() { return renderStaticStoreRoute('/copyright-takedown'); }
