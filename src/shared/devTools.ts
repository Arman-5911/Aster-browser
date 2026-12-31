export type JsonDiffEntry = {
  path: string;
  kind: 'added' | 'removed' | 'changed';
  before?: unknown;
  after?: unknown;
};

const MAX_DIFF_ENTRIES = 500;
const MAX_DIFF_DEPTH = 20;

export function diffJson(left: unknown, right: unknown, path = '$', depth = 0, out: JsonDiffEntry[] = []): JsonDiffEntry[] {
  if (out.length >= MAX_DIFF_ENTRIES || depth > MAX_DIFF_DEPTH) return out;
  if (Object.is(left, right)) return out;

  const leftArr = Array.isArray(left);
  const rightArr = Array.isArray(right);
  const leftObj = left !== null && typeof left === 'object' && !leftArr;
  const rightObj = right !== null && typeof right === 'object' && !rightArr;

  if (leftArr && rightArr) {
    const maxLen = Math.max(left.length, right.length);
    for (let i = 0; i < maxLen; i += 1) {
      if (out.length >= MAX_DIFF_ENTRIES) break;
      const itemPath = `${path}[${i}]`;
      if (i >= left.length) out.push({ path: itemPath, kind: 'added', after: right[i] });
      else if (i >= right.length) out.push({ path: itemPath, kind: 'removed', before: left[i] });
      else diffJson(left[i], right[i], itemPath, depth + 1, out);
    }
    return out;
  }

  if (leftObj && rightObj) {
    const lRec = left as Record<string, unknown>;
    const rRec = right as Record<string, unknown>;
    const keys = new Set([...Object.keys(lRec), ...Object.keys(rRec)]);
    for (const key of keys) {
      if (out.length >= MAX_DIFF_ENTRIES) break;
      const safeKey = /^[a-zA-Z_$][\w$]*$/.test(key) ? `.${key}` : `[${JSON.stringify(key)}]`;
      const itemPath = `${path}${safeKey}`;
      const inLeft = Object.hasOwn(lRec, key);
      const inRight = Object.hasOwn(rRec, key);
      if (!inLeft && inRight) out.push({ path: itemPath, kind: 'added', after: rRec[key] });
      else if (inLeft && !inRight) out.push({ path: itemPath, kind: 'removed', before: lRec[key] });
      else diffJson(lRec[key], rRec[key], itemPath, depth + 1, out);
    }
    return out;
  }

  out.push({ path, kind: 'changed', before: left, after: right });
  return out;
}

export function encodeBase64Utf8(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

export function decodeBase64Utf8(input: string): string {
  const cleaned = input.replace(/\s+/g, '');
  const binary = atob(cleaned);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
}

function decodeBase64UrlSegment(segment: string): string {
  const normalized = segment.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);
  return decodeBase64Utf8(padded);
}

export type DecodedJwt = {
  header: Record<string, unknown>;
  payload: Record<string, unknown>;
  signaturePresent: boolean;
  expiresAt?: string;
  expired?: boolean;
};

export function decodeJwt(token: string): DecodedJwt {
  const trimmed = token.trim();
  const parts = trimmed.split('.');
  if (parts.length !== 3 || !parts[0] || !parts[1]) {
    throw new Error('Enter a valid three-part JWT (header.payload.signature).');
  }
  const header = JSON.parse(decodeBase64UrlSegment(parts[0])) as unknown;
  const payload = JSON.parse(decodeBase64UrlSegment(parts[1])) as unknown;
  if (!header || typeof header !== 'object' || Array.isArray(header)) {
    throw new Error('JWT header must be a JSON object.');
  }
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw new Error('JWT payload must be a JSON object.');
  }
  const p = payload as Record<string, unknown>;
  const exp = typeof p.exp === 'number' && Number.isFinite(p.exp) ? p.exp : undefined;
  return {
    header: header as Record<string, unknown>,
    payload: p,
    signaturePresent: parts[2].length > 0,
    ...(exp !== undefined
      ? {
          expiresAt: new Date(exp * 1000).toISOString(),
          expired: exp * 1000 < Date.now(),
        }
      : {}),
  };
}

export type ParsedTimestamp = {
  unixSeconds: number;
  unixMs: number;
  iso: string;
  utc: string;
  local: string;
};

