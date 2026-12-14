// The pure core of Tally: it checks what you wrote, lays it out as fixed-width
// receipt lines, and turns those lines into text, SVG, an HTML page or ESC/POS
// printer bytes. Nothing here touches the DOM or the file system, so the same
// code runs in Node, in a browser and in a test.
//
// Two rules shape all of it:
//  - every string from the user is untrusted (escape it, strip control bytes);
//  - money is added in whole cents, never in floating point.

import { code128 } from './barcode.js';

const WIDTHS = [32, 42, 48]; // 58 mm paper, 80 mm paper (two common widths)
const MAX_ITEMS = 500;
const MAX_STRING = 2000;
const MAX_BODY = 20000;
const DEFAULT_WIDTH = 42;

// Count characters as a person sees them, so an emoji counts once.
const len = (s) => [...String(s)].length;

// ---------- text cleaning ----------

// Remove control characters. A printer obeys bytes like ESC or GS, so if a
// title contained one it could send commands to the printer. Newlines are
// kept (they are layout, not commands); tabs become spaces.
function cleanText(value, field, max) {
  if (typeof value !== 'string') throw new Error(`${field}: must be text`);
  if (len(value) > max) throw new Error(`${field}: is too long, at most ${max} characters`);
  return value
    .replace(/\r\n?/g, '\n')
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f]/g, '')
    .replace(/\t/g, ' ');
}

function cleanLine(value, field, max) {
  return cleanText(value, field, max).replace(/\n/g, ' ');
}

function isNumber(v) {
  return typeof v === 'number' && Number.isFinite(v);
}

// A value the person wrote as money: accept a number, or a string that is
// clearly a number (agents and JSON files often send "0.54").
function toNumber(value, field) {
  if (isNumber(value)) return value;
  if (typeof value === 'string' && value.trim() !== '' && Number.isFinite(Number(value))) return Number(value);
  throw new Error(`${field}: must be a number`);
}

// ---------- validation ----------

/**
 * Check a receipt and return a clean copy with defaults filled in.
 * Anything wrong throws an Error whose message names the field to fix.
 */
