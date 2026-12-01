import { describe, it, expect } from 'vitest';
import {
  escapeWifi, escapeText, cleanPhone, buildUrl, buildText, buildWifi, buildVcard, buildEmail, buildSms, buildPhone,
  buildEvent, buildGeo, buildPayload, parseLocalDateTime, BUILDERS
} from '../src/lib/payloads.js';
import { TYPES } from '../src/lib/types.js';

describe('Wi-Fi payloads', () => {
  it('escapes \\ ; , : and "', () => {
    expect(escapeWifi('a\\b;c,d:e"f')).toBe('a\\\\b\\;c\\,d\\:e\\"f');
  });

  it('builds a WPA network', () => {
    expect(buildWifi({ ssid: 'Home', password: 'correct horse', encryption: 'WPA' })).toEqual({ ok: true, text: 'WIFI:T:WPA;S:Home;P:correct horse;;' });
  });

  it('escapes special characters in SSID and password', () => {
    const r = buildWifi({ ssid: 'Café;Net', password: 'pa:ss;wo,rd"\\', encryption: 'WPA2' });
    expect(r.text).toBe('WIFI:T:WPA;S:Café\\;Net;P:pa\\:ss\\;wo\\,rd\\"\\\\;;');
  });

  it('open networks have no password and hidden adds H:true', () => {
    expect(buildWifi({ ssid: 'Free', encryption: 'nopass', password: 'ignored', hidden: 'true' }).text).toBe('WIFI:T:nopass;S:Free;H:true;;');
    expect(buildWifi({ ssid: 'Free', encryption: 'none' }).text).toBe('WIFI:T:nopass;S:Free;;');
  });

  it('validates', () => {
    expect(buildWifi({ ssid: '' }).field).toBe('ssid');
    expect(buildWifi({ ssid: 'x', encryption: 'WPA', password: '' }).field).toBe('password');
    expect(buildWifi({ ssid: 'x', encryption: 'WPA', password: 'short' }).field).toBe('password');
    expect(buildWifi({ ssid: 'x', encryption: 'WEP', password: 'abcde' }).ok).toBe(true);
    expect(buildWifi({ ssid: 'x', encryption: 'WEP', password: 'abcdef' }).ok).toBe(false);
    expect(buildWifi({ ssid: 'x', encryption: 'TKIP?', password: 'abcdefgh' }).field).toBe('encryption');
  });

  it('keeps leading/trailing spaces in the SSID (they are part of the name)', () => {
    expect(buildWifi({ ssid: ' Net ', encryption: 'nopass' }).text).toBe('WIFI:T:nopass;S: Net ;;');
  });
});

describe('vCard payloads', () => {
  it('escapes text values', () => {
    expect(escapeText('a,b;c\\d\ne')).toBe('a\\,b\\;c\\\\d\\ne');
  });

  it('builds a vCard 3.0 with CRLF lines', () => {
    const r = buildVcard({ first: 'Ada', last: 'Lovelace', org: 'Engines, Ltd', mobile: '+44 (20) 7946-0000', email: 'ada@example.com', website: 'example.com', city: 'London', country: 'UK', note: 'Line 1\nLine 2' });
    expect(r.ok).toBe(true);
    const lines = r.text.split('\r\n');
    expect(lines[0]).toBe('BEGIN:VCARD');
    expect(lines[1]).toBe('VERSION:3.0');
    expect(lines).toContain('N:Lovelace;Ada;;;');
    expect(lines).toContain('FN:Ada Lovelace');
    expect(lines).toContain('ORG:Engines\\, Ltd');
    expect(lines).toContain('TEL;TYPE=CELL:+442079460000');
    expect(lines).toContain('EMAIL;TYPE=INTERNET:ada@example.com');
    expect(lines).toContain('URL:https://example.com');
    expect(lines).toContain('ADR;TYPE=WORK:;;;London;;;UK');
    expect(lines).toContain('NOTE:Line 1\\nLine 2');
    expect(lines.at(-1)).toBe('END:VCARD');
    expect(r.text.includes('\n') && !/[^\r]\n/.test(r.text)).toBe(true);
  });

  it('uses the organisation as the display name when there is no person name', () => {
    expect(buildVcard({ org: 'ACME' }).text).toContain('FN:ACME');
  });

  it('validates', () => {
    expect(buildVcard({}).ok).toBe(false);
    expect(buildVcard({ first: 'A', email: 'not-an-email' }).field).toBe('email');
    expect(buildVcard({ first: 'A', website: 'not a site' }).field).toBe('website');
  });
});

