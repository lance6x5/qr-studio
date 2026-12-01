/**
 * Link safety checks for scanned QR codes ("quishing" protection).
 *
 * QRaft never opens a scanned link by itself. Before the user decides, the
 * scanner shows the full address with the real domain highlighted, plus the
 * warnings produced here: look-alike and punycode domains, mixed alphabets,
 * "user@host" tricks, raw IP addresses, unencrypted http, URL shorteners and
 * schemes that run code or open apps.
 *
 * These are heuristics, not a verdict: a link with no warnings can still be
 * malicious. Pure functions, no network access.
 */
import { toUnicode } from './punycode.js';

/** Well-known brands that phishing pages imitate. Compared by "skeleton" (see below). */
export const BRANDS = [
  'google', 'youtube', 'gmail', 'apple', 'icloud', 'microsoft', 'office', 'outlook', 'live', 'amazon',
  'paypal', 'facebook', 'instagram', 'whatsapp', 'netflix', 'linkedin', 'twitter', 'github', 'dropbox',
  'chase', 'wellsfargo', 'bankofamerica', 'citibank', 'capitalone', 'hsbc', 'barclays', 'santander',
  'americanexpress', 'venmo', 'cashapp', 'coinbase', 'binance', 'ebay', 'walmart', 'target', 'costco',
  'usps', 'fedex', 'ups', 'dhl', 'irs', 'steam', 'steampowered', 'roblox', 'spotify', 'adobe', 'yahoo',
  'docusign', 'zoom', 'tiktok', 'snapchat', 'telegram', 'discord', 'booking', 'airbnb', 'uber', 'openai'
];

/** Brands that are also everyday words: only exact look-alikes are flagged, not typos or subdomains. */
const COMMON_WORDS = new Set(['live', 'office', 'outlook', 'target', 'zoom', 'steam', 'booking', 'chase', 'ups', 'irs', 'uber']);

/** Link shorteners hide the real destination. */
export const SHORTENERS = new Set([
  'bit.ly', 'tinyurl.com', 't.co', 'goo.gl', 'ow.ly', 'is.gd', 'buff.ly', 'rebrand.ly', 'cutt.ly',
  'shorturl.at', 'tiny.cc', 'rb.gy', 'qrco.de', 'bl.ink', 't.ly', 'v.gd', 'lnkd.in', 'shorte.st',
  'adf.ly', 'qr.net', 'qrs.ly', 'tr.ee', 's.id', 'trib.al', 'dub.sh', 'bitly.com', 'short.io', 'tinylink.net'
]);

/** Two-part public suffixes, so "evil.co.uk" is read as the site "evil", not "co". */
const MULTI_SUFFIXES = new Set([
  'co.uk', 'org.uk', 'ac.uk', 'gov.uk', 'me.uk', 'ltd.uk', 'plc.uk', 'com.au', 'net.au', 'org.au', 'gov.au',
  'co.nz', 'org.nz', 'co.jp', 'ne.jp', 'or.jp', 'ac.jp', 'com.br', 'com.mx', 'co.in', 'gov.in', 'co.za',
  'com.cn', 'com.tw', 'com.hk', 'com.sg', 'com.tr', 'com.ar', 'co.kr', 'com.my', 'com.ph', 'co.id',
  'github.io', 'gitlab.io', 'pages.dev', 'netlify.app', 'vercel.app', 'web.app', 'firebaseapp.com',
  'herokuapp.com', 'blogspot.com', 'azurewebsites.net', 'cloudfront.net', 'appspot.com', 'workers.dev',
  'glitch.me', 'repl.co', 'wixsite.com', 'weebly.com', 'square.site', 'myshopify.com', 'ngrok.io', 'ngrok-free.app'
]);

/**
 * Characters that look like Latin letters, mapped to the letter they imitate,
 * plus digit/letter swaps. Applied to both sides before comparing.
 */
