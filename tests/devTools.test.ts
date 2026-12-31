import { describe, expect, it } from 'vitest';
import {
  convertHexColor,
  decodeBase64Utf8,
  decodeJwt,
  diffJson,
  encodeBase64Utf8,
  formatHtmlMarkup,
  formatJsCode,
  parseMarkdownBlocks,
  parseTimestamp,
  requestsToCsv,
  testRegex,
} from '../src/shared/devTools';

describe('developer utilities', () => {
  it('diffs nested JSON objects and arrays accurately', () => {
    const entries = diffJson(
      { a: 1, b: 'old', nested: { keep: true, drop: 'x' }, list: [1, 2] },
      { a: 1, b: 'new', c: true, nested: { keep: true }, list: [1, 3, 4] },
    );
    expect(entries).toEqual([
      { path: '$.b', kind: 'changed', before: 'old', after: 'new' },
      { path: '$.nested.drop', kind: 'removed', before: 'x' },
      { path: '$.list[1]', kind: 'changed', before: 2, after: 3 },
      { path: '$.list[2]', kind: 'added', after: 4 },
      { path: '$.c', kind: 'added', after: true },
    ]);
  });

  it('round-trips UTF-8 text through Base64', () => {
    const sample = 'Aster — browser 🌐 café';
    expect(decodeBase64Utf8(encodeBase64Utf8(sample))).toBe(sample);
  });

  it('decodes valid JWTs without exposing or verifying secrets', () => {
    const header = encodeBase64Utf8(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).replace(/=+$/, '');
    const payload = encodeBase64Utf8(JSON.stringify({ sub: 'user-1', exp: 4102444800 })).replace(/=+$/, '');
    const decoded = decodeJwt(`${header}.${payload}.sig`);
    expect(decoded.header.alg).toBe('HS256');
    expect(decoded.payload.sub).toBe('user-1');
    expect(decoded.signaturePresent).toBe(true);
    expect(decoded.expired).toBe(false);
    expect(() => decodeJwt('not-a-jwt')).toThrow();
  });

  it('parses Unix seconds, Unix ms, and ISO dates', () => {
    expect(parseTimestamp('1767225600').iso).toBe('2026-01-01T00:00:00.000Z');
    expect(parseTimestamp('1767225600000').unixSeconds).toBe(1767225600);
    expect(parseTimestamp('2026-01-01T00:00:00.000Z').unixSeconds).toBe(1767225600);
    expect(() => parseTimestamp('invalid-date')).toThrow();
  });

  it('matches regex patterns safely without infinite loops on zero-length matches', () => {
    const matches = testRegex('(\\w+)=(\\d+)', 'g', 'a=1 b=22');
    expect(matches).toHaveLength(2);
    expect(matches[1]).toEqual({ index: 4, value: 'b=22', groups: ['b', '22'] });
    const zeroLen = testRegex('', 'g', 'abc');
    expect(zeroLen).toEqual([]);
  });

  it('converts 3-digit and 6-digit hex colors to RGB and HSL', () => {
    expect(convertHexColor('#fff')).toEqual({
      hex: '#ffffff',
      rgb: 'rgb(255, 255, 255)',
      hsl: 'hsl(0, 0%, 100%)',
      r: 255,
      g: 255,
      b: 255,
    });
    expect(convertHexColor('#4d8b74').rgb).toBe('rgb(77, 139, 116)');
    expect(() => convertHexColor('blue')).toThrow();
  });

  it('formats HTML and JavaScript cleanly', () => {
    expect(formatHtmlMarkup('<div><p>Hello</p><br/></div>')).toBe('<div>\n  <p>\n    Hello\n  </p>\n  <br/>\n</div>');
    expect(formatJsCode('if(ok){run();}')).toContain('  run();');
  });

  it('neutralizes formula prefixes in CSV exports', () => {
    const csv = requestsToCsv([
      { method: 'GET', url: 'https://example.com', status: 200, result: 'ok', type: 'fetch', elapsed: 42 },
      { method: 'POST', url: '=SUM(A1:A2)', error: '+err', result: 'error', type: 'xhr' },
    ]);
    expect(csv).toContain('"\'=SUM(A1:A2)"');
    expect(csv).toContain('"\'+err"');
  });

  it('parses Markdown into safe structured blocks', () => {
    const blocks = parseMarkdownBlocks('# Title\n\nParagraph\n\n> Quote\n\n- One\n- Two\n\n```ts\nconst x = 1;\n```\n\n---');
    expect(blocks.map(b => b.type)).toEqual(['heading', 'paragraph', 'blockquote', 'list', 'code', 'hr']);
  });
});
