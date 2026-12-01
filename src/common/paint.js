/**
 * Browser rendering and verification of styled QR codes.
 *
 * paintCanvas() fills the same SVG path data that toSvg() writes, using
 * Path2D, so the PNG download is pixel-for-pixel the vector design.
 * verifyCanvas() decodes the finished image locally and checks that it reads
 * back exactly the encoded text; downloads stay disabled until it passes.
 */
import { shapesToPath } from '../lib/render.js';
import { matchesPayload } from '../lib/decode.js';
import { decodeImageData, detectWithBrowser } from './decoder.js';

/**
 * Draw a QR design on a new canvas.
 * @param {{width:number, prims:object[], logo:object|null}} shapes
 * @param {{fg:string, bg:string}} colors
 * @param {number} ppm pixels per module (whole number)
 * @param {HTMLImageElement|ImageBitmap|null} [logoImage]
 * @returns {HTMLCanvasElement}
 */
export function paintCanvas(shapes, { fg, bg }, ppm, logoImage = null) {
  const px = shapes.width * ppm;
  const canvas = document.createElement('canvas');
  canvas.width = px;
  canvas.height = px;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, px, px);
  ctx.save();
  ctx.scale(ppm, ppm);
  ctx.fillStyle = fg;
  ctx.fill(new Path2D(shapesToPath(shapes.prims)), 'evenodd');
  ctx.restore();
  if (shapes.logo && logoImage) {
    const { x, y, w, h } = shapes.logo;
    const pad = Math.min(0.5, w * 0.06);
    const bw = (w - 2 * pad) * ppm;
    const bh = (h - 2 * pad) * ppm;
    const iw = logoImage.naturalWidth || logoImage.width || 1;
    const ih = logoImage.naturalHeight || logoImage.height || 1;
    const scale = Math.min(bw / iw, bh / ih);
    const dw = iw * scale;
    const dh = ih * scale;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(logoImage, (x + pad) * ppm + (bw - dw) / 2, (y + pad) * ppm + (bh - dh) / 2, dw, dh);
  }
  return canvas;
}

/** Downscale a canvas (keeps decoding fast for very large images). */
function scaled(canvas, maxPx) {
  if (canvas.width <= maxPx) return canvas;
  const c = document.createElement('canvas');
  const k = maxPx / canvas.width;
  c.width = Math.round(canvas.width * k);
  c.height = Math.round(canvas.height * k);
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(canvas, 0, 0, c.width, c.height);
  return c;
}

function imageDataOf(canvas) {
  return canvas.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, canvas.width, canvas.height);
}

/**
 * Decode a rendered code and compare it with the expected text.
 * Strict: the normal (non-inverted) image must decode, because many phone
 * cameras cannot read inverted codes.
 *
 * @param {HTMLCanvasElement} canvas the exact image that will be downloaded
 * @param {string} expected the encoded text
 * @param {{small?: HTMLCanvasElement}} [opts] optional small render, checked as a robustness hint
 * @returns {Promise<{ok: boolean, decoders: string[], message: string, smallOk: boolean|null, invertedOnly: boolean}>}
 */
export async function verifyCanvas(canvas, expected, { small } = {}) {
  let img;
  try {
    img = imageDataOf(scaled(canvas, 1400));
  } catch {
    return { ok: false, decoders: [], smallOk: null, invertedOnly: false, message: 'This browser blocked reading the image back (often caused by an SVG logo). Try a PNG or JPG logo.' };
  }
  const decoded = await decodeImageData(img, 'dontInvert');
  const decoders = [];
  if (matchesPayload(expected, decoded)) decoders.push('jsQR');
  const browser = await detectWithBrowser(canvas);
  if (browser && browser.includes(expected)) decoders.push('BarcodeDetector');

  if (!decoders.includes('jsQR')) {
    const inverted = await decodeImageData(img, 'onlyInvert');
    const invertedOnly = matchesPayload(expected, inverted);
    let message;
    if (invertedOnly) message = 'It only reads when inverted (light code on dark). Most phone cameras will fail: use a dark code on a light background.';
    else if (decoded) message = 'It decoded to different text than expected. Try a higher error correction level or a smaller logo.';
    else message = 'It could not be read back. Increase contrast, use the square style, raise error correction, add a quiet zone or shrink the logo.';
    return { ok: false, decoders, smallOk: null, invertedOnly, message };
  }

  let smallOk = null;
  if (small) {
    try {
      smallOk = matchesPayload(expected, await decodeImageData(imageDataOf(small), 'dontInvert'));
    } catch {
      smallOk = null;
    }
  }
  return {
    ok: true,
    decoders,
    smallOk,
    invertedOnly: false,
    message: `Verified: decoded on this device with ${decoders.join(' and ')}, and it matches exactly.`
  };
}

/** canvas.toBlob as a promise. */
export function canvasToBlob(canvas, type = 'image/png') {
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not create the image'))), type));
}

/**
 * Rasterise an SVG document the way a browser displays it and decode it, so
 * the SVG download is checked too (not just the PNG).
 * @returns {Promise<boolean|null>} true/false, or null if the browser would not let us read it back
 */
export async function verifySvg(svg, expected, px = 800) {
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  try {
    const img = await new Promise((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error('SVG did not load'));
      i.src = url;
    });
    const c = document.createElement('canvas');
    c.width = px;
    c.height = px;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0, px, px);
    let data;
    try {
      data = ctx.getImageData(0, 0, px, px);
    } catch {
      return null;
    }
    return matchesPayload(expected, await decodeImageData(data, 'dontInvert'));
  } catch {
    return false;
  } finally {
    URL.revokeObjectURL(url);
  }
}
