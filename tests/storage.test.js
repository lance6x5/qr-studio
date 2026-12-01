import { describe, it, expect } from 'vitest';
import { loadStyle, saveStyle, loadCodes, saveCode, deleteCode, exportData, importData, resetAll, sanitizeCode, KEYS, EXPORT_FORMAT, MAX_CODES } from '../src/lib/storage.js';
import { DEFAULT_STYLE } from '../src/lib/render.js';

/** In-memory Storage with the same API as localStorage. */
function memoryStorage(seed = {}) {
  const m = new Map(Object.entries(seed));
  return {
    get length() {
      return m.size;
    },
    key: (i) => [...m.keys()][i] ?? null,
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k),
    _map: m
  };
}

const wifi = { name: 'Guest', type: 'wifi', fields: { ssid: 'Cafe', password: 'secret123', encryption: 'WPA', hidden: '' }, style: { fg: '#000000' } };

describe('style', () => {
  it('round trips and falls back to defaults on bad data', () => {
    const s = memoryStorage();
    expect(loadStyle(s)).toEqual({ ...DEFAULT_STYLE });
    saveStyle({ ...DEFAULT_STYLE, dots: 'dots', fg: '#123456' }, s);
    expect(loadStyle(s)).toMatchObject({ dots: 'dots', fg: '#123456' });
    s.setItem(KEYS.style, '{not json');
    expect(loadStyle(s)).toEqual({ ...DEFAULT_STYLE });
  });
});

describe('My codes', () => {
  it('saves, updates and deletes', () => {
    const s = memoryStorage();
    const r = saveCode(wifi, s);
    expect(r.ok).toBe(true);
    expect(loadCodes(s)).toHaveLength(1);
    const again = saveCode({ ...r.code, name: 'Renamed' }, s);
    expect(again.ok).toBe(true);
    expect(loadCodes(s).map((c) => c.name)).toEqual(['Renamed']);
    expect(deleteCode(r.code.id, s)).toBe(true);
    expect(loadCodes(s)).toEqual([]);
  });

  it('sanitises records: unknown types, fields and unsafe logos are dropped', () => {
    expect(sanitizeCode({ type: 'evil' })).toBeNull();
    const c = sanitizeCode({ ...wifi, fields: { ...wifi.fields, extra: 'x', ssid: 'ok' }, logo: 'https://evil.example/logo.png', id: '<script>' });
    expect(c.fields.extra).toBeUndefined();
    expect(c.fields.ssid).toBe('ok');
    expect(c.logo).toBe('');
    expect(c.id).toMatch(/^c-/);
  });

  it('reports storage failures instead of throwing', () => {
    const broken = { getItem: () => null, setItem: () => { throw new Error('QuotaExceeded'); } };
    expect(saveCode(wifi, broken).ok).toBe(false);
    const throwing = { getItem: () => { throw new Error('denied'); } };
    expect(loadCodes(throwing)).toEqual([]);
  });

  it('limits the number of saved codes', () => {
    const s = memoryStorage();
    s.setItem(KEYS.codes, JSON.stringify(Array.from({ length: MAX_CODES }, (_, i) => ({ ...wifi, id: `c-${i}` }))));
    expect(saveCode(wifi, s).ok).toBe(false);
  });
});

describe('export / import / reset', () => {
  it('exports everything and imports it into another browser', () => {
    const a = memoryStorage();
    saveCode(wifi, a);
    saveStyle({ ...DEFAULT_STYLE, corners: 'circle' }, a);
    const file = JSON.parse(JSON.stringify(exportData(a, new Date('2026-11-27T00:00:00Z'))));
    expect(file).toMatchObject({ format: EXPORT_FORMAT, version: 1, exportedAt: '2026-11-27T00:00:00.000Z' });
    const b = memoryStorage();
    expect(importData(file, b)).toEqual({ ok: true, imported: 1, skipped: 0 });
    expect(loadCodes(b)[0].fields.ssid).toBe('Cafe');
    expect(loadStyle(b).corners).toBe('circle');
    // Importing again merges by id instead of duplicating.
    importData(file, b);
    expect(loadCodes(b)).toHaveLength(1);
  });

  it('rejects foreign or newer files and skips invalid codes', () => {
    const s = memoryStorage();
    expect(importData({ hello: 1 }, s).ok).toBe(false);
    expect(importData({ format: EXPORT_FORMAT, version: 99 }, s).ok).toBe(false);
    expect(importData({ format: EXPORT_FORMAT, version: 1, codes: [wifi, { type: 'nope' }, null] }, s)).toEqual({ ok: true, imported: 1, skipped: 2 });
  });

  it('reset removes only QRaft keys', () => {
    const s = memoryStorage({ 'other-app': 'keep' });
    saveCode(wifi, s);
    saveStyle(DEFAULT_STYLE, s);
    expect(resetAll(s)).toBe(true);
    expect([...s._map.keys()]).toEqual(['other-app']);
  });
});