export function normalize(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new Error('title: a receipt needs a title');
  }

  // `title` is the only required field.
  if (typeof data.title !== 'string' || data.title.trim() === '') {
    throw new Error('title: a receipt needs a title');
  }
  const title = cleanLine(data.title, 'title', MAX_STRING);

  const width = data.width === undefined ? DEFAULT_WIDTH : data.width;
  if (!WIDTHS.includes(width)) {
    throw new Error(`width: must be one of ${WIDTHS.join(', ')} characters`);
  }

  const subtitle = data.subtitle === undefined ? '' : cleanLine(data.subtitle, 'subtitle', MAX_STRING);
  const date = data.date === undefined ? '' : cleanLine(data.date, 'date', MAX_STRING);
  const footer = data.footer === undefined ? '' : cleanLine(data.footer, 'footer', MAX_STRING);
  const body = data.body === undefined ? '' : cleanText(data.body, 'body', MAX_BODY);

  // currency is an ISO code; default USD.
  let currency = data.currency === undefined ? 'USD' : data.currency;
  if (typeof currency !== 'string' || !/^[A-Za-z]{3}$/.test(currency)) {
    throw new Error('currency: must be a three-letter ISO code like USD');
  }
  currency = currency.toUpperCase();

  // meta and totals are lists of [label, value] pairs.
  const pairs = (field, max) => {
    if (data[field] === undefined) return [];
    if (!Array.isArray(data[field])) throw new Error(`${field}: must be a list of [label, value] pairs`);
    return data[field].map((pair, i) => {
      if (!Array.isArray(pair) || pair.length !== 2) {
        throw new Error(`${field}[${i}]: must be a [label, value] pair`);
      }
      const label = cleanLine(String(pair[0]), `${field}[${i}]`, max);
      return [label, pair[1]];
    });
  };
  const meta = pairs('meta', MAX_STRING).map(([label, value]) => {
    if (typeof value !== 'string' && !isNumber(value)) {
      throw new Error(`meta: the value for "${label}" must be text or a number`);
    }
    return [label, cleanLine(String(value), 'meta', MAX_STRING)];
  });
  const totals = pairs('totals', MAX_STRING).map(([label, value], i) => {
    return [label, toNumber(value, `totals[${i}]`)];
  });

  // items
  let items = [];
  if (data.items !== undefined) {
    if (!Array.isArray(data.items)) throw new Error('items: must be a list');
    if (data.items.length > MAX_ITEMS) throw new Error(`items: at most ${MAX_ITEMS} items`);
    items = data.items.map((item, i) => {
      const where = `items[${i}]`;
      if (!item || typeof item !== 'object' || Array.isArray(item)) {
        throw new Error(`${where}: must be an object like { name, qty, price }`);
      }
      if (typeof item.name !== 'string' || item.name.trim() === '') {
        throw new Error(`${where}.name: an item needs a name`);
      }
      const name = cleanLine(item.name, `${where}.name`, MAX_STRING);
      let qty = 1;
      if (item.qty !== undefined) {
        if (!Number.isInteger(item.qty) || item.qty < 1) {
          throw new Error(`${where}.qty: must be a whole number, 1 or more`);
        }
        qty = item.qty;
      }
      let price;
      if (item.price !== undefined) {
        if (!isNumber(item.price) || item.price < 0) {
          throw new Error(`${where}.price: must be a number, 0 or more`);
        }
        price = item.price;
      }
      const note = item.note === undefined ? '' : cleanLine(item.note, `${where}.note`, MAX_STRING);
      return { name, qty, price, note };
    });
  }

  // barcode: Code 128 set B can only hold printable ASCII, so check it here
  // and give a clear message instead of failing later inside the barcode code.
  let barcode = '';
  if (data.barcode !== undefined && data.barcode !== '') {
    barcode = cleanLine(data.barcode, 'barcode', MAX_STRING);
    if (!/^[\x20-\x7e]+$/.test(barcode)) {
      throw new Error('barcode: only printable ASCII characters can be encoded');
    }
  }

  // ---------- the total, added in cents ----------
  let cents = 0;
  let hasPrices = false;
  for (const item of items) {
    if (item.price !== undefined) {
      hasPrices = true;
      cents += Math.round(item.price * 100) * item.qty;
    }
  }
  for (const [, value] of totals) cents += Math.round(value * 100);

  let totalCents = cents;
  let showTotal = hasPrices || totals.length > 0;
  if (data.total !== undefined) {
    totalCents = Math.round(toNumber(data.total, 'total') * 100);
    showTotal = true;
  }

  return {
    title, subtitle, meta, date, items, body, totals,
    totalCents, showTotal, currency, footer, barcode, width,
  };
}

// ---------- money ----------

const SYMBOLS = { USD: '$', EUR: '€', GBP: '£', JPY: '¥' };

// Cents to a money string. Working in whole cents keeps 2 x 3.40 + 0.54 at
// exactly 7.34 instead of 7.340000000000001.
function money(cents, currency) {
  const sign = cents < 0 ? '-' : '';
  const abs = Math.abs(cents);
  const digits = `${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, '0')}`;
  return sign + (SYMBOLS[currency] || `${currency} `) + digits;
}

// ---------- layout ----------

// Break text into lines no wider than `width`, keeping the person's own
// newlines. Words longer than the paper are chopped rather than overflowing.
function wrap(text, width) {
  const out = [];
  for (const para of String(text).split('\n')) {
    if (para === '') { out.push(''); continue; }
    let line = '';
    for (const word of para.split(/\s+/).filter(Boolean)) {
      let w = word;
      if (len(w) > width) {
        if (line) { out.push(line); line = ''; }
        while (len(w) > width) {
          out.push([...w].slice(0, width).join(''));
          w = [...w].slice(width).join('');
        }
      }
      if (!line) line = w;
      else if (len(line) + 1 + len(w) <= width) line += ' ' + w;
      else { out.push(line); line = w; }
    }
    if (line) out.push(line);
  }
  return out;
}

const fit = (line, width) => [...String(line)].slice(0, width).join('');
const center = (line, width) => {
  const pad = Math.max(0, Math.floor((width - len(line)) / 2));
  return ' '.repeat(pad) + line;
};
const right = (line, width) => ' '.repeat(Math.max(0, width - len(line))) + line;

