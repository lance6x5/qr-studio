/**
 * Recognise what a scanned QR code contains, so the scanner can show it as
 * structured, readable fields instead of raw text. Nothing here opens, dials
 * or connects to anything: it only describes the content.
 *
 * Pure functions, no browser APIs.
 */

/** Split on an unescaped separator (backslash escapes the next character). */
function splitEscaped(str, sep) {
  const out = [];
  let cur = '';
  for (let i = 0; i < str.length; i++) {
    const c = str[i];
    if (c === '\\' && i + 1 < str.length) {
      cur += c + str[i + 1];
      i++;
    } else if (c === sep) {
      out.push(cur);
      cur = '';
    } else cur += c;
  }
  out.push(cur);
  return out;
}

const unescapeWifi = (v) => v.replace(/\\(.)/g, '$1');

/** Unescape vCard / iCalendar TEXT values. */
export function unescapeText(v) {
  return String(v).replace(/\\([\\;,nN])/g, (_, c) => (c === 'n' || c === 'N' ? '\n' : c));
}

/** Parse WIFI:T:WPA;S:name;P:pass;H:true;; */
export function parseWifi(text) {
  if (!/^WIFI:/i.test(text)) return null;
  const body = text.slice(5);
  const fields = {};
  for (const part of splitEscaped(body, ';')) {
    const idx = part.indexOf(':');
    if (idx < 1) continue;
    const key = part.slice(0, idx).toUpperCase();
    if (!(key in fields)) fields[key] = unescapeWifi(part.slice(idx + 1));
  }
  if (!('S' in fields)) return null;
  const enc = (fields.T || 'nopass').toUpperCase();
  return {
    ssid: fields.S,
    password: fields.P || '',
    encryption: enc === 'NOPASS' || enc === '' ? 'nopass' : enc,
    hidden: /^true$/i.test(fields.H || '')
  };
}

/** Unfold RFC 6350 / 5545 folded lines and split into content lines. */
function contentLines(text) {
  return text
    .replace(/\r\n[ \t]|\n[ \t]/g, '')
    .split(/\r\n|\r|\n/)
    .filter((l) => l.length);
}

/** Split "NAME;PARAM=X:value" into name, params and value. */
function splitProperty(line) {
  // The value starts after the first colon that is not inside a quoted parameter.
  let inQuote = false;
  for (let i = 0; i < line.length; i++) {
    if (line[i] === '"') inQuote = !inQuote;
    else if (line[i] === ':' && !inQuote) {
      const head = line.slice(0, i).split(';');
      return { name: head[0].toUpperCase(), params: head.slice(1).join(';').toUpperCase(), value: line.slice(i + 1) };
    }
  }
  return null;
}

/** Parse the fields of a vCard that the scanner displays. */
export function parseVcard(text) {
  if (!/^BEGIN:VCARD/i.test(text.trim())) return null;
  const out = { first: '', last: '', name: '', org: '', title: '', phones: [], emails: [], urls: [], address: '', note: '' };
  for (const line of contentLines(text.trim())) {
    const p = splitProperty(line);
    if (!p) continue;
    const name = p.name.replace(/^ITEM\d+\./, '');
    switch (name) {
      case 'N': {
        const [last = '', first = ''] = splitEscaped(p.value, ';').map(unescapeText);
        out.last = last;
        out.first = first;
        break;
      }
      case 'FN':
        out.name = unescapeText(p.value);
        break;
      case 'ORG':
        out.org = splitEscaped(p.value, ';').map(unescapeText).filter(Boolean).join(', ');
        break;
      case 'TITLE':
        out.title = unescapeText(p.value);
        break;
      case 'TEL':
        out.phones.push({ type: /CELL/.test(p.params) ? 'Mobile' : /WORK/.test(p.params) ? 'Work' : /HOME/.test(p.params) ? 'Home' : 'Phone', value: p.value.replace(/^tel:/i, '') });
        break;
      case 'EMAIL':
        out.emails.push(p.value);
        break;
      case 'URL':
        out.urls.push(unescapeText(p.value));
        break;
      case 'ADR':
        out.address = splitEscaped(p.value, ';').map(unescapeText).filter(Boolean).join(', ');
        break;
      case 'NOTE':
        out.note = unescapeText(p.value);
        break;
      default:
        break;
    }
  }
  if (!out.name) out.name = [out.first, out.last].filter(Boolean).join(' ') || out.org;
  return out;
}

/** Format an iCalendar date or date-time for display (kept as local "floating" time). */
export function formatIcsDate(v) {
  const m = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?$/.exec(String(v).trim());
  if (!m) return String(v);
  const date = `${m[1]}-${m[2]}-${m[3]}`;
  if (!m[4]) return date;
  return `${date} ${m[4]}:${m[5]}${m[7] ? ' UTC' : ''}`;
}

