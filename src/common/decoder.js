/**
 * Promise-based client for the decode worker, with a main-thread fallback
 * when Workers are unavailable. Also wraps the browser's BarcodeDetector,
 * used as a second, independent check where it exists.
 */
import { decodeRgba } from '../lib/decode.js';

let worker = null;
let seq = 0;
const pending = new Map();

function getWorker() {
  if (worker !== null) return worker;
  try {
    worker = new Worker(new URL('../workers/decode.worker.js', import.meta.url), { type: 'module', name: 'qraft-decoder' });
    worker.onmessage = (e) => {
      const { id, result, error } = e.data || {};
      const p = pending.get(id);
      if (!p) return;
      pending.delete(id);
      if (error) p.reject(new Error(error));
      else p.resolve(result);
    };
    worker.onerror = () => {
      for (const p of pending.values()) p.reject(new Error('Decoder stopped'));
      pending.clear();
      worker = false;
    };
  } catch {
    worker = false;
  }
  return worker;
}

/**
 * Decode an ImageData with jsQR.
 * @param {ImageData} img
 * @param {'dontInvert'|'onlyInvert'|'attemptBoth'} [invert]
 * @returns {Promise<{text: string, bytes: number[], version: number}|null>}
 */
export function decodeImageData(img, invert = 'attemptBoth') {
  const local = () => {
    try {
      return decodeRgba(img.data, img.width, img.height, { invert });
    } catch {
      return null;
    }
  };
  const w = getWorker();
  if (!w) return Promise.resolve(local());
  const id = ++seq;
  // Copy so the caller's ImageData stays usable; transfer the copy.
  const buffer = img.data.slice().buffer;
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject });
    w.postMessage({ id, width: img.width, height: img.height, buffer, invert }, [buffer]);
  }).catch(local);
}

let detectorPromise = null;

/** A BarcodeDetector for QR codes, or null when the browser has none. */
export function getBarcodeDetector() {
  if (detectorPromise) return detectorPromise;
  detectorPromise = (async () => {
    try {
      if (!('BarcodeDetector' in globalThis)) return null;
      const formats = await globalThis.BarcodeDetector.getSupportedFormats?.();
      if (Array.isArray(formats) && !formats.includes('qr_code')) return null;
      return new globalThis.BarcodeDetector({ formats: ['qr_code'] });
    } catch {
      return null;
    }
  })();
  return detectorPromise;
}

/**
 * Decode with BarcodeDetector (if any).
 * @param {CanvasImageSource|ImageBitmap|ImageData} source
 * @returns {Promise<string[]|null>} raw values, or null when unavailable
 */
export async function detectWithBrowser(source) {
  const det = await getBarcodeDetector();
  if (!det) return null;
  try {
    const found = await det.detect(source);
    return found.map((b) => b.rawValue).filter((v) => typeof v === 'string');
  } catch {
    return null;
  }
}