// A label on the left and an amount on the right, like a shop receipt. When
// the paper is too narrow for both, the amount goes on the next line.
function add(label, amount, lines, w) {
  if (len(label) + 1 + len(amount) <= w) lines.push(label + ' '.repeat(w - len(label) - len(amount)) + amount);
  else { lines.push(fit(label, w)); lines.push(right(amount, w)); }
}

// The receipt body as fixed-width lines, without the barcode (each output
// format draws that differently: text, bars, or the printer's command).
function bodyLines(n) {
  const w = n.width;
  const lines = [];
  const addLine = (line = '') => lines.push(fit(line, w));

  for (const line of wrap(n.title, w)) addLine(center(line, w));
  if (n.subtitle) for (const line of wrap(n.subtitle, w)) addLine(center(line, w));
  for (const [label, value] of n.meta) {
    if (len(label) + 1 + len(value) <= w) addLine(label + ' '.repeat(w - len(label) - len(value)) + value);
    else for (const line of wrap(`${label} ${value}`, w)) addLine(line);
  }
  if (n.date) addLine(center(n.date, w));

  const hasBody = n.items.length || n.body || n.totals.length || n.showTotal || n.footer;
  if (hasBody) addLine('-'.repeat(w));

  for (const item of n.items) {
    if (item.price !== undefined && item.qty === 1) {
      // One of a thing: the name and the price share a line. A name too long
      // for the paper wraps, and the price then sits on its own line.
      const amount = money(Math.round(item.price * 100), n.currency);
      if (len(item.name) + 1 + len(amount) <= w) {
        addLine(item.name + ' '.repeat(w - len(item.name) - len(amount)) + amount);
      } else {
        for (const line of wrap(item.name, w)) addLine(line);
        addLine(right(amount, w));
      }
    } else {
      for (const line of wrap(item.name, w)) addLine(line);
      if (item.price !== undefined) {
        const unit = Math.round(item.price * 100);
        const left = `${item.qty} x ${money(unit, n.currency)}`;
        const total = money(unit * item.qty, n.currency);
        if (len(left) + 1 + len(total) <= w) addLine(left + ' '.repeat(w - len(left) - len(total)) + total);
        else { addLine(left); addLine(right(total, w)); }
      }
    }
    if (item.note) for (const line of wrap(item.note, w - 2)) addLine('  ' + line);
  }

  if (n.body) {
    if (n.items.length) addLine('');
    for (const line of wrap(n.body, w)) addLine(line);
  }

  if (n.totals.length) {
    addLine('-'.repeat(w));
    for (const [label, value] of n.totals) {
      add(label, money(Math.round(value * 100), n.currency), lines, w);
    }
  }

  if (n.showTotal) {
    if (n.totals.length) addLine('='.repeat(w));
    add('TOTAL', money(n.totalCents, n.currency), lines, w);
  }

  if (n.footer) {
    addLine('');
    for (const line of wrap(n.footer, w)) addLine(center(line, w));
  }

  // No trailing blank lines: a receipt ends where the writing ends.
  while (lines.length && lines[lines.length - 1] === '') lines.pop();
  return lines;
}

function textLines(n) {
  const lines = bodyLines(n);
  if (n.barcode) lines.push(center(n.barcode, n.width));
  return lines;
}

// ---------- text ----------

export function toText(data) {
  return textLines(normalize(data)).join('\n');
}

// ---------- markup helpers ----------

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
));

const MONO = 'ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", monospace';

// The bar widths from Code 128, turned into rectangles. Bars alternate
// starting with a bar, so even indexes are black and odd indexes are gaps.
function barcodeMarkup(text, module, height, offsetX, offsetY, labelOffsetY) {
  const widths = code128(text);
  const total = widths.reduce((a, b) => a + b, 0);
  const width = total * module;
  let x = 0;
  let bars = '';
  widths.forEach((wd, i) => {
    const px = wd * module;
    if (i % 2 === 0) bars += `<rect x="${x}" y="0" width="${px}" height="${height}"/>`;
    x += px;
  });
  return {
    width,
    markup: `<g transform="translate(${offsetX}, ${offsetY})" fill="#000">${bars}</g>` +
      `<text x="${offsetX + width / 2}" y="${offsetY + height + labelOffsetY}" text-anchor="middle" font-family='${MONO}' font-size="12">${esc(text)}</text>`,
  };
}

