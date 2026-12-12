/**
 * The ink shelf: ready-mixed ink and paper pairs for the Style panel.
 * Every pair is a dark ink on a light paper with at least 4.5:1 contrast, so
 * picking one never trips the colour warnings (tests/lib.test.js checks this).
 * Pure data with no browser APIs.
 */

/** @type {{id: string, name: string, fg: string, bg: string}[]} */
export const INKS = [
  { id: 'press-black', name: 'Press black on white', fg: '#1f1c18', bg: '#ffffff' },
  { id: 'vermilion', name: 'Vermilion on cotton', fg: '#a82e14', bg: '#fbf7ee' },
  { id: 'process-cyan', name: 'Deep cyan on white', fg: '#005a80', bg: '#ffffff' },
  { id: 'indigo', name: 'Indigo on cotton', fg: '#23305e', bg: '#fbf7ee' },
  { id: 'oxblood', name: 'Oxblood on cream', fg: '#5c1a1b', bg: '#f7f0e1' },
  { id: 'sepia', name: 'Sepia on manila', fg: '#3f2c1d', bg: '#f3e8d2' }
];

/** The shelf entry matching a colour pair, or null for a custom mix. */
export function inkFor(fg, bg) {
  const f = String(fg).toLowerCase();
  const b = String(bg).toLowerCase();
  return INKS.find((i) => i.fg === f && i.bg === b) || null;
}
