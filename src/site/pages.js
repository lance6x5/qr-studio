/**
 * Site content for every page: titles, meta descriptions, H1s, help text,
 * FAQ (also emitted as FAQPage JSON-LD) and related links.
 *
 * Pure data with no browser or Node APIs, so it can be imported by
 * vite.config.js (build-time page rendering), the runtime, and tests.
 */
import { TYPES } from '../lib/types.js';

export const SITE = {
  brand: 'QRaft',
  tagline: 'Static QR codes, crafted to last.',
  repo: 'qr-studio',
  owner: 'lance6x5',
  base: '/qr-studio/',
  origin: 'https://lance6x5.github.io',
  studio: 'Silverlight DevTech',
  homepage: 'https://lance6x5.github.io/',
  themeLight: '#0b6157',
  themeDark: '#0c1a19'
};

export const SITE_URL = `${SITE.origin}${SITE.base}`;
export const REPO_URL = `https://github.com/${SITE.owner}/${SITE.repo}`;

/** The promise shown on generator pages. Keep in sync with README. */
export const BADGE_TEXT = 'Static code: no redirect, no tracking, never expires. Made on your device.';

const COMMON_FAQ = {
  expire: ['Will my QR code stop working?', 'No. QRaft makes static codes: the content is stored in the code itself, not behind a redirect link. There is no account, subscription or server that could switch it off, so it works for as long as the content is valid.'],
  free: ['Is it really free? Is there a sign-up?', 'Yes, it is free with no sign-up, no watermark and no limit on downloads. Commercial use of the printed codes you make is fine; the license only restricts reselling or rehosting the QRaft software itself.'],
  private: ['Is my data uploaded?', 'No. Codes are generated in your browser and never sent to a server. The only outside request QRaft makes is an anonymous visit count, which carries none of your content.'],
  verify: ['How do I know the code scans?', 'Before you can download, QRaft decodes the finished image on your device and checks that it reads back exactly what you typed. If a colour or logo choice breaks it, you see why and how to fix it.']
};

/**
 * Generator pages, one per QR type, in navigation order.
 * `slug` is also the folder name (e.g. wifi-qr-code-generator/index.html).
 */
