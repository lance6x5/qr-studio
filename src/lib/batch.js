/**
 * Batch mode: turn CSV records into QR jobs (type + fields + payload + file
 * name). Rendering, verification and zipping happen in the page script.
 */
import { buildPayload } from './payloads.js';
import { parseCsvRecords } from './csv.js';
import { safeFileName } from './zip.js';
import { TYPES } from './types.js';

export const MAX_ROWS = 500;

const TYPE_ALIASES = {
  url: 'url', link: 'url', website: 'url', web: 'url',
  text: 'text', plain: 'text',
  wifi: 'wifi', 'wi-fi': 'wifi', wlan: 'wifi',
  vcard: 'vcard', contact: 'vcard', card: 'vcard',
  email: 'email', mail: 'email', mailto: 'email',
  sms: 'sms', text_message: 'sms', smsto: 'sms',
  phone: 'phone', tel: 'phone', call: 'phone',
  event: 'event', calendar: 'event', vevent: 'event',
  geo: 'geo', location: 'geo', map: 'geo'
};

/** Normalise a "type" cell ("Wi-Fi", "contact", "tel"...) to a type id, or null. */
export function normalizeType(value) {
  const key = String(value ?? '').trim().toLowerCase().replace(/\s+/g, '_');
  return TYPE_ALIASES[key] || null;
}

/** Pick a type for a row without a "type" column, from the columns it has. */
function inferType(rec) {
  if (rec.url) return 'url';
  if (rec.ssid) return 'wifi';
  if (rec.lat && rec.lng) return 'geo';
  if (rec.to) return 'email';
  if (rec.first || rec.last || rec.org) return 'vcard';
  return 'text';
}

/**
 * @param {Record<string,string>[]} records parsed CSV rows (lower-case keys)
 * @returns {{jobs: {row:number, type:string, name:string, text?:string, error?:string, field?:string}[], truncated: boolean}}
 */
export function recordsToJobs(records) {
  const used = new Set();
  const truncated = records.length > MAX_ROWS;
  const jobs = records.slice(0, MAX_ROWS).map((rec, i) => {
    const row = i + 2; // spreadsheet row number (row 1 is the header)
    const explicit = rec.type != null && String(rec.type).trim() !== '';
    const type = explicit ? normalizeType(rec.type) : inferType(rec);
    const fields = { ...rec };
    if (type === 'text' && !fields.text) fields.text = rec.data ?? rec.content ?? rec.value ?? '';
    const num = String(i + 1).padStart(3, '0');
    const wanted = rec.filename || rec.name || rec.label || '';
    const name = safeFileName(wanted ? `${num}-${wanted}` : `${num}-${type || 'qr'}`, used);
    if (!type) return { row, type: '', name, error: `Unknown type "${rec.type}". Use one of: ${TYPES.map((t) => t.id).join(', ')}.` };
    const res = buildPayload(type, fields);
    return res.ok ? { row, type, name, text: res.text } : { row, type, name, error: res.error, field: res.field };
  });
  return { jobs, truncated };
}

/** Parse CSV text straight into jobs. */
export function csvToJobs(text) {
  const { headers, records } = parseCsvRecords(text);
  if (!headers.length) return { jobs: [], truncated: false, headers };
  return { ...recordsToJobs(records), headers };
}

/** An example CSV covering several types, offered as a template download. */
export const SAMPLE_CSV = [
  'type,filename,url,text,ssid,password,encryption,first,last,email,phone',
  'url,menu,https://example.com/menu,,,,,,,,',
  'text,table-7,,Table 7,,,,,,,',
  'wifi,guest-wifi,,,Cafe Guest,coffee-time-2026,WPA,,,,',
  'vcard,ada,,,,,,Ada,Lovelace,ada@example.com,+44 20 7946 0000',
  'phone,front-desk,,,,,,,,,+15551234567'
].join('\r\n') + '\r\n';
