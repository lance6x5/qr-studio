/**
 * Punycode decoder (RFC 3492) used to show the real characters behind
 * "xn--" domain labels, so look-alike domains can be spotted.
 * Decode only: QRaft never needs to create punycode.
 */
const BASE = 36;
const T_MIN = 1;
const T_MAX = 26;
const SKEW = 38;
const DAMP = 700;
const INITIAL_BIAS = 72;
const INITIAL_N = 128;

function adapt(delta, numPoints, firstTime) {
  let k = 0;
  delta = firstTime ? Math.floor(delta / DAMP) : delta >> 1;
  delta += Math.floor(delta / numPoints);
  for (; delta > ((BASE - T_MIN) * T_MAX) >> 1; k += BASE) delta = Math.floor(delta / (BASE - T_MIN));
  return Math.floor(k + ((BASE - T_MIN + 1) * delta) / (delta + SKEW));
}

function digitOf(cp) {
  if (cp >= 0x30 && cp <= 0x39) return cp - 22; // 0-9 -> 26-35
  if (cp >= 0x41 && cp <= 0x5a) return cp - 0x41; // A-Z -> 0-25
  if (cp >= 0x61 && cp <= 0x7a) return cp - 0x61; // a-z -> 0-25
  return BASE;
}

/**
 * Decode a punycode string (without the "xn--" prefix).
 * @param {string} input
 * @returns {string}
 * @throws {RangeError} on invalid input
 */
export function decode(input) {
  const output = [];
  let basic = input.lastIndexOf('-');
  if (basic < 0) basic = 0;
  for (let j = 0; j < basic; j++) {
    const cp = input.charCodeAt(j);
    if (cp >= 0x80) throw new RangeError('Invalid punycode (non-basic code point)');
    output.push(cp);
  }
  let n = INITIAL_N;
  let bias = INITIAL_BIAS;
  let i = 0;
  for (let index = basic > 0 ? basic + 1 : 0; index < input.length; ) {
    const oldi = i;
    for (let w = 1, k = BASE; ; k += BASE) {
      if (index >= input.length) throw new RangeError('Invalid punycode (truncated)');
      const digit = digitOf(input.charCodeAt(index++));
      if (digit >= BASE) throw new RangeError('Invalid punycode (bad digit)');
      i += digit * w;
      const t = k <= bias ? T_MIN : k >= bias + T_MAX ? T_MAX : k - bias;
      if (digit < t) break;
      w *= BASE - t;
      if (w > 0x7fffffff) throw new RangeError('Invalid punycode (overflow)');
    }
    const out = output.length + 1;
    bias = adapt(i - oldi, out, oldi === 0);
    n += Math.floor(i / out);
    i %= out;
    if (n > 0x10ffff) throw new RangeError('Invalid punycode (code point out of range)');
    output.splice(i++, 0, n);
  }
  return String.fromCodePoint(...output);
}

/**
 * Convert an ASCII hostname to Unicode, label by label. Labels that fail to
 * decode are left as they are.
 * @param {string} host e.g. "xn--pypal-4ve.com"
 */
export function toUnicode(host) {
  return String(host)
    .split('.')
    .map((label) => {
      if (!/^xn--/i.test(label)) return label;
      try {
        return decode(label.slice(4).toLowerCase());
      } catch {
        return label;
      }
    })
    .join('.');
}