const GEN_CONTENT = {
  url: {
    nav: 'URL',
    title: 'URL QR Code Generator – Free, No Sign-Up, Never Expires | QRaft',
    description: 'Turn any link into a static QR code that never expires. Custom colours, dot styles and logo, PNG and SVG download, verified to scan. Free, no sign-up, no tracking redirect.',
    h1: 'URL QR code generator',
    lead: 'Paste a link and get a QR code that points straight to it: no redirect service in between, so it never expires.',
    card: 'Link to a website, menu, form or file.',
    help: [
      'Type or paste a web address. If you leave out "https://", QRaft adds it. Style the code, wait for the green "Verified" check, then download a PNG for screens or an SVG for print.',
      'Many "free" QR sites encode their own short link that redirects to yours, so they can count scans and later switch the code off unless you pay. QRaft encodes your exact link, so scans go directly to your site and nobody can disable it.',
      'Keep links short where you can: shorter content makes a smaller, less dense code that scans faster from further away.'
    ],
    faq: [COMMON_FAQ.expire, ['Can I change where the code points later?', 'Not for a static code: the link is the code. If you need to change it later, point the code at a page you control (for example yoursite.com/menu) and update that page instead.'], ['Can I track how many people scan it?', 'Not with QRaft, on purpose: tracking requires a redirect server. Add campaign parameters (like ?utm_source=poster) to your link and your own website analytics will see the visits.'], COMMON_FAQ.verify, COMMON_FAQ.free]
  },
  text: {
    nav: 'Text',
    title: 'Text QR Code Generator – Free, Offline, No Sign-Up | QRaft',
    description: 'Put any plain text into a QR code: notes, serial numbers, instructions. Works offline, no sign-up, nothing uploaded. Download PNG or SVG, verified to scan.',
    h1: 'Text QR code generator',
    lead: 'Encode any text exactly as typed. When scanned, phones show the text; nothing needs to be online.',
    card: 'Any text: notes, codes, instructions.',
    help: [
      'Type your text, choose a style and download. The text is stored in the code itself and shown by the scanner app, so it works without an internet connection.',
      'Up to about 2,900 characters fit at the lowest error correction, but long text makes a very dense code. For anything over a few hundred characters, consider linking to a page instead.',
      'Emoji and non-Latin scripts are encoded as UTF-8, which modern phone cameras read correctly.'
    ],
    faq: [['How much text fits in a QR code?', 'Up to 2,953 bytes at error correction L. Accented letters and emoji take 2 to 4 bytes each. QRaft tells you when it is too long.'], ['Does the person scanning need internet?', 'No. Plain text is inside the code, so it shows even offline.'], COMMON_FAQ.private, COMMON_FAQ.verify]
  },
  wifi: {
    nav: 'Wi-Fi',
    title: 'Wi-Fi QR Code Generator – Free, No Sign-Up, Password Stays Private | QRaft',
    description: 'Make a QR code that joins your Wi-Fi network in one scan. WPA/WPA2/WPA3, WEP, open and hidden networks. Your password never leaves your device. Free, printable.',
    h1: 'Wi-Fi QR code generator',
    lead: 'Guests scan once and they are connected: no spelling out a long password. Your Wi-Fi password is never uploaded.',
    card: 'Join a Wi-Fi network in one scan.',
    help: [
      'Enter the network name (SSID) exactly as it appears on your devices, including capitals and spaces, choose the security type and type the password. Most home and office networks use WPA/WPA2/WPA3.',
      'Special characters such as ; , : " and \\ are escaped automatically, so passwords with punctuation still work. Tick "Hidden network" only if your router does not broadcast its name.',
      'On iPhone (iOS 11+) and Android (10+), open the camera, point it at the code and tap the "Join network" prompt. Print it for a guest room, café table or office reception.',
      'The password is put only into the QR code image on your device. QRaft does not upload it, and it is only saved in this browser if you choose "Save to My codes".'
    ],
    faq: [['Is it safe to put my Wi-Fi password in a QR code?', 'Anyone who can scan the code can join, exactly as if you told them the password, so only display it where you would share the password anyway. Many routers offer a separate guest network for this.'], ['Which security type should I choose?', 'Choose WPA / WPA2 / WPA3 for almost any router made after 2006. WEP is only for very old equipment. "None" is for open networks without a password.'], ['My phone says it cannot join. What is wrong?', 'The network name and password must match exactly, including upper and lower case. Also check that the phone supports the network band and security type.'], ['Is my Wi-Fi password uploaded?', 'No. The code is generated in your browser. You can switch off your internet connection and it still works.'], COMMON_FAQ.expire]
  },
  vcard: {
    nav: 'Contact',
    title: 'vCard QR Code Generator – Contact Card QR, Free, No Sign-Up | QRaft',
    description: 'Create a vCard QR code for business cards and badges: name, phone, email, website and address saved to the phone in one scan. Free, private, no sign-up.',
    h1: 'vCard (contact card) QR code generator',
    lead: 'Put your contact details on a business card or badge; one scan adds you to the phone’s contacts.',
    card: 'Save a contact to the phone in one scan.',
    help: [
      'Fill in the fields you want to share and leave the rest empty. QRaft writes a vCard 3.0 contact, the version that iPhone and Android cameras import most reliably.',
      'Commas, semicolons and line breaks are escaped correctly, so addresses and notes come through intact.',
      'The more fields you fill in, the denser the code. For a small printed business card, keep it to name, phone, email and website.'
    ],
    faq: [['What happens when someone scans it?', 'The phone offers to create a new contact with the details filled in. Nothing is sent anywhere: the details are inside the code.'], ['How big can I print it?', 'For a business card, at least 2 cm (0.8 in) wide with the quiet zone. Download the print SVG for sharp edges at any size.'], COMMON_FAQ.private, COMMON_FAQ.verify]
  },
  email: {
    nav: 'Email',
    title: 'Email QR Code Generator – Free, No Sign-Up | QRaft',
    description: 'Create a QR code that opens a new email with the address, subject and message filled in. Free, private, no sign-up. PNG and SVG, verified to scan.',
    h1: 'Email QR code generator',
    lead: 'Scanning opens the person’s email app with a new message to you, ready to send.',
    card: 'Open a pre-filled email.',
    help: [
      'Enter the address and, optionally, a subject and message. QRaft creates a standard mailto: link, which phone cameras offer to open in the default mail app.',
      'Use a clear subject (for example "Feedback: Table 7") so you can sort the replies easily.'
    ],
    faq: [['Does it send the email automatically?', 'No. It only opens a draft; the person decides whether to send it.'], COMMON_FAQ.expire, COMMON_FAQ.private]
  },
  sms: {
    nav: 'SMS',
    title: 'SMS QR Code Generator – Pre-Filled Text Message, Free | QRaft',
    description: 'Make a QR code that opens a text message to your number with the message pre-filled, great for opt-ins and feedback. Free, no sign-up, works offline.',
    h1: 'SMS QR code generator',
    lead: 'Scanning opens the messages app with your number and message filled in.',
    card: 'Start a pre-filled text message.',
    help: [
      'Enter the phone number with its country code and an optional message. QRaft uses the SMSTO: format that iPhone and Android cameras understand.',
      'The person scanning still has to press Send, and normal message charges apply on their plan.'
    ],
    faq: [['Will it send a message without asking?', 'No. Phones always show the message first and let the person decide.'], COMMON_FAQ.expire, COMMON_FAQ.private]
  },
  phone: {
    nav: 'Phone',
    title: 'Phone Number QR Code Generator – Call in One Scan, Free | QRaft',
    description: 'Create a QR code that dials your phone number in one scan. Free, no sign-up, no tracking, never expires. PNG and SVG download.',
    h1: 'Phone number QR code generator',
    lead: 'Scanning offers to call your number: handy on posters, vans and shop windows.',
    card: 'Call a number in one scan.',
    help: [
      'Enter the number including its country code, for example +1 for the US or +44 for the UK. Spaces and dashes are removed automatically.',
      'Phones always ask before dialling.'
    ],
    faq: [['Does the phone call straight away?', 'No. The phone shows the number and asks before dialling.'], COMMON_FAQ.expire, COMMON_FAQ.free]
  },
  event: {
    nav: 'Event',
    title: 'Calendar Event QR Code Generator – Add to Calendar, Free | QRaft',
    description: 'Make a QR code that adds an event to the phone’s calendar: title, date, time, location and details. Free, no sign-up, works offline.',
    h1: 'Calendar event QR code generator',
    lead: 'One scan offers to add your event to the calendar: put it on flyers, posters and invitations.',
    card: 'Add an event to the calendar.',
    help: [
      'Enter a title and start time, plus an optional end time, location and description. Tick "All-day event" for festivals and deadlines.',
      'Times are saved as local "floating" times, so an event at 10:00 shows at 10:00 wherever it is scanned. QRaft writes a standard iCalendar VEVENT.',
      'Support for event codes varies: Android cameras and most scanner apps add the event directly; on iPhone, some versions show the text and need a scanner app. Test with your audience’s phones.'
    ],
    faq: [['Which time zone is used?', 'None is attached: the time is shown as written in the code, in the local time of whoever scans it. For online events across time zones, mention the time zone in the description.'], ['Does it work on iPhone?', 'Many iPhone versions recognise event codes; some only show the text. Linking to an .ics file on your website is the most widely supported alternative.'], COMMON_FAQ.private]
  },
  geo: {
    nav: 'Location',
    title: 'Location QR Code Generator – Geo Coordinates to Map, Free | QRaft',
    description: 'Create a QR code that opens a map at exact coordinates. Use your current location or type latitude and longitude. Free, private, no sign-up.',
    h1: 'Location (geo) QR code generator',
    lead: 'Point people to an exact spot: an entrance, a parking area or a meeting point.',
    card: 'Open a map at exact coordinates.',
    help: [
      'Type the latitude and longitude, or press "Use my location" (your browser asks first, and the location is only used on this page). QRaft creates a standard geo: link.',
      'You can copy coordinates from most map apps: long-press a spot to see them.',
      'Android opens geo: codes in the default map app. iPhone support is limited: for iPhone users, a map link generated with the URL generator is more reliable.'
    ],
    faq: [['Is my location sent anywhere?', 'No. "Use my location" asks your browser for coordinates and only puts them in the form. Nothing is uploaded or stored unless you save the code.'], ['How precise is it?', 'QRaft keeps 6 decimal places, about 10 cm.'], COMMON_FAQ.expire]
  }
};

