/**
 * QR decoding with the bundled jsQR library (Apache-2.0, cozmo/jsQR).
 * Used for verify-before-download, for scanning image files, and as the
 * camera fallback where the browser has no BarcodeDetector. Runs locally.
 */
import jsQRModule from 'jsqr';

const jsQR = typeof jsQRModule === 'function' ? jsQRModule : jsQRModule.default;

/**
 * Decode a QR code from RGBA pixels.
 * @param {Uint8ClampedArray} rgba width * height * 4 bytes
 * @param {number} width
 * @param {number} height
 * @param {{invert?: 'dontInvert'|'onlyInvert'|'attemptBoth'|'invertFirst'}} [opts]
 * @returns {{text: string, bytes: number[], version: number}|null}
 */
export function decodeRgba(rgba, width, height, { invert = 'attemptBoth' } = {}) {
  // jsQR 1.4 crashes on 'onlyInvert' (it never builds the inverted image), so
  // use 'invertFirst', which tries the inverted image first and then the normal one.
  const mode = invert === 'onlyInvert' ? 'invertFirst' : invert;
  const res = jsQR(rgba, width, height, { inversionAttempts: mode });
  if (!res) return null;
  return { text: res.data, bytes: Array.from(res.binaryData || []), version: res.version };
}

/**
 * Does a decoded result match the text we encoded? Compares the decoded text,
 * falling back to the raw bytes read as UTF-8 (for decoders that guess a
 * different text encoding).
 */
export function matchesPayload(expected, decoded) {
  if (!decoded) return false;
  if (decoded.text === expected) return true;
  try {
    if (decoded.bytes?.length) return new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(decoded.bytes)) === expected;
  } catch {
    /* not UTF-8 */
  }
  return false;
}