const CONFUSABLES = {
  // Cyrillic
  'а': 'a', 'в': 'b', 'е': 'e', 'ё': 'e', 'һ': 'h', 'і': 'i', 'ї': 'i', 'ј': 'j', 'к': 'k', 'ӏ': 'l', 'м': 'm',
  'н': 'h', 'о': 'o', 'р': 'p', 'с': 'c', 'ѕ': 's', 'т': 't', 'у': 'y', 'х': 'x', 'ԁ': 'd', 'ԛ': 'q',
  'ԝ': 'w', 'ғ': 'f', 'ү': 'y', 'ъ': 'b', 'ь': 'b', 'п': 'n', 'г': 'r',
  // Greek
  'α': 'a', 'β': 'b', 'ε': 'e', 'η': 'n', 'ι': 'i', 'κ': 'k', 'ν': 'v', 'ο': 'o', 'ρ': 'p', 'τ': 't',
  'υ': 'u', 'χ': 'x', 'ω': 'w', 'γ': 'y',
  // Latin look-alikes
  'ı': 'i', 'ł': 'l', 'ɡ': 'g', 'ɑ': 'a', 'ǀ': 'l', 'ⅼ': 'l', 'ꞁ': 'l', 'ß': 'b', 'ø': 'o', 'đ': 'd',
  // Armenian
  'օ': 'o', 'ս': 'u', 'ց': 'g', 'հ': 'h', 'ո': 'n',
  // digits and symbols
  '0': 'o', '1': 'l', '3': 'e', '5': 's', '|': 'l'
};

/**
 * Reduce a domain label to a "skeleton" so look-alikes compare equal:
 * lower-case, strip accents, map confusable characters, then fold
 * rn -> m, vv -> w, cl -> d and i -> l, and drop hyphens.
 */
export function skeleton(label) {
  let s = String(label).toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '');
  s = Array.from(s, (c) => CONFUSABLES[c] ?? c).join('');
  return s.replace(/rn/g, 'm').replace(/vv/g, 'w').replace(/cl/g, 'd').replace(/i/g, 'l').replace(/-/g, '');
}

/** Levenshtein distance, stopping early once it exceeds `max`. */
export function editDistance(a, b, max = 2) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let best = i;
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      best = Math.min(best, cur[j]);
    }
    if (best > max) return max + 1;
    prev = cur;
  }
  return prev[b.length];
}

/** Which writing systems does a label use? (Latin, Cyrillic, Greek, Armenian, other) */
export function scriptsOf(label) {
  const found = new Set();
  for (const c of label) {
    if (/[0-9-]/.test(c)) continue;
    if (/\p{Script=Latin}/u.test(c)) found.add('Latin');
    else if (/\p{Script=Cyrillic}/u.test(c)) found.add('Cyrillic');
    else if (/\p{Script=Greek}/u.test(c)) found.add('Greek');
    else if (/\p{Script=Armenian}/u.test(c)) found.add('Armenian');
    else if (/\p{Script=Cherokee}/u.test(c)) found.add('Cherokee');
    else found.add('Other');
  }
  return [...found];
}

const IPV4 = /^\d{1,3}(\.\d{1,3}){3}$/;

/** Split a hostname into { site, suffix, sub } using a small built-in suffix list. */
export function splitHost(host) {
  const labels = host.replace(/\.$/, '').split('.');
  if (labels.length < 2) return { site: host, suffix: '', sub: [], registrable: host };
  const last2 = labels.slice(-2).join('.');
  const n = MULTI_SUFFIXES.has(last2) && labels.length >= 3 ? 2 : 1;
  const suffix = labels.slice(-n).join('.');
  const site = labels[labels.length - n - 1];
  return { site, suffix, sub: labels.slice(0, labels.length - n - 1), registrable: `${site}.${suffix}` };
}

const DANGEROUS_SCHEMES = /^(javascript|data|vbscript|file|blob|about|chrome|intent|ms-[a-z-]+|itms-services|market):$/;

/**
 * Analyse a scanned link.
 * @param {string} input the decoded QR text
 * @returns {{
 *   valid: boolean, href: string, scheme: string, userinfo: string, hostAscii: string,
 *   hostUnicode: string, registrable: string, port: string, rest: string,
 *   warnings: {level: 'danger'|'caution'|'info', code: string, message: string}[],
 *   level: 'ok'|'info'|'caution'|'danger', canOpen: boolean
 * }}
 */
