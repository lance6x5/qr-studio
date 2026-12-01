import { describe, it, expect } from 'vitest';
import { classify, parseWifi, parseVcard, parseEvent, parseEmail, parseSms, parseGeo, unescapeText } from '../src/lib/parse.js';
import { buildPayload } from '../src/lib/payloads.js';
import { TYPES } from '../src/lib/types.js';
import { decode, toUnicode } from '../src/lib/punycode.js';
import { analyzeUrl, skeleton, editDistance, splitHost, scriptsOf } from '../src/lib/url-safety.js';

describe('classify scanned content (builder -> parser round trip)', () => {
  it('recognises every type QRaft can make', () => {
    for (const t of TYPES) {
      const { text } = buildPayload(t.id, t.sample);
      expect(classify(text).type).toBe(t.id);
    }
  });

  it('Wi-Fi: unescapes special characters', () => {
    const { text } = buildPayload('wifi', { ssid: 'A;B,C:D"E\\F', password: 'p;w:d,"\\x', encryption: 'WPA', hidden: true });
    expect(parseWifi(text)).toEqual({ ssid: 'A;B,C:D"E\\F', password: 'p;w:d,"\\x', encryption: 'WPA', hidden: true });
    expect(parseWifi('WIFI:S:Open;;')).toMatchObject({ ssid: 'Open', encryption: 'nopass' });
  });

  it('vCard: reads names, phones, emails and escaped text', () => {
    const { text } = buildPayload('vcard', { first: 'Ada', last: 'Lovelace', org: 'Engines, Ltd', mobile: '+44 1', email: 'a@b.co', note: 'x;y\nz' });
    const v = parseVcard(text);
    expect(v).toMatchObject({ first: 'Ada', last: 'Lovelace', name: 'Ada Lovelace', org: 'Engines, Ltd', note: 'x;y\nz' });
    expect(v.phones).toEqual([{ type: 'Mobile', value: '+441' }]);
    expect(v.emails).toEqual(['a@b.co']);
    expect(unescapeText('a\\,b\\;c\\nd\\\\e')).toBe('a,b;c\nd\\e');
  });

  it('vCard: handles folded lines and item-prefixed properties', () => {
    const v = parseVcard('BEGIN:VCARD\r\nVERSION:3.0\r\nFN:Very Long\r\n  Name\r\nitem1.EMAIL;type=INTERNET:x@y.z\r\nEND:VCARD');
    expect(v.name).toBe('Very Long Name');
    expect(v.emails).toEqual(['x@y.z']);
  });

  it('events: reads times and all-day', () => {
    const { text } = buildPayload('event', { title: 'Fair, big', start: '2027-07-01', allday: true });
    expect(parseEvent(text)).toMatchObject({ title: 'Fair, big', start: '2027-07-01', allDay: true });
    const timed = parseEvent('BEGIN:VCALENDAR\nBEGIN:VEVENT\nSUMMARY:X\nDTSTART:20270101T093000Z\nEND:VEVENT\nEND:VCALENDAR');
    expect(timed).toMatchObject({ title: 'X', start: '2027-01-01 09:30 UTC', allDay: false });
  });

  it('email, sms, geo variants', () => {
    expect(parseEmail('mailto:a@b.co?subject=Hi%20there&body=x+y')).toMatchObject({ to: 'a@b.co', subject: 'Hi there', body: 'x y' });
    expect(parseEmail('MATMSG:TO:a@b.co;SUB:Hello;BODY:Text;;')).toMatchObject({ to: 'a@b.co', subject: 'Hello', body: 'Text' });
    expect(parseSms('sms:+15551234?body=Hi%21')).toEqual({ phone: '+15551234', message: 'Hi!' });
    expect(parseSms('SMSTO:123:a:b')).toEqual({ phone: '123', message: 'a:b' });
    expect(parseGeo('geo:51.5,-0.12?q=London')).toEqual({ lat: 51.5, lng: -0.12 });
    expect(parseGeo('geo:91,0')).toBeNull();
  });

  it('links, bare domains, dangerous schemes and plain text', () => {
    expect(classify('https://example.com').type).toBe('url');
    expect(classify('example.com/menu').data).toMatchObject({ bare: true });
    expect(classify('javascript:alert(1)').type).toBe('url');
    expect(classify('intent://scan/#Intent;scheme=x;end').type).toBe('url');
    expect(classify('Hello world').type).toBe('text');
    expect(classify('Table 7: https://x.y').type).toBe('text');
  });
});

