/**
 * QR code renderer: turns a module matrix plus a style into vector shapes,
 * then into SVG markup or an SVG path string that the browser can also fill
 * on a <canvas> (via Path2D), so the PNG and SVG downloads are identical.
 *
 * Coordinates are in modules; the quiet zone is included, so the full image
 * is `size + 2 * quiet` modules wide. Pure functions (no DOM).
 */
import { normalizeHex } from './contrast.js';

export const DOT_STYLES = ['square', 'rounded', 'dots', 'fluid'];
export const CORNER_STYLES = ['square', 'rounded', 'circle'];

export const DEFAULT_STYLE = Object.freeze({
  fg: '#111827',
  bg: '#ffffff',
  dots: 'square',
  corners: 'square',
  quiet: 4,
  ecc: 'M',
  size: 1024,
  printMm: 40,
  logoRatio: 0.22
});

const clamp = (v, lo, hi, d) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d;
};

/** Validate and fill in a style object (unknown values fall back to defaults). */
export function normalizeStyle(style = {}) {
  const d = DEFAULT_STYLE;
  return {
    fg: normalizeHex(style.fg) || d.fg,
    bg: normalizeHex(style.bg) || d.bg,
    dots: DOT_STYLES.includes(style.dots) ? style.dots : d.dots,
    corners: CORNER_STYLES.includes(style.corners) ? style.corners : d.corners,
    quiet: Math.round(clamp(style.quiet, 0, 10, d.quiet)),
    ecc: ['L', 'M', 'Q', 'H'].includes(style.ecc) ? style.ecc : d.ecc,
    size: Math.round(clamp(style.size, 128, 4096, d.size)),
    printMm: Math.round(clamp(style.printMm, 10, 1000, d.printMm)),
    logoRatio: clamp(style.logoRatio, 0.1, 0.3, d.logoRatio)
  };
}

/** Error correction to actually use: raised to H when a centre logo covers part of the code. */
export function effectiveEcc(ecc, hasLogo) {
  return hasLogo ? 'H' : ['L', 'M', 'Q', 'H'].includes(ecc) ? ecc : 'M';
}

/* ------------------------------------------------------------------ */
/* Primitives                                                           */
/* ------------------------------------------------------------------ */
/** @typedef {{t:'rect',x:number,y:number,w:number,h:number,r:[number,number,number,number]}} RectP */
/** @typedef {{t:'circle',cx:number,cy:number,r:number}} CircleP */
/** @typedef {RectP|CircleP} Prim */

const rect = (x, y, w, h, r = 0) => ({ t: 'rect', x, y, w, h, r: Array.isArray(r) ? r : [r, r, r, r] });
const circle = (cx, cy, r) => ({ t: 'circle', cx, cy, r });

/** Is (row, col) inside one of the three 7x7 finder patterns? */
export function inFinder(size, row, col) {
  const near = (v) => v < 7;
  const far = (v) => v >= size - 7;
  return (near(row) && near(col)) || (near(row) && far(col)) || (far(row) && near(col));
}

/**
 * The square area (in module coordinates, without the quiet zone) that a
 * centre logo covers, or null.
 */
export function logoBox(size, ratio) {
  if (!ratio) return null;
  let side = Math.round(size * ratio);
  if (side % 2 !== size % 2) side += 1; // keep it centred on whole modules
  const start = (size - side) / 2;
  return { x: start, y: start, w: side, h: side };
}

/**
 * Centres of the 5x5 alignment patterns for a symbol of this size
 * (ISO/IEC 18004 Annex E; same formula as the qrcode encoder).
 * @returns {[number, number][]} [row, col] pairs
 */
export function alignmentCenters(size) {
  const version = (size - 17) / 4;
  if (!Number.isInteger(version) || version < 2) return [];
  const count = Math.floor(version / 7) + 2;
  const step = size === 145 ? 26 : Math.ceil((size - 13) / (2 * count - 2)) * 2;
  const pos = [size - 7];
  for (let i = 1; i < count - 1; i++) pos[i] = pos[i - 1] - step;
  pos.push(6);
  pos.reverse();
  const out = [];
  for (const r of pos) {
    for (const c of pos) {
      // Skip the three corners occupied by finder patterns.
      if ((r === 6 && c === 6) || (r === 6 && c === size - 7) || (r === size - 7 && c === 6)) continue;
      out.push([r, c]);
    }
  }
  return out;
}

