// The Tally website.
//
// It uses the real library: the same receipt layout the package ships, and
// the same <tally-receipt> printer, so the demo on this page is the product,
// not a picture of it.

import { toText } from './src/receipt.js';
import { code128 } from './src/barcode.js';
import { usageReceipt } from './src/usage.js';
import './src/element.js';

// ---------- small helpers ----------

// A phone, or a window narrow enough that the receipt sits in a short column,
// gets the narrow 58 mm roll. The wide roll would shrink to type you cannot
// read; 32 characters keep the receipt the size of the paper it is drawn on.
const narrow = window.matchMedia('(max-width: 979px)');
const paperWidth = () => (narrow.matches ? 32 : 42);

// Put text on the page as text, never as markup: a title like "<b>hi</b>"
// should print as those characters.
function paperLine(text) {
  const span = document.createElement('span');
  span.className = 'paper-line';
  span.textContent = text === '' ? '\u00a0' : text;
  return span;
}

// Turn "Flat white 3.40" into an item with a name and a price. A line with no
// trailing number is just a name, so a to-do list works too.
function parseLine(raw) {
  const text = raw.trim();
  if (!text) return null;
  const match = text.match(/^(.*?)\s+(\d+(?:\.\d{1,2})?)$/);
  if (match && match[1].trim()) {
    return { name: match[1].trim(), price: Number(match[2]) };
  }
  return { name: text };
}

// ---------- the hero demo ----------

const editor = document.getElementById('editor');
const shopInput = document.getElementById('shop');
const linesInput = document.getElementById('lines');
const printerEl = document.getElementById('demo');
const tearButton = document.getElementById('tear');
const saveButton = document.getElementById('save');
const paperButton = document.getElementById('paper');

// Five lines to start with, so the first receipt is a full one.
const START_LINES = [
  'Flat white 3.40',
  'Croissant 2.80',
  'Oat milk 0.50',
  'Banana bread 4.20',
  'Extra shot 0.80',
].join('\n');

if (linesInput && !linesInput.value.trim()) linesInput.value = START_LINES;

// Only what the person wrote: no title is ever invented for them. The
// printer component says what is wrong when the data cannot be printed.
function readEditor() {
  const items = linesInput.value
    .split('\n')
    .map(parseLine)
    .filter(Boolean);
  return {
    title: shopInput.value.trim(),
    items,
    currency: 'USD',
    width: paperWidth(),
  };
}

if (printerEl && editor) {
  // Start with the receipt already in the printer, so the paper is never blank.
  printerEl.data = readEditor();
  printerEl.print();

  // Printing goes through the form's own submit, so the browser shows its
  // required-field message when the top line is empty.
  editor.addEventListener('submit', (event) => {
    event.preventDefault();
    printerEl.data = readEditor();
    printerEl.print();
  });

  tearButton.addEventListener('click', () => printerEl.tear());
  saveButton.addEventListener('click', () => printerEl.savePNG());
  paperButton.addEventListener('click', () => printerEl.paperPrint());

  // Once the paper has finished feeding, tearing and saving make sense.
  printerEl.addEventListener('tally:printed', () => {
    tearButton.disabled = false;
    saveButton.disabled = false;
    paperButton.disabled = false;
  });

  // Whatever is typed is what the printer holds, ready for the button.
  for (const input of [shopInput, linesInput]) {
    input.addEventListener('input', () => {
      printerEl.data = readEditor();
    });
  }
}

// ---------- the 3D printer ----------
//
// The 3D page is a page of its own inside a sandboxed frame, and that page
// loads three.js from a CDN. So the element is fetched only once this section
// comes near the screen, the space it will take is already reserved by the CSS
// (--print-height) so nothing below it jumps, and the flat receipt that is on
// the page from the start stays whenever the 3D page cannot be drawn.

const threeStage = document.getElementById('printer-stage');
const plainPrinter = document.getElementById('printer-plain');

