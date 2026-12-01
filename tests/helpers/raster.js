/**
 * Tiny software rasteriser for tests: paints QRaft shapes (rects with
 * per-corner radii, circles; even-odd fill) into an RGBA buffer, so the
 * encode -> render -> decode round trip can run in Node without a canvas.
 */
import { parseHex } from '../../src/lib/contrast.js';

function inRect(p, x, y) {
  if (x < p.x || x > p.x + p.w || y < p.y || y > p.y + p.h) return false;
  const [tl, tr, br, bl] = p.r;
  const corner = (r, cx, cy, inX, inY) => (r > 0 && inX && inY ? (x - cx) ** 2 + (y - cy) ** 2 <= r * r : true);
  return (
    corner(tl, p.x + tl, p.y + tl, x < p.x + tl, y < p.y + tl) &&
    corner(tr, p.x + p.w - tr, p.y + tr, x > p.x + p.w - tr, y < p.y + tr) &&
    corner(br, p.x + p.w - br, p.y + p.h - br, x > p.x + p.w - br, y > p.y + p.h - br) &&
    corner(bl, p.x + bl, p.y + p.h - bl, x < p.x + bl, y > p.y + p.h - bl)
  );
}

const inPrim = (p, x, y) => (p.t === 'circle' ? (x - p.cx) ** 2 + (y - p.cy) ** 2 <= p.r * p.r : inRect(p, x, y));

/**
 * @param {{width:number, prims:object[]}} shapes
 * @param {{fg:string,bg:string}} colors
 * @param {number} ppm pixels per module
 * @returns {{data: Uint8ClampedArray, width: number, height: number}}
 */
export function rasterize(shapes, { fg, bg }, ppm) {
  const px = shapes.width * ppm;
  const data = new Uint8ClampedArray(px * px * 4);
  const F = parseHex(fg);
  const B = parseHex(bg);
  // Bucket primitives by module row for speed.
  const rows = Array.from({ length: shapes.width }, () => []);
  for (const p of shapes.prims) {
    const top = p.t === 'circle' ? p.cy - p.r : p.y;
    const bottom = p.t === 'circle' ? p.cy + p.r : p.y + p.h;
    for (let r = Math.max(0, Math.floor(top)); r < Math.min(shapes.width, Math.ceil(bottom)); r++) rows[r].push(p);
  }
  for (let j = 0; j < px; j++) {
    const y = (j + 0.5) / ppm;
    const bucket = rows[Math.floor(y)] || [];
    for (let i = 0; i < px; i++) {
      const x = (i + 0.5) / ppm;
      let n = 0;
      for (const p of bucket) if (inPrim(p, x, y)) n++;
      setPixel(data, (j * px + i) * 4, n % 2 ? F : B);
    }
  }
  return { data, width: px, height: px };
}

function setPixel(d, o, c) {
  d[o] = c[0];
  d[o + 1] = c[1];
  d[o + 2] = c[2];
  d[o + 3] = 255;
}

/** Paint a solid square over part of an image (simulates a logo). */
export function paintBox(img, x, y, w, h, hex) {
  const c = parseHex(hex);
  for (let j = Math.max(0, y); j < Math.min(img.height, y + h); j++) {
    for (let i = Math.max(0, x); i < Math.min(img.width, x + w); i++) setPixel(img.data, (j * img.width + i) * 4, c);
  }
}