/**
 * Alignment patterns are drawn as solid shapes in the corner style rather
 * than as individual dots: decoders find them by their 1:1:1 run lengths,
 * which gaps between dots would break at large sizes.
 */
function alignmentShapes(ox, oy, style) {
  if (style === 'circle') return [circle(ox + 2.5, oy + 2.5, 2.5), circle(ox + 2.5, oy + 2.5, 1.5), circle(ox + 2.5, oy + 2.5, 0.5)];
  const r = style === 'rounded' ? [1.2, 0.6, 0.2] : [0, 0, 0];
  return [rect(ox, oy, 5, 5, r[0]), rect(ox + 1, oy + 1, 3, 3, r[1]), rect(ox + 2, oy + 2, 1, 1, r[2])];
}

function finderShapes(ox, oy, style) {
  if (style === 'circle') {
    return [circle(ox + 3.5, oy + 3.5, 3.5), circle(ox + 3.5, oy + 3.5, 2.5), circle(ox + 3.5, oy + 3.5, 1.5)];
  }
  const r = style === 'rounded' ? [2, 1.4, 0.9] : [0, 0, 0];
  return [rect(ox, oy, 7, 7, r[0]), rect(ox + 1, oy + 1, 5, 5, r[1]), rect(ox + 2, oy + 2, 3, 3, r[2])];
}

/**
 * Build the vector shapes for a QR matrix. All shapes are non-overlapping
 * except the finder rings, which are drawn as nested shapes so an even-odd
 * fill cuts out the hole. Always fill with fill-rule "evenodd".
 *
 * @param {{size:number, isDark:(r:number,c:number)=>boolean}} matrix
 * @param {{dots?: string, corners?: string, quiet?: number}} style
 * @param {{logoRatio?: number}} [opts] clear the centre for a logo
 * @returns {{width: number, prims: Prim[], logo: {x:number,y:number,w:number,h:number}|null}}
 */
export function buildShapes(matrix, style = {}, { logoRatio = 0 } = {}) {
  const { size } = matrix;
  const q = Math.max(0, Math.round(style.quiet ?? 4));
  const dots = DOT_STYLES.includes(style.dots) ? style.dots : 'square';
  const corners = CORNER_STYLES.includes(style.corners) ? style.corners : 'square';
  const box = logoBox(size, logoRatio);
  const covered = (r, c) => box && c + 1 > box.x && c < box.x + box.w && r + 1 > box.y && r < box.y + box.h;
  // Alignment patterns that a logo would cover are left to error correction.
  const aligns = alignmentCenters(size).filter(([r, c]) => !(box && c + 3 > box.x && c - 2 < box.x + box.w && r + 3 > box.y && r - 2 < box.y + box.h));
  const inAlign = (r, c) => aligns.some(([ar, ac]) => Math.abs(r - ar) <= 2 && Math.abs(c - ac) <= 2);
  const solid = dots !== 'square'; // square dots already form solid runs
  const on = (r, c) => matrix.isDark(r, c) && !inFinder(size, r, c) && !covered(r, c) && !(solid && inAlign(r, c));
  const prims = [];

  for (const [fr, fc] of [[0, 0], [0, size - 7], [size - 7, 0]]) prims.push(...finderShapes(q + fc, q + fr, corners));
  if (solid) for (const [ar, ac] of aligns) prims.push(...alignmentShapes(q + ac - 2, q + ar - 2, corners === 'circle' ? 'circle' : corners));

  for (let r = 0; r < size; r++) {
    if (dots === 'square') {
      // Merge horizontal runs into one rectangle to keep SVGs small.
      let c = 0;
      while (c < size) {
        if (!on(r, c)) {
          c++;
          continue;
        }
        const start = c;
        while (c < size && on(r, c)) c++;
        prims.push(rect(q + start, q + r, c - start, 1));
      }
      continue;
    }
    for (let c = 0; c < size; c++) {
      if (!on(r, c)) continue;
      const x = q + c;
      const y = q + r;
      if (dots === 'dots') prims.push(circle(x + 0.5, y + 0.5, 0.45));
      else if (dots === 'rounded') prims.push(rect(x + 0.05, y + 0.05, 0.9, 0.9, 0.28));
      else {
        // "fluid": round a corner only where both neighbours on that side are empty.
        const up = on(r - 1, c);
        const down = on(r + 1, c);
        const left = on(r, c - 1);
        const right = on(r, c + 1);
        const R = 0.5;
        prims.push(rect(x, y, 1, 1, [!up && !left ? R : 0, !up && !right ? R : 0, !down && !right ? R : 0, !down && !left ? R : 0]));
      }
    }
  }
  const logo = box ? { x: q + box.x, y: q + box.y, w: box.w, h: box.h } : null;
  return { width: size + 2 * q, prims, logo };
}

