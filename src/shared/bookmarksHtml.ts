import { isWebUrl } from './navigation';

export interface BookmarkRecord {
  title: string;
  url: string;
}

function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function exportBookmarksHtml(bookmarks: BookmarkRecord[]): string {
  const lines = [
    '<!DOCTYPE NETSCAPE-Bookmark-file-1>',
    '<!-- This is an automatically generated file. It can be imported by Chrome, Edge, Firefox, or Aster. -->',
    '<META HTTP-EQUIV="Content-Type" CONTENT="text/html; charset=UTF-8">',
    '<TITLE>Bookmarks</TITLE>',
    '<H1>Bookmarks</H1>',
    '<DL><p>',
    '    <DT><H3>Aster Bookmarks</H3>',
    '    <DL><p>',
  ];

  for (const item of bookmarks) {
    if (!isWebUrl(item.url)) continue;
    const safeUrl = escapeHtml(item.url);
    const safeTitle = escapeHtml((item.title || item.url).slice(0, 200));
    lines.push(`        <DT><A HREF="${safeUrl}">${safeTitle}</A>`);
  }

  lines.push('    </DL><p>', '</DL><p>');
  return lines.join('\n');
}

export function parseBookmarksHtml(html: string, limit = 100): BookmarkRecord[] {
  if (!html || html.length > 2_000_000) return [];
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const seen = new Set<string>();
  const results: BookmarkRecord[] = [];
  const anchors = doc.querySelectorAll('a[href]');

  for (const anchor of anchors) {
    if (results.length >= limit) break;
    const href = anchor.getAttribute('href')?.trim() ?? '';
    if (!isWebUrl(href) || seen.has(href)) continue;
    seen.add(href);
    const title = (anchor.textContent?.trim() || href).slice(0, 200);
    results.push({ title, url: href });
  }

  return results;
}
