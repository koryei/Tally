// The Tally website. The printer on it is the real printer page the package
// ships (src/printer.html), so what you try here is the product.

const printer = document.getElementById('printer');
const machine = document.getElementById('machine');
const flat = document.getElementById('flat');

// Dress the printer page in the website's colours, then show it.
function dress() {
  const page = machine.contentDocument;
  if (!page?.getElementById('stage') || page.getElementById('site-look')) return;
  const look = page.createElement('link');
  look.id = 'site-look';
  look.rel = 'stylesheet';
  look.href = new URL('site-printer.css', import.meta.url).href;
  look.onload = look.onerror = () => printer.classList.add('ready');
  page.head.append(look);
}

// The 3D printer needs a graphics card and three.js from a CDN. Without them
// its page never draws a canvas, so the flat printer takes its place.
async function checkDrawn() {
  if (machine.contentDocument?.querySelector('#stage canvas')) return;
  await import('./src/element.js');
  machine.hidden = true;
  flat.hidden = false;
  flat.data = {
    title: 'Corner Cafe',
    items: [{ name: 'Flat white', price: 3.4 }, { name: 'Croissant', price: 2.8 }],
    width: 32,
  };
  flat.print();
}

// The frame's load event waits for its scripts, three.js included.
function arrived() {
  dress();
  checkDrawn();
}
machine.addEventListener('load', arrived);
// The frame can finish before this script starts.
if (machine.contentDocument?.readyState === 'complete' && machine.contentDocument.getElementById('stage')) arrived();

const copy = document.getElementById('copy');
copy.addEventListener('click', async () => {
  const code = document.getElementById('install-code');
  try {
    await navigator.clipboard.writeText(code.textContent);
    copy.textContent = 'Copied';
  } catch {
    // Some browsers refuse. Select the text so it can be copied by hand.
    getSelection().selectAllChildren(code);
    copy.textContent = 'Selected';
  }
  setTimeout(() => { copy.textContent = 'Copy'; }, 1800);
});
