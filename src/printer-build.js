// Turns a receipt into the list of steps the 3D printer page draws, and puts
// that data into the page. Pure: it runs in Node and in the browser, and it
// only uses the shared receipt core and barcode code.

import { normalize } from './receipt.js';
import { code128 } from './barcode.js';

// The page lets a person pick these; anything else is a mistake worth naming.
const CHOICES = {
  finish: ['Graphite', 'Ivory', 'Red', 'Blue'],
  paper: ['White', 'Canary', 'Rose', 'Mint'],
  ink: ['Black and red', 'Blue', 'Violet', 'Green'],
};

function choice(field, value) {
  const list = CHOICES[field];
  if (value === undefined || value === null || value === '') return list[0];
  if (!list.includes(value)) throw new Error(`${field}: must be one of ${list.join(', ')}`);
  return value;
}

// Money looks the same everywhere in the page: the currency's own symbol.
function money(amount, currency) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(amount);
}

// Prices are turned into whole cents before adding, so 2 x $3.40 is exactly
// $6.80 and not $6.800000000000001.
const cents = (amount) => Math.round(amount * 100) / 100;

// The steps for an already-checked receipt, top to bottom.
function stepsFor(n) {
  const steps = [['title', n.title]];
  if (n.subtitle) steps.push(['sub', n.subtitle]);
  if (n.date) steps.push(['sub', n.date]);
  steps.push(['rule']);

  for (const [label, value] of n.meta) steps.push(['figure', label, value]);

  for (const item of n.items) {
    if (item.price === undefined) {
      steps.push(['text', item.name]);
    } else {
      // One of a thing keeps its plain name; more shows how many and at what
      // price, the way a shop receipt does.
      const name = item.qty > 1 ? `${item.qty} x ${item.name}` : item.name;
      steps.push(['item', name, money(cents(item.price * item.qty), n.currency)]);
    }
    if (item.note) steps.push(['text', '  ' + item.note]);
  }

  if (n.body) {
    const lines = n.body.split('\n');
    while (lines.length && lines[lines.length - 1] === '') lines.pop();
    for (const line of lines) steps.push(['text', line]);
  }

  for (const [label, value] of n.totals) steps.push(['item', label, money(cents(value), n.currency)]);

  if (n.showTotal) steps.push(['total', money(cents(n.totalCents / 100), n.currency)]);

  if (n.barcode) steps.push(['bars', code128(n.barcode)]);

  if (n.footer) steps.push(['sub', n.footer]);

  return steps;
}

/**
 * The receipt as printer steps. Every step is [kind, ...values]; the page
 * reads them in order. `made` and `link` are added later by the page builder,
 * because they come from the person sharing the receipt, not from the receipt.
 */
export function receiptSteps(data) {
  return stepsFor(normalize(data));
}

/**
 * Fill the printer page with one receipt. `template` is src/printer.html;
 * `options` is { madeBy, link, finish, paper, ink }.
 */
export function buildPrinterPage(template, data, options = {}) {
  if (typeof template !== 'string') throw new Error('template: must be the printer page text');
  if (!template.includes('<!-- project -->')) {
    throw new Error('template: the printer page has no <!-- project --> placeholder');
  }

  const n = normalize(data);
  const finish = choice('finish', options.finish);
  const paper = choice('paper', options.paper);
  const ink = choice('ink', options.ink);
  const madeBy = options.madeBy ? String(options.madeBy) : '';
  const link = options.link ? String(options.link) : '';

  const steps = stepsFor(n);
  if (madeBy) steps.push(['made']);
  if (link) steps.push(['link']);

  const payload = {
    name: n.title,
    finish,
    paper,
    ink,
    steps,
    ...(madeBy ? { madeBy } : {}),
    ...(link ? { link } : {}),
  };

  // The data sits inside a <script> tag, so a title containing "</script>"
  // must not be able to close it early. Writing every "<" as \u003c keeps the
  // JSON valid (it reads back as "<") while the HTML stays harmless.
  const json = JSON.stringify(payload).replace(/</g, '\\u003c');
  const block = `<script type="application/json" id="receipt">${json}</script>`;

  // A function replacement, so a "$&" in a title is never treated as a
  // pattern by String.replace.
  return template.replace('<!-- project -->', () => block);
}
