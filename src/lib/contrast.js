/**
 * Colour checks for QR codes. Phone cameras need a dark code on a light
 * background with plenty of contrast; inverted (light-on-dark) codes and
 * low-contrast colour pairs fail on many scanners.
 */

/** Parse "#rgb" or "#rrggbb" into [r, g, b] (0-255), or null. */
export function parseHex(hex) {
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(hex).trim());
  if (!m) return null;
  let h = m[1];
  if (h.length === 3) h = h.replace(/./g, (c) => c + c);
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
}

/** Normalise any accepted hex colour to lower-case "#rrggbb", or null. */
export function normalizeHex(hex) {
  const rgb = parseHex(hex);
  return rgb ? `#${rgb.map((v) => v.toString(16).padStart(2, '0')).join('')}` : null;
}

/** WCAG relative luminance of a hex colour (0 = black, 1 = white). */
export function luminance(hex) {
  const rgb = parseHex(hex);
  if (!rgb) return NaN;
  const [r, g, b] = rgb.map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG contrast ratio between two hex colours (1 to 21). */
export function contrastRatio(a, b) {
  const la = luminance(a);
  const lb = luminance(b);
  if (Number.isNaN(la) || Number.isNaN(lb)) return NaN;
  const [hi, lo] = la > lb ? [la, lb] : [lb, la];
  return (hi + 0.05) / (lo + 0.05);
}

/** Below this ratio a code is likely to fail; below GOOD it may fail in poor light or print. */
export const MIN_RATIO = 3;
export const GOOD_RATIO = 4.5;

/**
 * Check a foreground/background pair for scannability.
 * @param {string} fg code colour
 * @param {string} bg background colour
 * @returns {{ratio: number, level: 'ok'|'caution'|'danger', inverted: boolean, messages: string[]}}
 */
export function checkColors(fg, bg) {
  const ratio = contrastRatio(fg, bg);
  const messages = [];
  if (Number.isNaN(ratio)) return { ratio, level: 'danger', inverted: false, messages: ['Pick valid colours.'] };
  const inverted = luminance(fg) > luminance(bg);
  let level = 'ok';
  if (inverted) {
    level = 'danger';
    messages.push('The code is lighter than its background. Many phone cameras cannot read inverted codes: use a dark code on a light background.');
  }
  if (ratio < MIN_RATIO) {
    level = 'danger';
    messages.push(`Contrast is only ${ratio.toFixed(1)}:1. This may not scan: aim for at least ${GOOD_RATIO}:1.`);
  } else if (ratio < GOOD_RATIO) {
    if (level === 'ok') level = 'caution';
    messages.push(`Contrast is ${ratio.toFixed(1)}:1. It may not scan in poor light or when printed: ${GOOD_RATIO}:1 or more is safer.`);
  }
  if (luminance(bg) < 0.5 && !inverted) {
    if (level === 'ok') level = 'caution';
    messages.push('A light background (white or near-white) scans most reliably.');
  }
  return { ratio, level, inverted, messages };
}