/** Parse a VEVENT (optionally inside a VCALENDAR). */
export function parseEvent(text) {
  const tr = text.trim();
  if (!/^BEGIN:(VEVENT|VCALENDAR)/i.test(tr)) return null;
  const out = { title: '', start: '', end: '', allDay: false, location: '', description: '', rawStart: '', rawEnd: '' };
  let found = false;
  for (const line of contentLines(tr)) {
    const p = splitProperty(line);
    if (!p) continue;
    if (p.name === 'BEGIN' && /^VEVENT$/i.test(p.value)) found = true;
    if (p.name === 'SUMMARY') out.title = unescapeText(p.value);
    if (p.name === 'DTSTART') {
      out.rawStart = p.value;
      out.start = formatIcsDate(p.value);
      out.allDay = /VALUE=DATE(?!-)/.test(p.params) || /^\d{8}$/.test(p.value);
    }
    if (p.name === 'DTEND') {
      out.rawEnd = p.value;
      out.end = formatIcsDate(p.value);
    }
    if (p.name === 'LOCATION') out.location = unescapeText(p.value);
    if (p.name === 'DESCRIPTION') out.description = unescapeText(p.value);
  }
  return found ? out : null;
}

/** Decode a percent-encoded component without throwing on bad input. */
function safeDecode(v, plusIsSpace = true) {
  try {
    return decodeURIComponent(plusIsSpace ? v.replace(/\+/g, '%20') : v);
  } catch {
    return v;
  }
}

/** mailto:a@b.c?subject=..&body=..  or MATMSG:TO:..;SUB:..;BODY:..;; */
export function parseEmail(text) {
  if (/^mailto:/i.test(text)) {
    const rest = text.slice(7);
    const [addr, query = ''] = rest.split('?');
    const params = {};
    for (const kv of query.split('&')) {
      if (!kv) continue;
      const i = kv.indexOf('=');
      const k = (i < 0 ? kv : kv.slice(0, i)).toLowerCase();
      params[k] = safeDecode(i < 0 ? '' : kv.slice(i + 1));
    }
    return { to: safeDecode(addr, false), subject: params.subject || '', body: params.body || '', cc: params.cc || '' };
  }
  if (/^MATMSG:/i.test(text)) {
    const f = {};
    for (const part of splitEscaped(text.slice(7), ';')) {
      const i = part.indexOf(':');
      if (i > 0) f[part.slice(0, i).toUpperCase()] = unescapeWifi(part.slice(i + 1));
    }
    return { to: f.TO || '', subject: f.SUB || '', body: f.BODY || '', cc: '' };
  }
  return null;
}

/** SMSTO:num:msg, sms:num?body=msg, smsto:num */
export function parseSms(text) {
  let m = /^SMSTO:([^:]*)(?::([\s\S]*))?$/i.exec(text);
  if (m) return { phone: m[1], message: m[2] || '' };
  m = /^sms:([^?]*)(?:\?([\s\S]*))?$/i.exec(text);
  if (m) {
    const body = /(?:^|&)body=([^&]*)/i.exec(m[2] || '');
    return { phone: safeDecode(m[1], false), message: body ? safeDecode(body[1]) : '' };
  }
  return null;
}

/** tel:+15551234 */
export function parsePhone(text) {
  const m = /^tel:([\s\S]+)$/i.exec(text.trim());
  return m ? { phone: safeDecode(m[1], false) } : null;
}

/** geo:lat,lng[,alt][;crs=..][?q=..] */
export function parseGeo(text) {
  const m = /^geo:([-+]?\d+(?:\.\d+)?),([-+]?\d+(?:\.\d+)?)(?:,[-+]?\d+(?:\.\d+)?)?(?:[;?][\s\S]*)?$/i.exec(text.trim());
  if (!m) return null;
  const lat = Number(m[1]);
  const lng = Number(m[2]);
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  return { lat, lng };
}

/** Does this look like a link with a scheme (http:, https:, javascript:, intent:, ...)? */
export function looksLikeUrl(text) {
  const tr = text.trim();
  if (/\s/.test(tr)) return false;
  if (/^(https?|ftp):\/\//i.test(tr)) return true;
  // Other schemes that open apps or run code; the scanner must warn about these.
  return /^(javascript|data|vbscript|file|intent|blob|about|chrome|ms-[a-z-]+|itms-services|market):/i.test(tr);
}

/** Looks like a bare domain such as "example.com/path" (no scheme). */
export function looksLikeBareDomain(text) {
  return /^(?:[a-z0-9-]+\.)+[a-z]{2,}(?::\d+)?(?:[/?#]\S*)?$/i.test(text.trim());
}

/**
 * Classify scanned text.
 * @param {string} text
 * @returns {{type: string, label: string, data: object|null, text: string}}
 */
export function classify(text) {
  const raw = String(text ?? '');
  const tr = raw.trim();
  const make = (type, label, data) => ({ type, label, data, text: raw });
  let d;
  if ((d = parseWifi(tr))) return make('wifi', 'Wi-Fi network', d);
  if ((d = parseVcard(tr))) return make('vcard', 'Contact card', d);
  if ((d = parseEvent(tr))) return make('event', 'Calendar event', d);
  if ((d = parseEmail(tr))) return make('email', 'Email', d);
  if ((d = parseSms(tr))) return make('sms', 'Text message', d);
  if ((d = parsePhone(tr))) return make('phone', 'Phone number', d);
  if ((d = parseGeo(tr))) return make('geo', 'Location', d);
  if (looksLikeUrl(tr)) return make('url', 'Link', { url: tr });
  if (looksLikeBareDomain(tr)) return make('url', 'Link (no https://)', { url: tr, bare: true });
  return make('text', 'Text', null);
}