// ---------- SVG ----------

export function toSVG(data) {
  const n = normalize(data);
  const lines = bodyLines(n);
  const charW = 8.4; // monospace 14px is about 0.6em wide per character
  const lineH = 18;
  const pad = 16;
  const barcodeHeight = 56;
  const barcodeSpace = n.barcode ? barcodeHeight + 34 : 0;
  const width = Math.ceil(n.width * charW + pad * 2);
  const height = Math.ceil(lines.length * lineH + pad * 2 + barcodeSpace);

  let out = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(n.title)}">`;
  out += `<rect width="${width}" height="${height}" fill="#fff"/>`;
  lines.forEach((line, i) => {
    out += `<text x="${pad}" y="${pad + lineH * (i + 1) - 4}" font-family='${MONO}' font-size="14" fill="#111" xml:space="preserve">${esc(line)}</text>`;
  });
  if (n.barcode) {
    const bars = barcodeMarkup(n.barcode, 2, barcodeHeight, 0, 0, 16);
    const x = Math.max(pad, (width - bars.width) / 2);
    const y = pad + lines.length * lineH + 8;
    out += `<g transform="translate(${x}, ${y})">${bars.markup}</g>`;
  }
  return out + '</svg>';
}

// ---------- standalone HTML page ----------

export function toHTML(data) {
  const n = normalize(data);
  const text = textLines(n).join('\n');
  let barcode = '';
  if (n.barcode) {
    const bars = barcodeMarkup(n.barcode, 2, 56, 0, 0, 16);
    const svgWidth = Math.ceil(bars.width);
    barcode = `<div class="barcode"><svg xmlns="http://www.w3.org/2000/svg" width="${svgWidth}" height="${56 + 20}" viewBox="0 0 ${svgWidth} ${56 + 20}" role="img" aria-label="${esc(n.barcode)}">${bars.markup}</svg></div>`;
  }
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(n.title)}</title>
<style>
  html, body { margin: 0; background: #eef0f3; }
  body { display: flex; justify-content: center; padding: 24px 12px; }
  .paper { background: #fff; color: #111; padding: 20px; max-width: 100%; box-shadow: 0 1px 4px rgba(0,0,0,.08); }
  pre { margin: 0; font-family: ${MONO}; font-size: 14px; line-height: 1.45; white-space: pre; overflow-x: auto; }
  .barcode { display: flex; justify-content: center; margin-top: 12px; }
  @media print { body { padding: 0; background: #fff; } .paper { box-shadow: none; } }
</style>
</head>
<body>
<main class="paper">
<pre>${esc(text)}</pre>
${barcode}
</main>
</body>
</html>
`;
}

// ---------- ESC/POS ----------

// Printer bytes: reset the printer, write the text, print the barcode with the
// printer's own command, then cut the paper. All user text already had control
// bytes removed by normalize, so it cannot sneak commands in.
export function toEscPos(data) {
  const n = normalize(data);
  const encoder = new TextEncoder();
  const chunks = [];
  const bytes = (...b) => chunks.push(Uint8Array.from(b));

  bytes(0x1b, 0x40); // ESC @ : start fresh
  chunks.push(encoder.encode(textLines(n).join('\n') + '\n\n'));

  if (n.barcode) {
    const payload = encoder.encode('{B' + n.barcode); // {B selects code set B
    // The printer's barcode command takes a one-byte length, so a barcode
    // longer than 255 bytes is left as the plain text already printed above.
    if (payload.length <= 255) {
      bytes(0x1d, 0x68, 0x50); // GS h : bar height 80 dots
      bytes(0x1d, 0x77, 0x02); // GS w : bar width 2 dots
      bytes(0x1d, 0x6b, 0x49, payload.length); // GS k 73 : Code 128
      chunks.push(payload);
      chunks.push(encoder.encode('\n'));
    }
  }

  bytes(0x1d, 0x56, 0x00); // GS V : cut the paper

  const total = chunks.reduce((sum, c) => sum + c.length, 0);
  const out = new Uint8Array(total);
  let at = 0;
  for (const c of chunks) { out.set(c, at); at += c.length; }
  return out;
}
