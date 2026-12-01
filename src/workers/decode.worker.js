/**
 * Background QR decoder (jsQR) so verifying large codes and scanning camera
 * frames never freezes the page. Receives RGBA pixels, replies with the text.
 * Workers inherit the page's Content-Security-Policy: no network access.
 */
import { decodeRgba } from '../lib/decode.js';

self.onmessage = (e) => {
  const { id, width, height, buffer, invert } = e.data || {};
  let result = null;
  let error = null;
  try {
    result = decodeRgba(new Uint8ClampedArray(buffer), width, height, { invert: invert || 'attemptBoth' });
  } catch (err) {
    error = String(err?.message || err);
  }
  self.postMessage({ id, result, error });
};
