/**
 * QR code types and their form fields. Field ids are shared by the
 * generator forms, the payload builders (payloads.js) and the batch CSV
 * columns, so a CSV header "ssid,password,encryption" maps straight onto the
 * Wi-Fi builder. Pure data.
 */

/**
 * @typedef {{
 *   id: string, label: string,
 *   kind: 'text'|'url'|'email'|'tel'|'password'|'textarea'|'select'|'checkbox'|'datetime'|'decimal',
 *   required?: boolean, placeholder?: string, help?: string, autocomplete?: string,
 *   options?: [string, string][], value?: string, wide?: boolean, maxlength?: number
 * }} Field
 */

/** @type {{id: string, name: string, slug: string, fields: Field[], sample: Record<string,string>}[]} */
export const TYPES = [
  {
    id: 'url',
    name: 'URL',
    slug: 'url-qr-code-generator',
    fields: [{ id: 'url', label: 'Web address', kind: 'url', required: true, placeholder: 'https://example.com', autocomplete: 'url', wide: true, maxlength: 2000 }],
    sample: { url: 'https://example.com/menu' }
  },
  {
    id: 'text',
    name: 'Text',
    slug: 'text-qr-code-generator',
    fields: [{ id: 'text', label: 'Text', kind: 'textarea', required: true, placeholder: 'Any text: a note, a serial number, a short message…', wide: true, maxlength: 2900 }],
    sample: { text: 'Hello from QRaft!' }
  },
  {
    id: 'wifi',
    name: 'Wi-Fi',
    slug: 'wifi-qr-code-generator',
    fields: [
      { id: 'ssid', label: 'Network name (SSID)', kind: 'text', required: true, placeholder: 'MyHomeWiFi', autocomplete: 'off', maxlength: 64 },
      {
        id: 'encryption',
        label: 'Security',
        kind: 'select',
        options: [
          ['WPA', 'WPA / WPA2 / WPA3 (most networks)'],
          ['WEP', 'WEP (old routers)'],
          ['nopass', 'None (open network)']
        ],
        value: 'WPA'
      },
      { id: 'password', label: 'Password', kind: 'password', placeholder: 'Wi-Fi password', autocomplete: 'off', maxlength: 63, help: 'Stays on this device. It is only put into the QR code.' },
      { id: 'hidden', label: 'Hidden network (does not broadcast its name)', kind: 'checkbox' }
    ],
    sample: { ssid: 'Cafe Guest', encryption: 'WPA', password: 'coffee-time-2026', hidden: '' }
  },
  {
    id: 'vcard',
    name: 'Contact card',
    slug: 'vcard-qr-code-generator',
    fields: [
      { id: 'first', label: 'First name', kind: 'text', autocomplete: 'given-name' },
      { id: 'last', label: 'Last name', kind: 'text', autocomplete: 'family-name' },
      { id: 'org', label: 'Organisation', kind: 'text', autocomplete: 'organization' },
      { id: 'title', label: 'Job title', kind: 'text', autocomplete: 'organization-title' },
      { id: 'mobile', label: 'Mobile phone', kind: 'tel', autocomplete: 'tel' },
      { id: 'phone', label: 'Work phone', kind: 'tel' },
      { id: 'email', label: 'Email', kind: 'email', autocomplete: 'email' },
      { id: 'website', label: 'Website', kind: 'url', autocomplete: 'url' },
      { id: 'street', label: 'Street address', kind: 'text', autocomplete: 'street-address', wide: true },
      { id: 'city', label: 'City', kind: 'text', autocomplete: 'address-level2' },
      { id: 'region', label: 'State / region', kind: 'text', autocomplete: 'address-level1' },
      { id: 'postal', label: 'Postal code', kind: 'text', autocomplete: 'postal-code' },
      { id: 'country', label: 'Country', kind: 'text', autocomplete: 'country-name' },
      { id: 'note', label: 'Note', kind: 'textarea', wide: true, maxlength: 500 }
    ],
    sample: { first: 'Ada', last: 'Lovelace', org: 'Analytical Engines Ltd', title: 'Lead Programmer', mobile: '+44 20 7946 0000', email: 'ada@example.com', website: 'example.com' }
  },
  {
    id: 'email',
    name: 'Email',
    slug: 'email-qr-code-generator',
    fields: [
      { id: 'to', label: 'Email address', kind: 'email', required: true, placeholder: 'hello@example.com', autocomplete: 'email' },
      { id: 'subject', label: 'Subject', kind: 'text', maxlength: 200 },
      { id: 'body', label: 'Message', kind: 'textarea', wide: true, maxlength: 1500 }
    ],
    sample: { to: 'hello@example.com', subject: 'Question', body: '' }
  },
  {
    id: 'sms',
    name: 'SMS',
    slug: 'sms-qr-code-generator',
    fields: [
      { id: 'phone', label: 'Phone number', kind: 'tel', required: true, placeholder: '+1 555 123 4567', help: 'Include the country code (for example +1) so it works abroad.' },
      { id: 'message', label: 'Message', kind: 'textarea', wide: true, maxlength: 1000 }
    ],
    sample: { phone: '+15551234567', message: 'JOIN' }
  },
  {
    id: 'phone',
    name: 'Phone',
    slug: 'phone-qr-code-generator',
    fields: [{ id: 'phone', label: 'Phone number', kind: 'tel', required: true, placeholder: '+1 555 123 4567', help: 'Include the country code (for example +1) so it works abroad.' }],
    sample: { phone: '+15551234567' }
  },
  {
    id: 'event',
    name: 'Calendar event',
    slug: 'calendar-event-qr-code-generator',
    fields: [
      { id: 'title', label: 'Event title', kind: 'text', required: true, wide: true, maxlength: 200 },
      { id: 'allday', label: 'All-day event', kind: 'checkbox' },
      { id: 'start', label: 'Starts', kind: 'datetime', required: true },
      { id: 'end', label: 'Ends', kind: 'datetime' },
      { id: 'location', label: 'Location', kind: 'text', wide: true, maxlength: 300 },
      { id: 'description', label: 'Description', kind: 'textarea', wide: true, maxlength: 1000 }
    ],
    sample: { title: 'Open day', start: '2027-03-06T10:00', end: '2027-03-06T14:00', location: 'Town Hall' }
  },
  {
    id: 'geo',
    name: 'Location',
    slug: 'location-qr-code-generator',
    fields: [
      { id: 'lat', label: 'Latitude', kind: 'decimal', required: true, placeholder: '51.5007', help: 'Between -90 and 90.' },
      { id: 'lng', label: 'Longitude', kind: 'decimal', required: true, placeholder: '-0.1246', help: 'Between -180 and 180.' }
    ],
    sample: { lat: '51.5007', lng: '-0.1246' }
  }
];

export const typeById = (id) => TYPES.find((t) => t.id === id);
export const typeBySlug = (slug) => TYPES.find((t) => t.slug === slug);

/** Column names accepted for a batch row of each type (besides "type" and "filename"). */
export function csvColumns(typeId) {
  return (typeById(typeId)?.fields || []).map((f) => f.id);
}
