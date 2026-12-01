/**
 * Encode -> render -> decode round trips with the real bundled libraries
 * (qrcode + jsQR): every payload type, every dot and corner style, a centre
 * logo, and the failure cases that verify-before-download must catch.
 */
import { describe, it, expect } from 'vitest';
import { encodeQr } from '../src/lib/encode.js';
import { buildShapes, DOT_STYLES, CORNER_STYLES, effectiveEcc, logoBox } from '../src/lib/render.js';
import { decodeRgba, matchesPayload } from '../src/lib/decode.js';
import { buildPayload } from '../src/lib/payloads.js';
import { TYPES } from '../src/lib/types.js';
import { rasterize, paintBox } from './helpers/raster.js';

const BLACK_ON_WHITE = { fg: '#111827', bg: '#ffffff' };

function roundTrip(text, style = {}, colors = BLACK_ON_WHITE, { ppm = 6, ecc = 'M', logoRatio = 0, invert = 'dontInvert' } = {}) {
  const m = encodeQr(text, { ecc: effectiveEcc(ecc, logoRatio > 0) });
  const shapes = buildShapes(m, { quiet: 4, ...style }, { logoRatio });
  const img = rasterize(shapes, colors, ppm);
  if (shapes.logo) {
    // Simulate a logo: a solid mid-red square over the cleared centre.
    const { x, y, w, h } = shapes.logo;
    paintBox(img, Math.round(x * ppm), Math.round(y * ppm), Math.round(w * ppm), Math.round(h * ppm), '#d03030');
  }
  return { m, decoded: decodeRgba(img.data, img.width, img.height, { invert }) };
}

describe('encodeQr', () => {
  it('produces a square matrix with the version size 17 + 4v', () => {
    const m = encodeQr('https://example.com', { ecc: 'M' });
    expect(m.size).toBe(17 + 4 * m.version);
    expect(m.isDark(0, 0)).toBe(true); // finder corner
    expect(m.isDark(-1, 0)).toBe(false);
  });

  it('gives a friendly error when the content is too long', () => {
    expect(() => encodeQr('x'.repeat(5000), { ecc: 'H' })).toThrow(/Too much content/);
  });

  it('higher error correction makes the code denser', () => {
    const text = 'https://example.com/some/longer/path?with=query';
    expect(encodeQr(text, { ecc: 'H' }).size).toBeGreaterThan(encodeQr(text, { ecc: 'L' }).size);
  });
});

describe('round trip: every QR type', () => {
  for (const t of TYPES) {
    it(`${t.id} sample decodes back exactly`, () => {
      const res = buildPayload(t.id, t.sample);
      expect(res.ok).toBe(true);
      const { decoded } = roundTrip(res.text);
      expect(matchesPayload(res.text, decoded)).toBe(true);
    });
  }

  it('Wi-Fi with every special character survives', () => {
    const res = buildPayload('wifi', { ssid: 'My "Home";Net:5G,\\', password: 'p;a,s:s"w\\ord!', encryption: 'WPA' });
    const { decoded } = roundTrip(res.text);
    expect(decoded.text).toBe(res.text);
  });

  it('UTF-8 text (accents, CJK, emoji) survives', () => {
    const text = 'Café 東京 🚀 naïve – “quotes”';
    const { decoded } = roundTrip(text);
    expect(matchesPayload(text, decoded)).toBe(true);
  });

  it('long URL at error correction L', () => {
    const text = `https://example.com/${'a'.repeat(900)}`;
    const { decoded } = roundTrip(text, {}, BLACK_ON_WHITE, { ecc: 'L', ppm: 4 });
    expect(decoded?.text).toBe(text);
  });
});

describe('round trip: styles', () => {
  const text = 'https://lance6x5.github.io/qr-studio/';
  // Small (6 px) and large (24 px per module) renders: at large sizes the gaps
  // between dots are real pixels, which is what the browser downloads.
  for (const dots of DOT_STYLES) {
    for (const corners of CORNER_STYLES) {
      for (const ppm of [6, 24]) {
        it(`dots=${dots} corners=${corners} at ${ppm} px/module`, () => {
          const { decoded } = roundTrip(text, { dots, corners }, BLACK_ON_WHITE, { ppm });
          expect(decoded?.text).toBe(text);
        });
      }
    }
  }

  it('larger versions with several alignment patterns decode in every dot style', () => {
    const long = `https://example.com/${'abcdefghij'.repeat(12)}`;
    for (const dots of DOT_STYLES) {
      const { decoded, m } = roundTrip(long, { dots, corners: 'rounded' }, BLACK_ON_WHITE, { ppm: 16 });
      expect(m.version).toBeGreaterThanOrEqual(7);
      expect(decoded?.text).toBe(long);
    }
  });

  it('brand colours with good contrast decode', () => {
    const { decoded } = roundTrip(text, { dots: 'fluid', corners: 'rounded' }, { fg: '#0b6157', bg: '#fdf6e3' });
    expect(decoded?.text).toBe(text);
  });

  it('a centre logo decodes thanks to error correction H', () => {
    for (const [ratio, dots] of [[0.15, 'square'], [0.22, 'dots'], [0.3, 'square'], [0.3, 'rounded']]) {
      const { decoded, m } = roundTrip(text, { dots, corners: 'circle' }, BLACK_ON_WHITE, { logoRatio: ratio, ppm: 20 });
      expect(m.ecc).toBe('H');
      expect(decoded?.text).toBe(text);
    }
  });

  it('logo box is centred and sized from the ratio', () => {
    const box = logoBox(33, 0.2);
    expect(box.w).toBe(7);
    expect(box.x).toBe(13);
    expect(box.x * 2 + box.w).toBe(33);
  });
});

describe('verify-before-download catches broken designs', () => {
  const text = 'https://example.com/menu';

  it('an inverted (light on dark) code fails the strict check but decodes when inverted', () => {
    const strict = roundTrip(text, {}, { fg: '#ffffff', bg: '#111111' });
    expect(strict.decoded).toBeNull();
    const loose = roundTrip(text, {}, { fg: '#ffffff', bg: '#111111' }, { invert: 'onlyInvert' });
    expect(loose.decoded?.text).toBe(text);
  });

  it('a logo that is too big for error correction L is not decodable', () => {
    const m = encodeQr(text, { ecc: 'L' });
    const shapes = buildShapes(m, { quiet: 4 }, { logoRatio: 0.45 });
    const img = rasterize(shapes, BLACK_ON_WHITE, 6);
    expect(matchesPayload(text, decodeRgba(img.data, img.width, img.height, { invert: 'dontInvert' }))).toBe(false);
  });

  it('a code with almost no contrast does not decode', () => {
    const { decoded } = roundTrip(text, {}, { fg: '#f4f4f4', bg: '#ffffff' });
    expect(matchesPayload(text, decoded)).toBe(false);
  });

  it('matchesPayload rejects different text and accepts the same UTF-8 bytes', () => {
    expect(matchesPayload('abc', { text: 'abd', bytes: [97, 98, 100] })).toBe(false);
    expect(matchesPayload('abc', null)).toBe(false);
    expect(matchesPayload('é', { text: 'Ã©', bytes: [0xc3, 0xa9] })).toBe(true);
  });
});