export function parseTimestamp(input: string): ParsedTimestamp {
  const trimmed = input.trim();
  if (!trimmed) throw new Error('Enter a Unix timestamp or ISO date string.');
  let ms: number;
  if (/^-?\d+(\.\d+)?$/.test(trimmed)) {
    const num = Number(trimmed);
    if (!Number.isFinite(num)) throw new Error('Timestamp number is out of range.');
    ms = Math.abs(num) < 1e12 ? Math.round(num * 1000) : Math.round(num);
  } else {
    ms = Date.parse(trimmed);
  }
  if (!Number.isFinite(ms)) throw new Error('Could not parse date or timestamp.');
  const date = new Date(ms);
  if (Number.isNaN(date.getTime())) throw new Error('Invalid date value.');
  return {
    unixSeconds: Math.floor(ms / 1000),
    unixMs: ms,
    iso: date.toISOString(),
    utc: date.toUTCString(),
    local: date.toLocaleString(),
  };
}

export type RegexMatchResult = {
  index: number;
  value: string;
  groups: string[];
};

export function testRegex(pattern: string, flags: string, text: string, limit = 200): RegexMatchResult[] {
  if (!pattern) return [];
  const sample = text.length > 100_000 ? text.slice(0, 100_000) : text;
  const allowed = [...new Set(flags.replace(/[^gimsuyd]/g, '').split(''))].join('');
  const regex = new RegExp(pattern, allowed.includes('g') ? allowed : allowed + 'g');
  const results: RegexMatchResult[] = [];
  let match: RegExpExecArray | null;
  while ((match = regex.exec(sample)) !== null) {
    results.push({
      index: match.index,
      value: match[0],
      groups: match.slice(1).map(g => g ?? ''),
    });
    if (results.length >= limit) break;
    if (match[0].length === 0) regex.lastIndex += 1;
    if (regex.lastIndex > sample.length) break;
  }
  return results;
}

export type ColorBreakdown = {
  hex: string;
  rgb: string;
  hsl: string;
  r: number;
  g: number;
  b: number;
};

export function convertHexColor(input: string): ColorBreakdown {
  const cleaned = input.trim().replace(/^#/, '');
  const full = cleaned.length === 3
    ? cleaned.split('').map(ch => ch + ch).join('')
    : cleaned;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) {
    throw new Error('Enter a 3-digit or 6-digit hex color (e.g. #4d8b74).');
  }
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const delta = max - min;
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (delta !== 0) {
    s = l > 0.5 ? delta / (2 - max - min) : delta / (max + min);
    if (max === rn) h = ((gn - bn) / delta + (gn < bn ? 6 : 0)) / 6;
    else if (max === gn) h = ((bn - rn) / delta + 2) / 6;
    else h = ((rn - gn) / delta + 4) / 6;
  }
  return {
    hex: `#${full.toLowerCase()}`,
    rgb: `rgb(${r}, ${g}, ${b})`,
    hsl: `hsl(${Math.round(h * 360)}, ${Math.round(s * 100)}%, ${Math.round(l * 100)}%)`,
    r,
    g,
    b,
  };
}