export function analyzeUrl(input) {
  const raw = String(input ?? '').trim();
  const warnings = [];
  const warn = (level, code, message) => warnings.push({ level, code, message });
  let text = raw;
  let bare = false;
  if (!/^[a-z][a-z0-9+.-]*:/i.test(text)) {
    text = `https://${text}`;
    bare = true;
  }
  let u;
  try {
    u = new URL(text);
  } catch {
    return {
      valid: false, href: raw, scheme: '', userinfo: '', hostAscii: '', hostUnicode: '', registrable: '', port: '', rest: raw,
      warnings: [{ level: 'danger', code: 'invalid', message: 'This is not a valid web address.' }], level: 'danger', canOpen: false
    };
  }
  const scheme = u.protocol;
  const result = {
    valid: true,
    href: u.href,
    scheme,
    userinfo: u.username || u.password ? `${decodeURIComponent(u.username)}${u.password ? ':•••' : ''}@` : '',
    hostAscii: u.hostname,
    hostUnicode: toUnicode(u.hostname),
    registrable: '',
    port: u.port,
    rest: '',
    warnings,
    level: 'ok',
    canOpen: false
  };
  if (scheme !== 'http:' && scheme !== 'https:') {
    result.rest = raw.slice(scheme.length);
    if (DANGEROUS_SCHEMES.test(scheme)) {
      warn('danger', 'scheme', `This is a "${scheme}" link, which can run code or open another app. QRaft will not open it.`);
    } else {
      warn('caution', 'scheme', `This is a "${scheme}" link, not a web page. QRaft will not open it; copy it only if you trust where it came from.`);
    }
    result.level = warnings[0].level;
    return result;
  }
  result.rest = `${u.pathname}${u.search}${u.hash}`;
  result.canOpen = true;
  if (bare) warn('info', 'bare', 'The code has no "https://". It would open as an https:// link.');
  if (scheme === 'http:') warn('caution', 'http', 'Not encrypted (http, not https). Do not enter passwords or card details on this page.');
  if (result.userinfo) {
    warn('danger', 'userinfo', `The part before "@" is not the website. This link really goes to ${u.hostname}.`);
  }
  if (u.port) warn('caution', 'port', `Uses an unusual port (:${u.port}).`);

  const host = u.hostname;
  if (IPV4.test(host) || host.startsWith('[')) {
    warn('caution', 'ip', 'Goes to a raw IP address instead of a named website. Legitimate businesses rarely do this.');
    result.registrable = host;
  } else {
    const ascii = splitHost(host);
    const uni = splitHost(result.hostUnicode);
    result.registrable = ascii.registrable;
    const asciiLabels = host.split('.');
    if (asciiLabels.some((l) => /^xn--/i.test(l))) {
      warn('danger', 'punycode', `Uses international characters: it is displayed as "${result.hostUnicode}" but the real address is "${host}". This is a common way to imitate a real site.`);
    }
    for (const label of result.hostUnicode.split('.')) {
      const scripts = scriptsOf(label).filter((x) => x !== 'Other');
      if (scripts.length > 1) {
        warn('danger', 'mixed-script', `"${label}" mixes ${scripts.join(' and ')} letters, which look alike but are different characters.`);
        break;
      }
    }
    // Look-alike of a well-known brand in the actual site name.
    const site = uni.site;
    const sk = skeleton(site);
    const exact = BRANDS.includes(site.toLowerCase());
    if (!exact) {
      const lookalike = BRANDS.find((b) => skeleton(b) === sk);
      const typo = !lookalike && site.length >= 6 ? BRANDS.find((b) => b.length >= 6 && !COMMON_WORDS.has(b) && editDistance(skeleton(b), sk, 1) === 1) : null;
      if (lookalike) warn('danger', 'lookalike', `"${uni.registrable}" looks like ${lookalike}, but it is a different website.`);
      else if (typo) warn('caution', 'typo', `"${uni.registrable}" is one letter away from ${typo}. Check the spelling carefully.`);
    }
    // A brand name used as a subdomain or a word in someone else's domain.
    if (!exact) {
      const words = [...uni.sub, ...site.split('-')].flatMap((w) => w.split('-')).filter(Boolean);
      const borrowed = BRANDS.find((b) => b.length >= 4 && !COMMON_WORDS.has(b) && words.some((w) => skeleton(w) === skeleton(b)));
      if (borrowed) warn('danger', 'brand-in-subdomain', `Mentions "${borrowed}", but the actual website is ${uni.registrable}.`);
    }
    if (SHORTENERS.has(host.replace(/^www\./, ''))) {
      warn('caution', 'shortener', 'This is a link shortener: the real destination is hidden until you open it.');
    }
    if (asciiLabels.length > 5) warn('caution', 'many-subdomains', `Has many parts before the real site (${uni.registrable}).`);
  }
  if (raw.length > 300) warn('info', 'long', 'This is a very long link. Long links can hide tracking or the real destination.');

  const order = { danger: 3, caution: 2, info: 1 };
  result.level = warnings.reduce((lvl, w) => (order[w.level] > (order[lvl] || 0) ? w.level : lvl), 'ok');
  return result;
}
