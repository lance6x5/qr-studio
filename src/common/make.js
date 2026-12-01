/**
 * The full "make a code" pipeline shared by the generator and batch pages:
 * encode -> shapes -> SVG + PNG canvas -> local decode check.
 */
import { encodeQr } from '../lib/encode.js';
import { buildShapes, toSvg, pixelGrid, effectiveEcc } from '../lib/render.js';
import { paintCanvas, verifyCanvas, verifySvg } from './paint.js';

/**
 * @param {string} text payload
 * @param {object} style normalised style
 * @param {{dataUrl: string, image: HTMLImageElement}|null} logo
 * @param {{title?: string, smallCheck?: boolean}} [opts]
 */
export async function makeAndVerify(text, style, logo, { title = 'QR code', smallCheck = true } = {}) {
  const ecc = effectiveEcc(style.ecc, Boolean(logo));
  const matrix = encodeQr(text, { ecc });
  const shapes = buildShapes(matrix, style, { logoRatio: logo ? style.logoRatio : 0 });
  const colors = { fg: style.fg, bg: style.bg };
  const { ppm, pixels } = pixelGrid(style.size, shapes.width);
  const canvas = paintCanvas(shapes, colors, ppm, logo?.image || null);
  // A second, small render (3 px per module) to warn about designs that only scan when large.
  const small = smallCheck ? paintCanvas(shapes, colors, 3, logo?.image || null) : undefined;
  const verdict = await verifyCanvas(canvas, text, { small });
  const svg = toSvg(shapes, colors, { pixelSize: pixels, logoDataUrl: logo?.dataUrl, title });
  const printSvg = toSvg(shapes, colors, { printMm: style.printMm, logoDataUrl: logo?.dataUrl, title });
  // Decode the SVG as the browser renders it, too (null = the browser would not let us read it back).
  const svgOk = verdict.ok ? await verifySvg(svg, text, Math.min(1200, Math.max(400, shapes.width * 8))) : false;
  return { matrix, shapes, ecc, ppm, pixels, canvas, svg, printSvg, verdict, svgOk };
}