/* ------------------------------------------------------------------ */
/* Path / SVG output                                                    */
/* ------------------------------------------------------------------ */
const n = (v) => {
  const s = (Math.round(v * 1000) / 1000).toString();
  return s === '-0' ? '0' : s;
};

/** One primitive as SVG path data (all paths clockwise, closed). */
export function primPath(p) {
  if (p.t === 'circle') {
    const { cx, cy, r } = p;
    return `M${n(cx - r)} ${n(cy)}a${n(r)} ${n(r)} 0 1 0 ${n(2 * r)} 0a${n(r)} ${n(r)} 0 1 0 ${n(-2 * r)} 0z`;
  }
  const { x, y, w, h } = p;
  const [tl, tr, br, bl] = p.r;
  if (!tl && !tr && !br && !bl) return `M${n(x)} ${n(y)}h${n(w)}v${n(h)}h${n(-w)}z`;
  const parts = [`M${n(x + tl)} ${n(y)}`, `H${n(x + w - tr)}`];
  if (tr) parts.push(`A${n(tr)} ${n(tr)} 0 0 1 ${n(x + w)} ${n(y + tr)}`);
  parts.push(`V${n(y + h - br)}`);
  if (br) parts.push(`A${n(br)} ${n(br)} 0 0 1 ${n(x + w - br)} ${n(y + h)}`);
  parts.push(`H${n(x + bl)}`);
  if (bl) parts.push(`A${n(bl)} ${n(bl)} 0 0 1 ${n(x)} ${n(y + h - bl)}`);
  parts.push(`V${n(y + tl)}`);
  if (tl) parts.push(`A${n(tl)} ${n(tl)} 0 0 1 ${n(x + tl)} ${n(y)}`);
  parts.push('Z');
  return parts.join('');
}

/** All primitives as one path string (fill with fill-rule="evenodd"). */
export function shapesToPath(prims) {
  return prims.map(primPath).join('');
}

const escAttr = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

/** Only allow image data URLs for embedded logos (never remote URLs). */
export function isSafeLogoDataUrl(url) {
  return typeof url === 'string' && /^data:image\/(png|jpeg|webp|gif|svg\+xml);base64,[a-z0-9+/=]+$/i.test(url);
}

/**
 * Serialise shapes as a standalone SVG document.
 * @param {{width:number, prims: Prim[], logo: object|null}} shapes
 * @param {{fg:string, bg:string}} colors
 * @param {{pixelSize?: number, printMm?: number, logoDataUrl?: string, title?: string}} [opts]
 *   pixelSize sets width/height in px; printMm sets a physical size in millimetres ("print-ready").
 */
export function toSvg(shapes, { fg, bg }, { pixelSize, printMm, logoDataUrl, title = 'QR code' } = {}) {
  const W = shapes.width;
  const fgc = normalizeHex(fg) || '#000000';
  const bgc = normalizeHex(bg) || '#ffffff';
  const dims = printMm ? ` width="${n(printMm)}mm" height="${n(printMm)}mm"` : pixelSize ? ` width="${pixelSize}" height="${pixelSize}"` : '';
  const out = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${W}"${dims} role="img">`,
    `<title>${escAttr(title)}</title>`,
    `<rect width="${W}" height="${W}" fill="${bgc}"/>`,
    `<path fill="${fgc}" fill-rule="evenodd" d="${shapesToPath(shapes.prims)}"/>`
  ];
  if (shapes.logo && isSafeLogoDataUrl(logoDataUrl)) {
    const { x, y, w, h } = shapes.logo;
    const pad = Math.min(0.5, w * 0.06);
    out.push(
      `<image x="${n(x + pad)}" y="${n(y + pad)}" width="${n(w - 2 * pad)}" height="${n(h - 2 * pad)}" preserveAspectRatio="xMidYMid meet" href="${escAttr(logoDataUrl)}"/>`
    );
  }
  out.push('</svg>');
  return out.join('');
}

/**
 * Pixels per module for a requested image size, rounded to a whole number so
 * every module edge lands on a pixel boundary (crisp PNGs that scan better).
 * @returns {{ppm: number, pixels: number}}
 */
export function pixelGrid(requested, width) {
  const ppm = Math.max(1, Math.round(requested / width));
  return { ppm, pixels: ppm * width };
}