describe('other payloads', () => {
  it('URL: adds https:// and rejects other schemes', () => {
    expect(buildUrl({ url: 'example.com/menu' }).text).toBe('https://example.com/menu');
    expect(buildUrl({ url: 'example.com:8080/x' }).text).toBe('https://example.com:8080/x');
    expect(buildUrl({ url: 'http://example.com' }).text).toBe('http://example.com');
    expect(buildUrl({ url: 'javascript:alert(1)' }).ok).toBe(false);
    expect(buildUrl({ url: 'data:text/html,hi' }).ok).toBe(false);
    expect(buildUrl({ url: 'exa mple.com' }).ok).toBe(false);
    expect(buildUrl({ url: 'nodot' }).ok).toBe(false);
    expect(buildUrl({ url: '' }).ok).toBe(false);
  });

  it('text is kept exactly', () => {
    expect(buildText({ text: '  hello\nworld ' }).text).toBe('  hello\nworld ');
    expect(buildText({ text: '   ' }).ok).toBe(false);
  });

  it('email: mailto with encoded subject and body', () => {
    expect(buildEmail({ to: 'a@b.co', subject: 'Hi & bye', body: 'Line 1\nLine 2' }).text).toBe('mailto:a@b.co?subject=Hi%20%26%20bye&body=Line%201%0ALine%202');
    expect(buildEmail({ to: 'a@b.co' }).text).toBe('mailto:a@b.co');
    expect(buildEmail({ to: 'nope' }).ok).toBe(false);
  });

  it('sms and phone', () => {
    expect(cleanPhone(' +1 (555) 123-4567 ')).toBe('+15551234567');
    expect(buildSms({ phone: '+1 555 123 4567', message: 'JOIN now' }).text).toBe('SMSTO:+15551234567:JOIN now');
    expect(buildSms({ phone: '555-1234' }).text).toBe('SMSTO:5551234');
    expect(buildPhone({ phone: '+44 20 7946 0000' }).text).toBe('tel:+442079460000');
    expect(buildPhone({ phone: 'abc' }).ok).toBe(false);
  });

  it('geo: validates ranges and rounds to 6 decimals', () => {
    expect(buildGeo({ lat: '51.50072919', lng: '-0.1246254' }).text).toBe('geo:51.500729,-0.124625');
    expect(buildGeo({ lat: '51,5', lng: '0' }).text).toBe('geo:51.5,0');
    expect(buildGeo({ lat: '91', lng: '0' }).field).toBe('lat');
    expect(buildGeo({ lat: '0', lng: '-181' }).field).toBe('lng');
    expect(buildGeo({ lat: '1e3', lng: '0' }).ok).toBe(false);
  });
});

describe('calendar events', () => {
  it('parses date and date-time inputs and rejects impossible dates', () => {
    expect(parseLocalDateTime('2027-03-06T10:00')).toMatchObject({ y: 2027, m: 3, d: 6, hh: 10, mm: 0, dateOnly: false });
    expect(parseLocalDateTime('2027-03-06')).toMatchObject({ dateOnly: true });
    expect(parseLocalDateTime('2027-02-30')).toBeNull();
    expect(parseLocalDateTime('2027-03-06T25:00')).toBeNull();
  });

  it('builds a timed VEVENT with escaped text', () => {
    const r = buildEvent({ title: 'Open day; tours, cake', start: '2027-03-06T10:00', end: '2027-03-06T14:30', location: 'Town Hall', description: 'Bring\nfriends' });
    expect(r.text.split('\r\n')).toEqual([
      'BEGIN:VEVENT',
      'SUMMARY:Open day\\; tours\\, cake',
      'DTSTART:20270306T100000',
      'DTEND:20270306T143000',
      'LOCATION:Town Hall',
      'DESCRIPTION:Bring\\nfriends',
      'END:VEVENT'
    ]);
  });

  it('all-day events use VALUE=DATE with an exclusive end date', () => {
    const r = buildEvent({ title: 'Fair', start: '2027-12-31', allday: 'true' });
    expect(r.text).toContain('DTSTART;VALUE=DATE:20271231');
    expect(r.text).toContain('DTEND;VALUE=DATE:20280101');
    const multi = buildEvent({ title: 'Fest', start: '2027-07-01T00:00', end: '2027-07-03', allday: true });
    expect(multi.text).toContain('DTEND;VALUE=DATE:20270704');
  });

  it('validates order and required fields', () => {
    expect(buildEvent({ start: '2027-01-01T10:00' }).field).toBe('title');
    expect(buildEvent({ title: 'x', start: '2027-01-01' }).field).toBe('start');
    expect(buildEvent({ title: 'x', start: '2027-01-02T10:00', end: '2027-01-01T10:00' }).field).toBe('end');
  });
});

describe('type registry', () => {
  it('every type has a builder and a valid sample', () => {
    for (const t of TYPES) {
      expect(typeof BUILDERS[t.id]).toBe('function');
      expect(buildPayload(t.id, t.sample).ok).toBe(true);
    }
    expect(buildPayload('nope', {}).ok).toBe(false);
  });
});
