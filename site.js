// The Tally website.
//
// It uses the real library: the same receipt layout the package ships, and
// the same <tally-receipt> printer, so the demo on this page is the product,
// not a picture of it.

import { toText } from './src/receipt.js';
import { code128 } from './src/barcode.js';
import './src/element.js';

// ---------- small helpers ----------

// A phone gets the narrow 58 mm roll, so the receipt's lines stay readable
// instead of shrinking to a few pixels.
const narrow = window.matchMedia('(max-width: 719px)');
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
    '.hero-copy > *, .stage-inner > *, .section .head, .uses-body > *, .band-slab, .how-figure, .step, .mosaic-tile, .start-copy > *, .start-figure, .start-panel > *'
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
