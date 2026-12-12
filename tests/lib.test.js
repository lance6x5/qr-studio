import { describe, it, expect } from 'vitest';
import { contrastRatio, checkColors, normalizeHex, luminance } from '../src/lib/contrast.js';
import { INKS, inkFor } from '../src/lib/inks.js';
import { alignmentCenters, buildShapes, toSvg, shapesToPath, primPath, normalizeStyle, effectiveEcc, pixelGrid, inFinder, isSafeLogoDataUrl, DEFAULT_STYLE } from '../src/lib/render.js';
import { parseCsv, parseCsvRecords, detectDelimiter, toCsv, csvCell } from '../src/lib/csv.js';
import { crc32, createZip, readStoredZip, safeFileName } from '../src/lib/zip.js';
import { csvToJobs, normalizeType, SAMPLE_CSV, MAX_ROWS, recordsToJobs } from '../src/lib/batch.js';
import { buildIssueUrl, trimEnvironment } from '../src/common/feedback.js';

/** A fake matrix: dark where the predicate is true. */
const fakeMatrix = (size, dark) => ({ size, isDark: (r, c) => r >= 0 && c >= 0 && r < size && c < size && dark(r, c) });

describe('contrast check', () => {
  it('computes WCAG ratios', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 5);
    expect(contrastRatio('#fff', '#fff')).toBeCloseTo(1, 5);
    expect(contrastRatio('#777777', '#ffffff')).toBeCloseTo(4.48, 1);
    expect(luminance('nope')).toBeNaN();
  });

  it('passes dark on light, warns on low contrast and inverted codes', () => {
    expect(checkColors('#111827', '#ffffff').level).toBe('ok');
    expect(checkColors('#888888', '#ffffff').level).toBe('caution');
    expect(checkColors('#cccccc', '#ffffff').level).toBe('danger');
    const inv = checkColors('#ffffff', '#000000');
    expect(inv.inverted).toBe(true);
    expect(inv.level).toBe('danger');
    expect(checkColors('#000000', '#333333').level).toBe('danger');
    expect(checkColors('zzz', '#fff').level).toBe('danger');
  });

  it('normalises hex colours', () => {
    expect(normalizeHex('#ABC')).toBe('#aabbcc');
    expect(normalizeHex('0b6157')).toBe('#0b6157');
    expect(normalizeHex('red')).toBeNull();
  });
});

