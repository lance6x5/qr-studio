/**
 * Thin wrapper around the bundled `qrcode` encoder (MIT, soldair/node-qrcode).
 * Returns a plain module matrix that the QRaft renderer styles itself.
 */
import QRCode from 'qrcode';

export const ECC_LEVELS = ['L', 'M', 'Q', 'H'];

/**
 * @typedef {{size: number, version: number, ecc: string, isDark: (row: number, col: number) => boolean}} QrMatrix
 */

/**
 * Encode text as a QR code.
 * @param {string} text payload (encoded as UTF-8)
 * @param {{ecc?: 'L'|'M'|'Q'|'H'}} [opts]
 * @returns {QrMatrix}
 * @throws {Error} with a friendly message when the text is empty or too long
 */
export function encodeQr(text, { ecc = 'M' } = {}) {
  if (!text) throw new Error('Nothing to encode yet.');
  const level = ECC_LEVELS.includes(ecc) ? ecc : 'M';
  let qr;
  try {
    qr = QRCode.create(text, { errorCorrectionLevel: level });
  } catch (err) {
    if (/too big|amount of data/i.test(String(err?.message))) {
      throw new Error(
        `Too much content for one QR code at error correction ${level}. Shorten it${level !== 'L' ? ' or lower the error correction' : ''}.`
      );
    }
    throw err;
  }
  const { size, data } = qr.modules;
  return {
    size,
    version: qr.version,
    ecc: level,
    isDark: (row, col) => row >= 0 && col >= 0 && row < size && col < size && Boolean(data[row * size + col])
  };
}