// A real receipt, laid out by the same library: this is what the printer
// prints, and the snippet beside it is the shortest way to do the same.
const THREE_RECEIPT = {
  title: 'Tally Depot',
  subtitle: '12 Low Street',
  meta: [['Order', '42']],
  items: [
    { name: 'Desk lamp', price: 128 },
    { name: 'Ink ribbon', qty: 2, price: 4.5 },
  ],
  totals: [['Tax', 13.7]],
  footer: 'See you tomorrow',
  width: 32,
};

// The three choices the element itself offers, and nothing else.
const THREE_OPTIONS = { finish: 'Graphite', paper: 'White', ink: 'Black and red' };

// A fresh copy every time, so the printer always redraws.
const threeReceipt = () => ({
  ...THREE_RECEIPT,
  meta: THREE_RECEIPT.meta.map((pair) => [...pair]),
  items: THREE_RECEIPT.items.map((item) => ({ ...item })),
  totals: THREE_RECEIPT.totals.map((pair) => [...pair]),
});

// The reserved height comes from the CSS, so the frame and the space it
// leaves behind can never disagree.
function printHeight() {
  const value = Number.parseFloat(getComputedStyle(threeStage).getPropertyValue('--print-height'));
  return Number.isFinite(value) ? Math.round(value) : 860;
}

let three = null;
let threeStarted = false;

// Set every chosen option on the element and redraw it. The element reads its
// options when it draws, so data is handed to it again to make it draw.
function drawThree() {
  if (!three) return;
  for (const [key, value] of Object.entries(THREE_OPTIONS)) three.setAttribute(key, value);
  three.data = threeReceipt();
}

// The snippet beside the printer is written from the same choices, so the code
// a visitor copies is the code for the printer they are looking at.
function writePrinterCode() {
  const code = document.getElementById('printer-code');
  if (!code) return;
  const item = THREE_RECEIPT.items[0];
  const order = `{ "title": ${JSON.stringify(THREE_RECEIPT.title)},`
    + ` "items": [{ "name": ${JSON.stringify(item.name)}, "price": ${item.price} }] }`;
  code.textContent = [
    '<script type="module">',
    '  import "https://koryei.github.io/Tally/src/printer-element.js";',
    '</script>',
    '',
    '<tally-printer',
    `  finish="${THREE_OPTIONS.finish}"`,
    `  paper="${THREE_OPTIONS.paper}"`,
    `  ink="${THREE_OPTIONS.ink}">`,
    '  <script type="application/json">',
    `    ${order}`,
    '  </script>',
    '</tally-printer>',
  ].join('\n');
}

// The file src/printer.html imports to draw. If it cannot be fetched there is
// no point covering the flat receipt with a page that could only show a
// header and an empty stage.
const THREE_URL = 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js';

async function threePageCanLoad() {
  // Three.js comes from a CDN, so with no connection the 3D page cannot draw.
  if (navigator.onLine === false) return false;
  try {
    const response = await fetch(THREE_URL, { mode: 'cors' });
    return response.ok;
  } catch {
    return false;
  }
}

async function startThree() {
  if (threeStarted) return;
  threeStarted = true;
  // The flat receipt is already on the page and stays there unless the 3D
  // page can really be drawn.
  if (!(await threePageCanLoad())) return;
  try {
    await import('./src/printer-element.js');
  } catch {
    // The element could not be fetched: the flat receipt stays, complete.
    return;
  }

  const element = document.createElement('tally-printer');
  element.setAttribute('made-by', 'Atrui');
  element.setAttribute('height', String(printHeight()));
  for (const [key, value] of Object.entries(THREE_OPTIONS)) element.setAttribute(key, value);

  // The printer page itself could not be fetched. Take the frame away and
  // leave the flat receipt that is already on the page.
  element.addEventListener('tally:error', () => {
    element.remove();
    threeStage.classList.remove('is-3d');
    three = null;
    threeStarted = false;
  });

  // The flat receipt is what the visitor sees until the 3D page has arrived.
  // Then it is hidden, so the two printers are never on top of each other.
  threeStage.append(element);
  three = element;
  const frame = element.shadowRoot.querySelector('iframe');
  frame.addEventListener('load', () => {
    if (frame.srcdoc) threeStage.classList.add('is-3d');
  });
  element.data = threeReceipt();
}