export const GENERATORS = TYPES.map((t) => ({
  ...GEN_CONTENT[t.id],
  slug: t.slug,
  type: t.id,
  kind: 'generator',
  related: TYPES.filter((o) => o.id !== t.id)
    .slice(0, 3)
    .map((o) => o.slug)
}));

// Hand-picked related links for a few pages.
const RELATED = {
  wifi: ['vcard-qr-code-generator', 'url-qr-code-generator', 'batch-qr-code-generator'],
  url: ['wifi-qr-code-generator', 'batch-qr-code-generator', 'scan-qr-code'],
  vcard: ['email-qr-code-generator', 'phone-qr-code-generator', 'url-qr-code-generator'],
  event: ['location-qr-code-generator', 'url-qr-code-generator', 'text-qr-code-generator'],
  geo: ['calendar-event-qr-code-generator', 'url-qr-code-generator', 'wifi-qr-code-generator']
};
for (const g of GENERATORS) if (RELATED[g.type]) g.related = RELATED[g.type];

export const SCAN = {
  slug: 'scan-qr-code',
  kind: 'scan',
  nav: 'Scan',
  title: 'Scan QR Code Online – Camera or Image, Private & Safe | QRaft',
  description: 'Scan a QR code with your camera or from a photo or screenshot, right in the browser. Links are never opened automatically: see the full address and look-alike domain warnings first.',
  h1: 'Scan a QR code safely',
  lead: 'Use your camera or pick an image. QRaft shows what is inside before anything happens: links are never opened automatically.',
  card: 'Camera or image, with link safety checks.',
  help: [
    'Press "Start camera" and point it at a code, or choose a photo or screenshot (you can also paste an image). Scanning happens on your device; the camera picture and the decoded content are never uploaded.',
    'For links, QRaft shows the full address with the real website highlighted and warns about common tricks: look-alike letters (punycode such as "xn--"), mixed alphabets, a famous brand used as a subdomain, an "@" that hides the real site, raw IP addresses, unencrypted http and link shorteners that hide the destination.',
    'Fake QR stickers on parking meters, posters and parcels ("quishing") are a growing scam. If a link asks you to log in or pay, type the company’s address yourself instead.',
    'Wi-Fi codes show the network and password, contact cards and events can be downloaded as files, and phone numbers, messages and map locations only open when you press the button.'
  ],
  faq: [
    ['Does QRaft open links automatically?', 'Never. You always see the full link and any warnings first, and it only opens if you press "Open link". Links that run code or launch apps (javascript:, data:, intent:) cannot be opened from QRaft at all.'],
    ['Is the camera image uploaded?', 'No. Frames are decoded in your browser and thrown away. QRaft never records or stores camera images.'],
    ['What does the "look-alike" warning mean?', 'Some letters from other alphabets look identical to Latin ones, so "pаypal.com" with a Cyrillic "а" is a different website from paypal.com. QRaft decodes these addresses and warns you.'],
    ['Why does it not work on my browser?', 'Camera scanning needs a browser with camera access over https. If the camera is unavailable, take a photo with your camera app and choose it with "Scan an image".'],
    ['Can a QR code hack my phone?', 'A code is just text. The risk is what it leads to: a phishing page, a malicious download or an app action. That is why QRaft shows everything first and never acts on its own.']
  ],
  related: ['url-qr-code-generator', 'wifi-qr-code-generator', 'batch-qr-code-generator']
};

