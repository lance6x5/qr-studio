/**
 * QR payload builders: turn form fields into the exact text that goes into a
 * QR code, using the formats phone cameras understand.
 *
 * Every builder takes a plain object of string/boolean fields (the same ids as
 * the form inputs and the batch CSV columns) and returns
 *   { ok: true, text }            on success, or
 *   { ok: false, error, field }   with a friendly message for the first problem.
 *
 * Pure functions with no browser APIs, so they run in Node tests too.
 */

const s = (v) => (v == null ? '' : String(v));
const t = (v) => s(v).trim();
const bool = (v) => v === true || /^(1|true|yes|y|on)$/i.test(t(v));
const fail = (field, error) => ({ ok: false, field, error });
const ok = (text) => ({ ok: true, text });

/* ------------------------------------------------------------------ */
/* Escaping                                                             */
/* ------------------------------------------------------------------ */

/**
 * Wi-Fi (ZXing "WIFI:" format): backslash-escape \ ; , : and ".
 * @param {string} value
 */
export function escapeWifi(value) {
  return s(value).replace(/([\\;,:"])/g, '\\$1');
}

/**
 * vCard 3.0 / iCalendar TEXT values: escape backslash, comma, semicolon and
 * newlines (RFC 6350 section 3.4, RFC 5545 section 3.3.11).
 * @param {string} value
 */
export function escapeText(value) {
  return s(value)
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r\n|\r|\n/g, '\\n');
}

/** Keep +, digits and the dial characters * # , ; strip spaces, dashes, dots and brackets. */
export function cleanPhone(value) {
  const raw = t(value);
  const plus = raw.startsWith('+') ? '+' : '';
  return plus + raw.replace(/[^0-9*#,]/g, '');
}

const EMAIL_RE = /^[^\s@<>()[\]\\,;:"]+@[^\s@<>()[\]\\,;:"]+\.[^\s@<>()[\]\\,;:"]+$/;
export const isEmail = (v) => EMAIL_RE.test(t(v));

/* ------------------------------------------------------------------ */
/* Builders                                                             */
/* ------------------------------------------------------------------ */

/**
 * URL: adds https:// when no scheme is given. Only http(s) links are allowed,
 * so a QRaft code can never carry a javascript: or data: URL.
 */
export function buildUrl({ url } = {}) {
  let v = t(url);
  if (!v) return fail('url', 'Enter a web address.');
  if (/\s/.test(v)) return fail('url', 'A web address cannot contain spaces.');
  if (!/^[a-z][a-z0-9+.-]*:/i.test(v) || /^[a-z0-9.-]+:\d+(\/|$)/i.test(v)) v = `https://${v}`;
  let u;
  try {
    u = new URL(v);
  } catch {
    return fail('url', 'That does not look like a valid web address.');
  }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return fail('url', 'Only http:// and https:// links are supported.');
  if (!u.hostname || !u.hostname.includes('.') && u.hostname !== 'localhost') return fail('url', 'Add a full domain, like example.com.');
  return ok(v);
}

/** Plain text, encoded exactly as typed. */
export function buildText({ text } = {}) {
  const v = s(text);
  if (!v.trim()) return fail('text', 'Enter some text.');
  return ok(v);
}

export const WIFI_SECURITY = ['WPA', 'WEP', 'nopass'];

/**
 * Wi-Fi network: WIFI:T:WPA;S:<ssid>;P:<password>;H:true;;
 * `encryption` is WPA (covers WPA/WPA2/WPA3), WEP or nopass.
 */
export function buildWifi({ ssid, password, encryption = 'WPA', hidden } = {}) {
  const name = s(ssid);
  if (!name.trim()) return fail('ssid', 'Enter the network name (SSID).');
  let enc = t(encryption) || 'WPA';
  const lower = enc.toLowerCase();
  if (['wpa', 'wpa2', 'wpa3', 'wpa/wpa2', 'sae'].includes(lower)) enc = 'WPA';
  else if (lower === 'wep') enc = 'WEP';
  else if (['nopass', 'none', 'open', ''].includes(lower)) enc = 'nopass';
  else return fail('encryption', 'Security must be WPA, WEP or none.');
  const pass = s(password);
  if (enc !== 'nopass' && !pass) return fail('password', 'Enter the Wi-Fi password, or choose "None (open network)".');
  if (enc === 'WPA' && pass && (pass.length < 8 || pass.length > 63)) {
    return fail('password', 'WPA passwords are 8 to 63 characters long.');
  }
  if (enc === 'WEP' && pass && ![5, 13, 16, 10, 26, 32].includes(pass.length)) {
    return fail('password', 'WEP keys are 5, 13 or 16 characters (or 10, 26 or 32 hex digits).');
  }
  let out = `WIFI:T:${enc};S:${escapeWifi(name)};`;
  if (enc !== 'nopass') out += `P:${escapeWifi(pass)};`;
  if (bool(hidden)) out += 'H:true;';
  return ok(`${out};`);
}

/**
 * Contact card (vCard 3.0, the version phone cameras import most reliably).
 * Lines are joined with CRLF as the spec requires.
 */
export function buildVcard(f = {}) {
  const first = t(f.first);
  const last = t(f.last);
  const org = t(f.org);
  if (!first && !last && !org) return fail('first', 'Enter a name or an organisation.');
  const email = t(f.email);
  if (email && !isEmail(email)) return fail('email', 'Check the email address.');
  const website = t(f.website);
  if (website && !buildUrl({ url: website }).ok) return fail('website', 'Check the website address.');
  const fn = [first, last].filter(Boolean).join(' ') || org;
  const lines = ['BEGIN:VCARD', 'VERSION:3.0', `N:${escapeText(last)};${escapeText(first)};;;`, `FN:${escapeText(fn)}`];
  if (org) lines.push(`ORG:${escapeText(org)}`);
  if (t(f.title)) lines.push(`TITLE:${escapeText(t(f.title))}`);
  if (t(f.mobile)) lines.push(`TEL;TYPE=CELL:${cleanPhone(f.mobile)}`);
  if (t(f.phone)) lines.push(`TEL;TYPE=WORK,VOICE:${cleanPhone(f.phone)}`);
  if (email) lines.push(`EMAIL;TYPE=INTERNET:${email}`);
  if (website) lines.push(`URL:${escapeText(buildUrl({ url: website }).text)}`);
  const adr = [f.street, f.city, f.region, f.postal, f.country].map(t);
  if (adr.some(Boolean)) lines.push(`ADR;TYPE=WORK:;;${adr.map(escapeText).join(';')}`);
  if (t(f.note)) lines.push(`NOTE:${escapeText(s(f.note).trim())}`);
  lines.push('END:VCARD');
  return ok(lines.join('\r\n'));
}

/** Email: mailto: with optional subject and body (percent-encoded). */
export function buildEmail({ to, subject, body } = {}) {
  const addr = t(to);
  if (!addr) return fail('to', 'Enter an email address.');
  if (!isEmail(addr)) return fail('to', 'Check the email address.');
  const q = [];
  if (t(subject)) q.push(`subject=${encodeURIComponent(t(subject))}`);
  if (s(body).trim()) q.push(`body=${encodeURIComponent(s(body).trim())}`);
  return ok(`mailto:${addr}${q.length ? `?${q.join('&')}` : ''}`);
}

/** Text message: SMSTO:<number>:<message> (understood by iOS and Android cameras). */
export function buildSms({ phone, message } = {}) {
  const num = cleanPhone(phone);
  if (!/\d{3,}/.test(num)) return fail('phone', 'Enter a phone number.');
  const msg = s(message).trim();
  return ok(msg ? `SMSTO:${num}:${msg}` : `SMSTO:${num}`);
}

/** Phone call: tel:<number>. */
export function buildPhone({ phone } = {}) {
  const num = cleanPhone(phone);
  if (!/\d{3,}/.test(num)) return fail('phone', 'Enter a phone number.');
  return ok(`tel:${num}`);
}

/**
 * Parse a date/time field. Accepts "YYYY-MM-DD" and "YYYY-MM-DDTHH:MM[:SS]"
 * (what <input type="date"> / "datetime-local" produce), also with a space.
 * @returns {{y:number,m:number,d:number,hh:number,mm:number,ss:number,dateOnly:boolean}|null}
 */
export function parseLocalDateTime(value) {
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}))?)?$/.exec(t(value));
  if (!m) return null;
  const [y, mo, d, hh = '0', mi = '0', ss = '0'] = m.slice(1).map((x) => x ?? '0');
  const parts = { y: +y, m: +mo, d: +d, hh: +hh, mm: +mi, ss: +ss, dateOnly: m[4] === undefined };
  const check = new Date(Date.UTC(parts.y, parts.m - 1, parts.d, parts.hh, parts.mm, parts.ss));
  if (
    check.getUTCFullYear() !== parts.y ||
    check.getUTCMonth() !== parts.m - 1 ||
    check.getUTCDate() !== parts.d ||
    parts.hh > 23 ||
    parts.mm > 59 ||
    parts.ss > 59
  ) {
    return null;
  }
  return parts;
}

const p2 = (n) => String(n).padStart(2, '0');
const icsDate = (p) => `${p.y}${p2(p.m)}${p2(p.d)}`;
const icsDateTime = (p) => `${icsDate(p)}T${p2(p.hh)}${p2(p.mm)}${p2(p.ss)}`;
const sortKey = (p) => icsDateTime(p);

/** Add one day to a date-only value (iCalendar all-day DTEND is exclusive). */
function nextDay(p) {
  const d = new Date(Date.UTC(p.y, p.m - 1, p.d + 1));
  return { ...p, y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate() };
}

/**
 * Calendar event (iCalendar VEVENT). Times are "floating" local times, so the
 * event shows at the same clock time wherever it is scanned.
 */
export function buildEvent({ title, start, end, allday, location, description } = {}) {
  const summary = t(title);
  if (!summary) return fail('title', 'Enter an event title.');
  const isAllDay = bool(allday);
  const a = parseLocalDateTime(isAllDay ? t(start).slice(0, 10) : start);
  if (!a) return fail('start', 'Enter a valid start date and time.');
  if (!isAllDay && a.dateOnly) return fail('start', 'Enter a start time, or tick "All-day event".');
  let b = null;
  if (t(end)) {
    b = parseLocalDateTime(isAllDay ? t(end).slice(0, 10) : end);
    if (!b) return fail('end', 'Enter a valid end date and time.');
    if (!isAllDay && b.dateOnly) b = { ...b, hh: 23, mm: 59, ss: 0, dateOnly: false };
    if (sortKey(b) < sortKey(a)) return fail('end', 'The event ends before it starts.');
  }
  const lines = ['BEGIN:VEVENT', `SUMMARY:${escapeText(summary)}`];
  if (isAllDay) {
    lines.push(`DTSTART;VALUE=DATE:${icsDate(a)}`);
    lines.push(`DTEND;VALUE=DATE:${icsDate(nextDay(b || a))}`);
  } else {
    lines.push(`DTSTART:${icsDateTime(a)}`);
    if (b) lines.push(`DTEND:${icsDateTime(b)}`);
  }
  if (t(location)) lines.push(`LOCATION:${escapeText(t(location))}`);
  if (s(description).trim()) lines.push(`DESCRIPTION:${escapeText(s(description).trim())}`);
  lines.push('END:VEVENT');
  return ok(lines.join('\r\n'));
}

/** Round a coordinate to 6 decimals (about 10 cm) and drop trailing zeros. */
export function formatCoord(n) {
  return String(Number(Number(n).toFixed(6)));
}

/** Geo location: geo:<lat>,<lng> (RFC 5870). */
export function buildGeo({ lat, lng } = {}) {
  const la = t(lat).replace(',', '.');
  const lo = t(lng).replace(',', '.');
  if (!la) return fail('lat', 'Enter a latitude.');
  if (!lo) return fail('lng', 'Enter a longitude.');
  const a = Number(la);
  const b = Number(lo);
  if (!/^[-+]?\d+(\.\d+)?$/.test(la) || !Number.isFinite(a) || a < -90 || a > 90) return fail('lat', 'Latitude must be between -90 and 90.');
  if (!/^[-+]?\d+(\.\d+)?$/.test(lo) || !Number.isFinite(b) || b < -180 || b > 180) return fail('lng', 'Longitude must be between -180 and 180.');
  return ok(`geo:${formatCoord(a)},${formatCoord(b)}`);
}

export const BUILDERS = {
  url: buildUrl,
  text: buildText,
  wifi: buildWifi,
  vcard: buildVcard,
  email: buildEmail,
  sms: buildSms,
  phone: buildPhone,
  event: buildEvent,
  geo: buildGeo
};

/**
 * Build the payload for any type.
 * @param {string} type one of Object.keys(BUILDERS)
 * @param {Record<string, unknown>} fields
 */
export function buildPayload(type, fields) {
  const fn = BUILDERS[type];
  if (!fn) return fail('type', `Unknown QR type "${type}".`);
  return fn(fields || {});
}