if (threeStage) {
  // The flat receipt is printed straight away, so the section is never empty
  // and never has to wait for the 3D page to have something to show.
  if (plainPrinter) {
    plainPrinter.data = threeReceipt();
    plainPrinter.print();
  }

  // Finish, paper, ink: one chip each. A chip only ever sets an option the
  // element really has.
  for (const chip of document.querySelectorAll('.three-chips .chip')) {
    chip.addEventListener('click', () => {
      const [key] = Object.keys(chip.dataset);
      if (!(key in THREE_OPTIONS)) return;
      THREE_OPTIONS[key] = chip.dataset[key];
      for (const other of document.querySelectorAll(`.three-chips .chip[data-${key}]`)) {
        other.setAttribute('aria-pressed', other === chip ? 'true' : 'false');
      }
      drawThree();
      writePrinterCode();
    });
  }
  writePrinterCode();

  // Load the 3D page just before the section arrives on screen.
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        observer.disconnect();
        startThree();
      }
    }, { rootMargin: '600px 0px' });
    observer.observe(threeStage);
  } else {
    startThree();
  }

  // A phone turned on its side, or a window dragged wider, changes the height
  // the CSS reserves for the frame. The element only reads its height when it
  // is put on the page, so it is put there again.
  const reheightThree = () => {
    if (!three) return;
    three.setAttribute('height', String(printHeight()));
    three.remove();
    threeStage.append(three);
  };
  for (const query of [narrow, window.matchMedia('(max-width: 719px)')]) {
    if (typeof query.addEventListener === 'function') query.addEventListener('change', reheightThree);
  }
}

// ---------- what you can print ----------

// Five real uses. Each is a receipt the library itself lays out, plus one
// plain fact about it. No invented customers, numbers or praise.
const EXAMPLES = {
  coffee: {
    data: {
      title: 'Corner Cafe',
      subtitle: '12 Low Street',
      meta: [['Order', '42'], ['Table', '3']],
      items: [
        { name: 'Flat white', qty: 2, price: 3.4, note: 'oat milk' },
        { name: 'Croissant', price: 2.8 },
      ],
      totals: [['Tax', 0.54]],
      footer: 'See you tomorrow',
    },
    fact: 'Prices are added in whole cents, so two flat whites and tax land on an exact total.',
  },
  agent: {
    data: {
      title: 'Agent run',
      meta: [['Task', 'tidy notes'], ['Took', '3 steps']],
      items: [
        { name: 'Read inbox' },
        { name: 'Merged duplicates' },
        { name: 'Wrote summary' },
      ],
      body: 'Left to do:\ncheck the summary before sending.',
    },
    fact: 'Items without a price print just their name, so a run summary is a receipt too.',
  },
  usage: {
    // Made by the real usageReceipt, so the rows, the Tokens line and the
    // total are the library's own work. The numbers are invented, and the
    // receipt says so.
    data: usageReceipt({
      title: 'AI usage',
      period: 'Example: invented numbers',
      rows: [
        { label: 'Opus', tokens: 1500, cost: 1.25 },
        { label: 'Haiku', tokens: 620, cost: 0.14 },
        { label: 'Sonnet', tokens: 4200, cost: 2.8 },
      ],
    }),
    fact: 'Every number here is an example. usageReceipt turns your own token counts and costs into the same receipt.',
  },
  shopping: {
    data: {
      title: 'Shopping',
      items: [
        { name: 'Oat milk', qty: 2, price: 2.1 },
        { name: 'Bread', price: 3.25 },
        { name: 'Lemons', qty: 3, price: 0.6 },
      ],
      totals: [['Bag', 0.1]],
    },
    fact: 'A line shows quantity times price, so three lemons read as one line, not three.',
  },
  split: {
    data: {
      title: 'Dinner, split 4 ways',
      meta: [['People', '4']],
      items: [
        { name: 'Pizza', price: 18 },
        { name: 'Salad', price: 7.5 },
        { name: 'Wine', price: 21 },
      ],
      totals: [['Service', 4.65]],
      total: 51.15,
    },
    fact: 'Give a total and it is printed as given; leave it out and Tally adds every line for you.',
  },
  commits: {
    data: {
      title: "Today's commits",
      items: [
        { name: 'feat: torn edge' },
        { name: 'fix: cents maths' },
        { name: 'docs: mcp setup' },
      ],
      footer: '3 commits, all pushed',
      barcode: 'PUSHED',
    },
    fact: 'A barcode is real Code 128, so a scanner reads the same text a person does.',
  },
};