export function relativeLuminance(hex: string): number {
  const { r, g, b } = convertHexColor(hex);
  const channel = (v: number) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

export function contrastRatio(fg: string, bg: string): number {
  const l1 = relativeLuminance(fg);
  const l2 = relativeLuminance(bg);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

export function contrastText(hex: string): string {
  try {
    return relativeLuminance(hex) > 0.42 ? '#0e1318' : '#ffffff';
  } catch {
    return '#ffffff';
  }
}

export function hexSoftTint(hex: string, alpha = 0.16): string {
  try {
    const { r, g, b } = convertHexColor(hex);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  } catch {
    return 'var(--accent-soft)';
  }
}

export function formatHtmlMarkup(input: string): string {
  const tokens = input
    .trim()
    .replace(/>\s+</g, '><')
    .split(/(<[^>]+>)/g)
    .filter(token => token.length > 0);
  const voidTags = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr']);
  let indent = 0;
  const lines: string[] = [];
  for (const raw of tokens) {
    const token = raw.trim();
    if (!token) continue;
    if (token.startsWith('</')) {
      indent = Math.max(0, indent - 1);
      lines.push(`${'  '.repeat(indent)}${token}`);
    } else if (token.startsWith('<!') || token.startsWith('<?')) {
      lines.push(`${'  '.repeat(indent)}${token}`);
    } else if (token.startsWith('<')) {
      const match = /^<([a-zA-Z0-9-]+)/.exec(token);
      const tag = match?.[1]?.toLowerCase() ?? '';
      lines.push(`${'  '.repeat(indent)}${token}`);
      if (!token.endsWith('/>') && !voidTags.has(tag)) indent += 1;
    } else {
      lines.push(`${'  '.repeat(indent)}${token}`);
    }
  }
  return lines.join('\n');
}

export function formatJsCode(input: string): string {
  let indent = 0;
  let out = '';
  let quote: string | null = null;
  let escaped = false;
  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i];
    if (quote) {
      out += ch;
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'" || ch === '`') {
      quote = ch;
      out += ch;
      continue;
    }
    if (ch === '{' || ch === '[') {
      indent += 1;
      out += `${ch}\n${'  '.repeat(indent)}`;
    } else if (ch === '}' || ch === ']') {
      indent = Math.max(0, indent - 1);
      out = out.trimEnd();
      out += `\n${'  '.repeat(indent)}${ch}`;
    } else if (ch === ';') {
      out += `;\n${'  '.repeat(indent)}`;
    } else if (ch === '\n' || ch === '\r') {
      if (!out.endsWith('\n')) out += `\n${'  '.repeat(indent)}`;
    } else if (ch === ' ' || ch === '\t') {
      if (!out.endsWith(' ') && !out.endsWith('\n')) out += ' ';
    } else {
      out += ch;
    }
  }
  return out
    .split('\n')
    .map(line => line.trimEnd())
    .filter((line, idx, arr) => line !== '' || arr[idx - 1] !== '')
    .join('\n')
    .trim();
}

function escapeCsvCell(value: unknown): string {
  const raw = String(value ?? '');
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function requestsToCsv(
  rows: Array<{ method: string; url: string; status?: number; error?: string; result: string; type: string; elapsed?: number }>,
): string {
  const header = ['Method', 'URL', 'Status', 'Type', 'ElapsedMs'].join(',');
  const lines = rows.map(row =>
    [
      escapeCsvCell(row.method),
      escapeCsvCell(row.url),
      escapeCsvCell(row.error ?? row.status ?? row.result),
      escapeCsvCell(row.type),
      escapeCsvCell(row.elapsed ?? ''),
    ].join(','),
  );
  return [header, ...lines].join('\n');
}

export type MarkdownBlock =
  | { type: 'heading'; level: number; text: string }
  | { type: 'paragraph'; text: string }
  | { type: 'blockquote'; text: string }
  | { type: 'list'; ordered: boolean; items: string[] }
  | { type: 'code'; lang: string; code: string }
  | { type: 'hr' };

export function parseMarkdownBlocks(input: string): MarkdownBlock[] {
  const lines = input.replace(/\r\n/g, '\n').split('\n');
  const blocks: MarkdownBlock[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) {
      i += 1;
      continue;
    }
    const fenceMatch = /^```(\w*)/.exec(line.trim());
    if (fenceMatch) {
      const lang = fenceMatch[1] ?? '';
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i += 1;
      }
      i += 1;
      blocks.push({ type: 'code', lang, code: codeLines.join('\n') });
      continue;
    }
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(line.trim())) {
      blocks.push({ type: 'hr' });
      i += 1;
      continue;
    }
    const headingMatch = /^(#{1,6})\s+(.*)$/.exec(line);
    if (headingMatch) {
      blocks.push({ type: 'heading', level: headingMatch[1].length, text: headingMatch[2] });
      i += 1;
      continue;
    }
    if (line.trimStart().startsWith('>')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trimStart().startsWith('>')) {
        quoteLines.push(lines[i].trimStart().replace(/^>\s?/, ''));
        i += 1;
      }
      blocks.push({ type: 'blockquote', text: quoteLines.join('\n') });
      continue;
    }
    if (/^\s*[-*+]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*[-*+]\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*[-*+]\s+/, ''));
        i += 1;
      }
      blocks.push({ type: 'list', ordered: false, items });
      continue;
    }
    if (/^\s*\d+\.\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*\d+\.\s+/, ''));
        i += 1;
      }
      blocks.push({ type: 'list', ordered: true, items });
      continue;
    }
    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !/^(#{1,6}\s+|```|>|\s*[-*+]\s+|\s*\d+\.\s+|(-{3,}|\*{3,}|_{3,})$)/.test(lines[i])
    ) {
      paraLines.push(lines[i]);
      i += 1;
    }
    blocks.push({ type: 'paragraph', text: paraLines.join(' ') });
  }
  return blocks;
}