export const BATCH = {
  slug: 'batch-qr-code-generator',
  kind: 'batch',
  nav: 'Batch',
  title: 'Bulk QR Code Generator from CSV – Free ZIP Download | QRaft',
  description: 'Create hundreds of QR codes from a CSV or spreadsheet: links, text, Wi-Fi, contacts and more. Every code is verified to scan, then downloaded as a ZIP of PNG and SVG files.',
  h1: 'Batch QR code generator (CSV to ZIP)',
  lead: 'Paste or upload a CSV and get a ZIP with one verified PNG and SVG per row: asset tags, table numbers, event badges.',
  card: 'Many codes from a CSV, as a ZIP.',
  help: [
    'The first row must be a header. Add a "type" column (url, text, wifi, vcard, email, sms, phone, event or geo) and the columns for that type, plus an optional "filename" column. Without a type column, a "url" column makes links and a "text" column makes text codes.',
    'Columns: url: url · text: text · wifi: ssid, password, encryption (WPA, WEP or nopass), hidden · vcard: first, last, org, title, mobile, phone, email, website, street, city, region, postal, country, note · email: to, subject, body · sms: phone, message · phone: phone · event: title, start, end, allday, location, description (dates like 2027-03-06T10:00) · geo: lat, lng.',
    'Every code is rendered with your chosen style and decoded on your device before it goes into the ZIP. Rows that fail are listed with the reason, and report.csv in the ZIP records the result for every row.',
    'Up to 500 rows per batch. Everything happens in your browser, so your spreadsheet is never uploaded.'
  ],
  faq: [
    ['Can I use Excel or Google Sheets?', 'Yes. Save or download the sheet as CSV (comma, semicolon or tab separated all work), then upload it or paste the text.'],
    ['Is my spreadsheet uploaded?', 'No. The CSV is read, encoded, verified and zipped in your browser.'],
    ['What is in the ZIP?', 'One PNG and one SVG per successful row, named from the filename column (or the row number), plus report.csv with the status of every row.'],
    COMMON_FAQ.expire
  ],
  related: ['url-qr-code-generator', 'wifi-qr-code-generator', 'vcard-qr-code-generator']
};

