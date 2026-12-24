import type { LegalDocument, LegalSection } from '../types/store';

function toParagraphArray(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value
      .map((entry) => (typeof entry === 'string' ? entry.trim() : ''))
      .filter(Boolean);
  }
  if (typeof value === 'string') {
    return value
      .split(/\n{2,}/)
      .map((chunk) => chunk.trim())
      .filter(Boolean);
  }
  return [];
}

export function splitParagraphs(body: string | string[] | null | undefined): string[] {
  return toParagraphArray(body);
}

export function normalizeLegalSection(
  raw: unknown,
  index: number
): LegalSection | null {
  if (!raw || typeof raw !== 'object') return null;
  const item = raw as Record<string, unknown>;
  const title = typeof item.title === 'string' ? item.title.trim() : '';
  const body =
    typeof item.body === 'string' && item.body.trim().length > 0
      ? item.body.trim()
      : toParagraphArray(item.paragraphs).join('\n\n');

  if (!title && !body) return null;

  const rawId = typeof item.id === 'string' ? item.id.trim() : '';
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  const id = rawId || slug || `section-${index + 1}`;

  return {
    id,
    title: title || `Section ${index + 1}`,
    body,
  };
}

export function normalizeLegalDocument(
  key: 'legal_terms' | 'legal_privacy',
  raw: unknown
): LegalDocument | null {
  if (!raw || typeof raw !== 'object') return null;
  const doc = raw as Record<string, unknown>;
  const rawSections = Array.isArray(doc.sections) ? doc.sections : [];
  const sections = rawSections
    .map((sec, idx) => normalizeLegalSection(sec, idx))
    .filter((sec): sec is LegalSection => sec !== null);

  if (sections.length === 0) return null;

  return {
    key,
    title:
      typeof doc.title === 'string' && doc.title.trim()
        ? doc.title.trim()
        : key === 'legal_terms'
        ? 'Terms of Service'
        : 'Privacy Policy',
    subtitle: typeof doc.subtitle === 'string' ? doc.subtitle.trim() : '',
    version: typeof doc.version === 'string' && doc.version.trim() ? doc.version.trim() : '1.0',
    lastUpdated:
      typeof doc.lastUpdated === 'string' ? doc.lastUpdated.trim() : '',
    status: doc.status === 'draft' ? 'draft' : 'published',
    sections,
  };
}
