import React from 'react';
import { safeJsonLd } from '../lib/seoServer';

export const JsonLdScript: React.FC<{ data: Record<string, unknown> | null | undefined }> = ({ data }) => {
  if (!data) return null;
  return (
    <script
      type="application/ld+json"
      data-heaven-seo-schema="true"
      dangerouslySetInnerHTML={{ __html: safeJsonLd(data) }}
    />
  );
};