const exampleReceipt = document.getElementById('example-receipt');
const exampleFact = document.getElementById('example-fact');
const picks = [...document.querySelectorAll('.pick')];

function showExample(key) {
  const example = EXAMPLES[key];
  if (!example || !exampleReceipt) return;
  const width = paperWidth();
  // The CSS sizes the lines from the roll width in characters.
  exampleReceipt.style.setProperty('--cols', width);
  exampleReceipt.textContent = '';
  for (const text of toText({ ...example.data, width }).split('\n')) {
    exampleReceipt.appendChild(paperLine(text));
  }
  exampleFact.textContent = example.fact;
  for (const pick of picks) {
    pick.setAttribute('aria-pressed', pick.dataset.example === key ? 'true' : 'false');
  }
}

for (const pick of picks) {
  pick.addEventListener('click', () => showExample(pick.dataset.example));
}
showExample('coffee');

// A phone turned on its side, or a window dragged wider, gets the wide roll.
narrow.addEventListener('change', () => {
  const pressed = picks.find((pick) => pick.getAttribute('aria-pressed') === 'true');
  if (pressed) showExample(pressed.dataset.example);
});

// ---------- the barcode tile ----------
// The same Code 128 widths the receipt uses, drawn as one row of bars.

const barcodeArt = document.getElementById('barcode-art');
if (barcodeArt) {
  const widths = code128('TALLY-42');
  const total = widths.reduce((sum, w) => sum + w, 0);
  const height = 64;
  let x = 0;
  let bars = '';
  widths.forEach((w, i) => {
    if (i % 2 === 0) bars += `<rect x="${x}" y="0" width="${w}" height="${height}"/>`;
    x += w;
  });
  barcodeArt.innerHTML =
    `<svg viewBox="0 0 ${total} ${height}" preserveAspectRatio="none" role="img" aria-label="Code 128 barcode reading TALLY-42" fill="currentColor">${bars}</svg>`;
}

// ---------- copy buttons ----------

for (const button of document.querySelectorAll('.copy')) {
  button.addEventListener('click', async () => {
    const source = document.querySelector(button.dataset.copy);
    if (!source) return;
    try {
      await navigator.clipboard.writeText(source.textContent);
      button.textContent = 'Copied';
      button.dataset.done = 'yes';
    } catch {
      // Clipboard access can be refused; say so instead of pretending.
      button.textContent = 'Select and copy';
    }
    window.setTimeout(() => {
      button.textContent = 'Copy';
      delete button.dataset.done;
    }, 1600);
  });
}

// ---------- a short stagger as parts come into view ----------
// The motion is transform only: nothing on this page starts hidden.

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');

if (!reduced.matches && 'IntersectionObserver' in window) {
  const parts = document.querySelectorAll(
    '.hero-copy > *, .stage-inner > *, .section .head, .three-body > *, .three-note, .uses-body > *, .band-slab, .how-figure, .step, .mosaic-tile, .start-copy > *, .start-figure, .start-panel > *'
  );
  parts.forEach((part, index) => {
    part.classList.add('enter');
    part.style.setProperty('--order', String(index % 4));
  });

  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (entry.isIntersecting) {
        entry.target.classList.add('in');
        observer.unobserve(entry.target);
      }
    }
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.1 });

  parts.forEach((part) => observer.observe(part));
}