export const PRIVACY = {
  slug: 'privacy-and-data',
  kind: 'privacy',
  nav: 'Your data',
  title: 'Privacy & Your Data – Export, Import, Reset | QRaft',
  description: 'What QRaft stores (only on your device), the one anonymous request it makes, and how to export, import or delete your saved codes.',
  h1: 'Privacy and your data',
  lead: 'QRaft has no accounts and no server. Here is exactly what it keeps on this device and the one request it makes.',
  card: 'Saved codes, export, import and reset.',
  related: ['scan-qr-code', 'url-qr-code-generator', 'batch-qr-code-generator']
};

export const HOME = {
  slug: '',
  kind: 'home',
  type: 'url',
  title: 'QRaft – Free QR Code Generator & Scanner, No Sign-Up, Codes Never Expire',
  description: 'Free static QR codes that never expire: URL, Wi-Fi, contact card, email, SMS, phone, calendar event and location. Custom styles and logo, verified to scan, PNG/SVG. No sign-up, no tracking.',
  h1: 'Free QR codes that never expire',
  lead: 'No sign-up, no tracking redirect, no expiry. Every code is checked on your device before you download it.'
};

export const NOT_FOUND = {
  slug: '404',
  kind: '404',
  title: 'Page not found | QRaft',
  description: 'This page does not exist. Pick a QR code generator or the scanner.',
  h1: 'Page not found'
};

/** All pages that have their own folder (generators, scan, batch, privacy). */
export const SUB_PAGES = [...GENERATORS, SCAN, BATCH, PRIVACY];

export const pageBySlug = (slug) => SUB_PAGES.find((p) => p.slug === slug);
export const pagePath = (slug) => `${SITE.base}${slug ? `${slug}/` : ''}`;
export const pageUrl = (slug) => `${SITE_URL}${slug ? `${slug}/` : ''}`;