describe('punycode', () => {
  it('decodes RFC 3492 sample strings', () => {
    expect(decode('bcher-kva')).toBe('bücher');
    expect(decode('mnchen-3ya')).toBe('münchen');
    expect(decode('wgv71a119e')).toBe('日本語');
    expect(toUnicode('xn--bcher-kva.example')).toBe('bücher.example');
    expect(toUnicode('plain.example')).toBe('plain.example');
    expect(toUnicode('xn--!!!.com')).toBe('xn--!!!.com');
  });

  it('matches how the URL parser encodes look-alike domains', () => {
    const fake = 'pаypal.com'; // Cyrillic "а"
    const ascii = new URL(`https://${fake}`).hostname;
    expect(ascii.startsWith('xn--')).toBe(true);
    expect(toUnicode(ascii)).toBe(fake);
  });
});

describe('link safety', () => {
  const codes = (url) => analyzeUrl(url).warnings.map((w) => w.code);

  it('plain https link to a normal site has no warnings', () => {
    const a = analyzeUrl('https://www.example.com/menu?table=7');
    expect(a.level).toBe('ok');
    expect(a.canOpen).toBe(true);
    expect(a.registrable).toBe('example.com');
    expect(a.rest).toBe('/menu?table=7');
  });

  it('real brand domains are not flagged', () => {
    for (const u of ['https://www.paypal.com/signin', 'https://accounts.google.com', 'https://github.com/lance6x5', 'https://bbc.co.uk', 'https://lance6x5.github.io/qr-studio/']) {
      expect(analyzeUrl(u).level).toBe('ok');
    }
  });

  it('flags punycode / mixed-script look-alikes', () => {
    const a = analyzeUrl('https://pаypal.com/login'); // Cyrillic а
    expect(a.level).toBe('danger');
    expect(codes('https://pаypal.com/login')).toEqual(expect.arrayContaining(['punycode', 'mixed-script', 'lookalike']));
    expect(a.hostUnicode).toBe('pаypal.com');
    expect(a.hostAscii).toMatch(/^xn--/);
  });

  it('flags digit/letter swaps and typos of brands', () => {
    expect(codes('https://paypa1.com')).toContain('lookalike');
    expect(codes('https://rnicrosoft.com')).toContain('lookalike');
    expect(codes('https://g00gle.com')).toContain('lookalike');
    expect(codes('https://amazom.com')).toContain('typo');
  });

  it('flags a brand used as a subdomain or word', () => {
    expect(codes('https://paypal.com.secure-login.io/')).toContain('brand-in-subdomain');
    expect(codes('https://netflix-billing.com')).toContain('brand-in-subdomain');
    expect(analyzeUrl('https://paypal.com.secure-login.io/').registrable).toBe('secure-login.io');
  });

  it('flags the user@host trick', () => {
    const a = analyzeUrl('https://www.google.com@evil.example/x');
    expect(a.hostAscii).toBe('evil.example');
    expect(codes('https://www.google.com@evil.example/x')).toContain('userinfo');
    expect(a.level).toBe('danger');
  });

  it('flags IPs, http, ports and shorteners', () => {
    expect(codes('http://192.168.1.1/login')).toEqual(expect.arrayContaining(['ip', 'http']));
    expect(codes('https://example.com:8443/')).toContain('port');
    expect(codes('https://bit.ly/abc')).toContain('shortener');
  });

  it('never allows code-running schemes to be opened', () => {
    for (const u of ['javascript:alert(1)', 'data:text/html,<b>x</b>', 'intent://x#Intent;end', 'file:///etc/passwd']) {
      const a = analyzeUrl(u);
      expect(a.canOpen).toBe(false);
      expect(a.level).toBe('danger');
    }
  });

  it('bare domains are analysed as https', () => {
    const a = analyzeUrl('example.com/menu');
    expect(a.href).toBe('https://example.com/menu');
    expect(codes('example.com/menu')).toContain('bare');
  });

  it('helpers', () => {
    expect(skeleton('PayPa1')).toBe(skeleton('paypal'));
    expect(skeleton('rn')).toBe('m');
    expect(editDistance('amazon', 'amazom')).toBe(1);
    expect(editDistance('amazon', 'google', 2)).toBe(3);
    expect(splitHost('a.b.example.co.uk')).toMatchObject({ site: 'example', suffix: 'co.uk', registrable: 'example.co.uk' });
    expect(scriptsOf('pаypal').sort()).toEqual(['Cyrillic', 'Latin']);
  });
});
