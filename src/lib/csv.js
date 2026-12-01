/**
 * Small RFC 4180 CSV parser and writer for batch QR creation.
 * Handles quoted fields, escaped quotes (""), CRLF/LF line endings, a UTF-8
 * BOM, and comma, semicolon or tab delimiters (detected from the header).
 */

/** Guess the delimiter from the first line (outside quotes). */
export function detectDelimiter(text) {
  const firstLine = [];
  let inQ = false;
  for (const c of text) {
    if (c === '"') inQ = !inQ;
    if (!inQ && (c === '\n' || c === '\r')) break;
    if (!inQ) firstLine.push(c);
  }
  const counts = { ',': 0, ';': 0, '\t': 0 };
  for (const c of firstLine) if (c in counts) counts[c]++;
  const [best, count] = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
  return count ? best : ',';
}

/**
 * Parse CSV text into rows of strings.
 * @param {string} text
 * @param {string} [delimiter] detected when omitted
 * @returns {string[][]}
 */
export function parseCsv(text, delimiter) {
  let src = String(text ?? '');
  if (src.charCodeAt(0) === 0xfeff) src = src.slice(1);
  const d = delimiter || detectDelimiter(src);
  const rows = [];
  let row = [];
  let field = '';
  let inQ = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (inQ) {
      if (c === '"') {
        if (src[i + 1] === '"') {
          field += '"';
          i++;
        } else inQ = false;
      } else field += c;
      continue;
    }
    if (c === '"' && field === '') inQ = true;
    else if (c === d) {
      row.push(field);
      field = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && src[i + 1] === '\n') i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else field += c;
  }
  if (field !== '' || row.length) {
    row.push(field);
    rows.push(row);
  }
  // Drop completely empty lines.
  return rows.filter((r) => r.some((v) => v.trim() !== ''));
}

/**
 * Parse CSV with a header row into objects keyed by lower-cased header names.
 * @returns {{headers: string[], records: Record<string,string>[]}}
 */
export function parseCsvRecords(text) {
  const rows = parseCsv(text);
  if (!rows.length) return { headers: [], records: [] };
  const headers = rows[0].map((h) => h.trim().toLowerCase());
  const records = rows.slice(1).map((r) => {
    const o = {};
    headers.forEach((h, i) => {
      if (h) o[h] = r[i] ?? '';
    });
    return o;
  });
  return { headers, records };
}

/** Quote a value for CSV output when needed. Also defuses spreadsheet formulas. */
export function csvCell(value) {
  let s = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\r\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** Build CSV text (CRLF line endings) from rows of values. */
export function toCsv(rows) {
  return rows.map((r) => r.map(csvCell).join(',')).join('\r\n') + '\r\n';
}
