/**
 * Production Content-Security-Policy, injected as a <meta> tag into every
 * built page by vite.config.js (the dev server needs inline scripts and
 * websockets for HMR, so dev skips it).
 *
 * connect-src allows only the site itself and the anonymous Abacus visit
 * counter (src/lib/visits.js): QR content, scans, logos and saved codes have
 * nowhere to go. The decoder Web Worker is same-origin and inherits this.
 * media-src mediastream: lets the scanner show the camera preview.
 */
export const COUNTER_ORIGIN = 'https://abacus.jasoncameron.dev';

export function csp() {
  return [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self'",
    `connect-src 'self' ${COUNTER_ORIGIN}`,
    "worker-src 'self' blob:",
    "media-src 'self' blob: mediastream:",
    "manifest-src 'self'",
    "frame-src 'none'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'none'"
  ].join('; ');
}