describe('renderer', () => {
  const all = fakeMatrix(21, () => true);

  it('skips finder areas and draws finders as nested shapes', () => {
    expect(inFinder(21, 0, 0)).toBe(true);
    expect(inFinder(21, 6, 14)).toBe(true);
    expect(inFinder(21, 14, 14)).toBe(false);
    const s = buildShapes(all, { dots: 'dots', corners: 'square', quiet: 4 });
    expect(s.width).toBe(29);
    const circles = s.prims.filter((p) => p.t === 'circle');
    // 21*21 modules minus 3 finder blocks of 49
    expect(circles.length).toBe(21 * 21 - 3 * 49);
    expect(s.prims.filter((p) => p.t === 'rect').length).toBe(9);
  });

  it('knows the alignment pattern positions', () => {
    expect(alignmentCenters(21)).toEqual([]);
    expect(alignmentCenters(25)).toEqual([[18, 18]]);
    expect(alignmentCenters(45)).toEqual([[6, 22], [22, 6], [22, 22], [22, 38], [38, 22], [38, 38]]);
    expect(alignmentCenters(145).length).toBe(6 * 6 - 3);
    expect(alignmentCenters(177).length).toBe(7 * 7 - 3);
  });

  it('draws alignment patterns as solid shapes for dot styles', () => {
    const m = fakeMatrix(25, () => true);
    const s = buildShapes(m, { dots: 'dots', corners: 'square', quiet: 0 });
    // 3 finders x 3 rects + 1 alignment x 3 rects; dots skip the 5x5 alignment area
    expect(s.prims.filter((p) => p.t === 'rect').length).toBe(12);
    expect(s.prims.filter((p) => p.t === 'circle').length).toBe(25 * 25 - 3 * 49 - 25);
  });

  it('square style merges horizontal runs', () => {
    const s = buildShapes(fakeMatrix(21, (r) => r === 10), { dots: 'square', quiet: 0 });
    const runs = s.prims.filter((p) => p.t === 'rect' && p.h === 1);
    expect(runs).toHaveLength(1);
    expect(runs[0]).toMatchObject({ x: 0, y: 10, w: 21 });
  });

  it('fluid style rounds only outer corners', () => {
    const single = buildShapes(fakeMatrix(21, (r, c) => r === 10 && c === 10), { dots: 'fluid', quiet: 0 });
    expect(single.prims.at(-1).r).toEqual([0.5, 0.5, 0.5, 0.5]);
    const pair = buildShapes(fakeMatrix(21, (r, c) => r === 10 && (c === 10 || c === 11)), { dots: 'fluid', quiet: 0 });
    const [a, b] = pair.prims.slice(-2);
    expect(a.r).toEqual([0.5, 0, 0, 0.5]);
    expect(b.r).toEqual([0, 0.5, 0.5, 0]);
  });

  it('clears the centre for a logo', () => {
    const s = buildShapes(all, { dots: 'dots', quiet: 4 }, { logoRatio: 0.2 });
    expect(s.logo).toMatchObject({ x: 4 + 8, w: 5 });
    const inLogo = s.prims.filter((p) => p.t === 'circle' && p.cx > s.logo.x && p.cx < s.logo.x + s.logo.w && p.cy > s.logo.y && p.cy < s.logo.y + s.logo.h);
    expect(inLogo).toHaveLength(0);
  });

  it('writes valid, self-contained SVG', () => {
    const s = buildShapes(all, { dots: 'rounded', corners: 'circle', quiet: 2 });
    const svg = toSvg(s, { fg: '#0B6157', bg: '#fff' }, { pixelSize: 500, title: 'Wi-Fi <QR> & "code"' });
    expect(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 25 25" width="500" height="500"')).toBe(true);
    expect(svg).toContain('fill="#0b6157" fill-rule="evenodd"');
    expect(svg).toContain('<title>Wi-Fi &lt;QR> &amp; &quot;code&quot;</title>');
    expect(svg).not.toMatch(/<script|href="http|style=/);
    const print = toSvg(s, { fg: '#000', bg: '#fff' }, { printMm: 40 });
    expect(print).toContain('width="40mm" height="40mm"');
  });

  it('only embeds safe data: logo URLs', () => {
    const s = buildShapes(all, {}, { logoRatio: 0.2 });
    expect(toSvg(s, { fg: '#000', bg: '#fff' }, { logoDataUrl: 'data:image/png;base64,iVBORw0KGgo=' })).toContain('<image ');
    expect(toSvg(s, { fg: '#000', bg: '#fff' }, { logoDataUrl: 'https://evil.example/x.png' })).not.toContain('<image');
    expect(isSafeLogoDataUrl('data:image/svg+xml;base64,PHN2Zz4=')).toBe(true);
    expect(isSafeLogoDataUrl('data:text/html;base64,PHN2Zz4=')).toBe(false);
    expect(isSafeLogoDataUrl('data:image/png;base64,"><script>')).toBe(false);
  });

  it('path data is compact and closed', () => {
    expect(primPath({ t: 'rect', x: 1, y: 2, w: 3, h: 1, r: [0, 0, 0, 0] })).toBe('M1 2h3v1h-3z');
    expect(primPath({ t: 'circle', cx: 1.5, cy: 1.5, r: 0.45 })).toBe('M1.05 1.5a0.45 0.45 0 1 0 0.9 0a0.45 0.45 0 1 0 -0.9 0z');
    expect(primPath({ t: 'rect', x: 0, y: 0, w: 1, h: 1, r: [0.5, 0, 0, 0] })).toMatch(/^M0\.5 0H1V1H0V0\.5A0\.5 0\.5 0 0 1 0\.5 0Z$/);
    expect(shapesToPath([])).toBe('');
  });

  it('normalises styles and error correction', () => {
    expect(normalizeStyle({ fg: 'nope', dots: 'stars', quiet: 99, size: 1, logoRatio: 0.9 })).toMatchObject({ fg: '#1f1c18', dots: 'square', quiet: 10, size: 128, logoRatio: 0.3 });
    expect(effectiveEcc('L', true)).toBe('H');
    expect(effectiveEcc('Q', false)).toBe('Q');
    expect(pixelGrid(1024, 29)).toEqual({ ppm: 35, pixels: 1015 });
    expect(pixelGrid(10, 29)).toEqual({ ppm: 1, pixels: 29 });
  });
});

describe('CSV', () => {
  it('parses quotes, escaped quotes, CRLF and BOM', () => {
    expect(parseCsv('﻿a,b\r\n"x, y","say ""hi"""\r\n\r\n3,\n')).toEqual([['a', 'b'], ['x, y', 'say "hi"'], ['3', '']]);
    expect(parseCsv('a,"multi\nline"\n')).toEqual([['a', 'multi\nline']]);
  });

  it('detects semicolon and tab delimiters', () => {
    expect(detectDelimiter('a;b;c\n1;2;3')).toBe(';');
    expect(detectDelimiter('a\tb\n1\t2')).toBe('\t');
    expect(detectDelimiter('single')).toBe(',');
    expect(parseCsvRecords('Type;URL\nurl;https://x.y').records).toEqual([{ type: 'url', url: 'https://x.y' }]);
  });

  it('writes CSV and defuses spreadsheet formulas', () => {
    expect(csvCell('=HYPERLINK("x")')).toBe('"\'=HYPERLINK(""x"")"');
    expect(toCsv([['a', 'b,c'], [1, '']])).toBe('a,"b,c"\r\n1,\r\n');
  });
});

describe('ZIP', () => {
  it('crc32 matches the standard check value', () => {
    expect(crc32(new TextEncoder().encode('123456789'))).toBe(0xcbf43926);
  });

  it('writes a readable stored archive with UTF-8 names', () => {
    const zip = createZip([{ name: 'a.txt', data: 'hello' }, { name: 'café.png', data: new Uint8Array([1, 2, 3]) }], new Date(2026, 10, 27, 12, 0, 0));
    const entries = readStoredZip(zip);
    expect(entries.map((e) => e.name)).toEqual(['a.txt', 'café.png']);
    expect(entries.every((e) => e.crcOk)).toBe(true);
    expect(new TextDecoder().decode(entries[0].data)).toBe('hello');
    const v = new DataView(zip.buffer);
    expect(v.getUint32(zip.length - 22, true)).toBe(0x06054b50);
    expect(v.getUint16(zip.length - 22 + 10, true)).toBe(2);
  });

  it('makes safe, unique file names', () => {
    const used = new Set();
    expect(safeFileName('../etc/passwd', used)).toBe('etc-passwd');
    expect(safeFileName('Menu', used)).toBe('Menu');
    expect(safeFileName('menu', used)).toBe('menu-2');
    expect(safeFileName('  ', used)).toBe('qr-code');
    expect(safeFileName('CON', used)).toBe('qr-code-2');
    expect(safeFileName('a:b*c?', used)).toBe('a-b-c');
  });
});

describe('batch jobs', () => {
  it('turns the sample CSV into valid jobs', () => {
    const { jobs } = csvToJobs(SAMPLE_CSV);
    expect(jobs.map((j) => j.type)).toEqual(['url', 'text', 'wifi', 'vcard', 'phone']);
    expect(jobs.every((j) => j.text && !j.error)).toBe(true);
    expect(jobs[0].name).toBe('001-menu');
    expect(jobs[2].text).toBe('WIFI:T:WPA;S:Cafe Guest;P:coffee-time-2026;;');
  });

  it('infers types, reports bad rows and caps the row count', () => {
    const { jobs } = csvToJobs('url,filename\nexample.com,a\nnot a url,b\n');
    expect(jobs[0]).toMatchObject({ type: 'url', text: 'https://example.com', row: 2 });
    expect(jobs[1].error).toBeTruthy();
    expect(csvToJobs('data\nhello').jobs[0]).toMatchObject({ type: 'text', text: 'hello' });
    expect(csvToJobs('type,text\nbanana,x').jobs[0].error).toMatch(/Unknown type/);
    expect(normalizeType('Wi-Fi')).toBe('wifi');
    expect(normalizeType('Contact')).toBe('vcard');
    const many = recordsToJobs(Array.from({ length: MAX_ROWS + 5 }, (_, i) => ({ text: `n${i}` })));
    expect(many.jobs).toHaveLength(MAX_ROWS);
    expect(many.truncated).toBe(true);
  });
});

describe('feedback URLs', () => {
  it('builds pre-filled issue URLs with only version, page and browser', () => {
    const url = buildIssueUrl('bug', { version: '1.0.0', userAgent: 'Mozilla/5.0 Test', page: 'wifi-qr-code-generator' });
    expect(url.startsWith('https://github.com/lance6x5/qr-studio/issues/new?')).toBe(true);
    const q = new URL(url).searchParams;
    expect(q.get('template')).toBe('bug_report.yml');
    expect(q.get('title')).toBe('[Bug]: ');
    expect(q.get('version')).toBe('1.0.0');
    expect(q.get('page')).toBe('wifi-qr-code-generator');
    expect(q.get('environment')).toBe('Mozilla/5.0 Test');
    expect(url).not.toContain('+');
  });

  it('feature requests omit the environment; odd page ids are dropped', () => {
    const q = new URL(buildIssueUrl('feature', { version: '1.0.0', userAgent: 'UA', page: 'WIFI:S:secret;;' })).searchParams;
    expect(q.get('template')).toBe('feature_request.yml');
    expect(q.get('environment')).toBeNull();
    expect(q.get('page')).toBeNull();
    expect(() => buildIssueUrl('nope')).toThrow();
    expect(trimEnvironment('x'.repeat(300)).length).toBe(160);
  });
});

describe('ink shelf', () => {
  it('every ready-mixed pair is dark ink on light paper that passes the colour check', () => {
    expect(INKS.length).toBeGreaterThanOrEqual(4);
    for (const ink of INKS) {
      const res = checkColors(ink.fg, ink.bg);
      expect(res.level, ink.name).toBe('ok');
      expect(res.ratio).toBeGreaterThanOrEqual(6);
      expect(normalizeHex(ink.fg)).toBe(ink.fg);
      expect(normalizeHex(ink.bg)).toBe(ink.bg);
    }
    expect(new Set(INKS.map((i) => i.id)).size).toBe(INKS.length);
  });

  it('finds the shelf entry for a colour pair, case-insensitively', () => {
    expect(inkFor('#1F1C18', '#FFFFFF')?.id).toBe('press-black');
    expect(inkFor('#123456', '#ffffff')).toBeNull();
  });

  it('the default style uses the first ink on the shelf', () => {
    expect(inkFor(DEFAULT_STYLE.fg, DEFAULT_STYLE.bg)?.id).toBe(INKS[0].id);
  });
});
