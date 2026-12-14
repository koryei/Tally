import test from 'node:test';
import assert from 'node:assert/strict';
import { normalize, toText, toSVG, toHTML, toEscPos } from '../src/receipt.js';

test('normalize fills defaults and keeps what was written', () => {
  const n = normalize({ title: 'Corner Cafe' });
  assert.equal(n.title, 'Corner Cafe');
  assert.equal(n.currency, 'USD');
  assert.equal(n.width, 42);
  assert.deepEqual(n.items, []);
  assert.equal(n.showTotal, false);
});

test('the total is added in cents, never in floating point', () => {
  const n = normalize({
    title: 'Cafe',
    items: [{ name: 'Flat white', qty: 2, price: 3.4 }],
    totals: [['Tax', 0.54]],
  });
  assert.equal(n.totalCents, 734);
  assert.ok(toText({ title: 'Cafe', items: [{ name: 'Flat white', qty: 2, price: 3.4 }], totals: [['Tax', 0.54]] }).includes('$7.34'));
});

test('an explicit total wins over the computed one', () => {
  const n = normalize({ title: 'x', items: [{ name: 'a', price: 1 }], total: 9.99 });
  assert.equal(n.totalCents, 999);
});

test('items without a price still print their name', () => {
  const t = toText({ title: 'To do', items: [{ name: 'Buy milk' }, { name: 'Call mum', qty: 2 }] });
  assert.ok(t.includes('Buy milk'));
  assert.ok(t.includes('Call mum'));
  assert.ok(!t.includes('$'));
  assert.ok(!t.includes('TOTAL'));
});

test('quantity multiplies the line price', () => {
  const t = toText({ title: 'x', items: [{ name: 'Pen', qty: 3, price: 1.5 }] });
  assert.ok(t.includes('$4.50'));
  assert.match(t, /^3 x \$1\.50 +\$4\.50$/m);
});

test('the total line is labelled TOTAL on the left', () => {
  const t = toText({ title: 'x', items: [{ name: 'Tea', price: 2 }], totals: [['Tax', 0.5]] });
  assert.match(t, /^TOTAL +\$2\.50$/m);
  assert.ok(!/^\s*\$2\.50$/m.test(t), 'never a bare amount');
});

test('a single item puts its name and price on one line', () => {
  const t = toText({ title: 'x', items: [{ name: 'Croissant', price: 2.8 }] });
  assert.match(t, /^Croissant +\$2\.80$/m);
  assert.ok(!t.includes('1 x '));
});

test('a single item with a long name wraps, and the price still fits', () => {
  const t = toText({ title: 'x', width: 32, items: [{ name: 'A very long item name that cannot fit beside the price', price: 2.8 }] });
  for (const line of t.split('\n')) assert.ok([...line].length <= 32, line);
  assert.ok(t.includes('$2.80'));
});

test('bad fields are named in the error', () => {
  assert.throws(() => normalize(), /title/);
  assert.throws(() => normalize({ title: 'x', width: 12 }), /width/);
  assert.throws(() => normalize({ title: 'x', items: 'nope' }), /items/);
  assert.throws(() => normalize({ title: 'x', items: [{ name: 'a', qty: 0 }] }), /qty/);
  assert.throws(() => normalize({ title: 'x', items: [{ name: 'a', price: -1 }] }), /price/);
  assert.throws(() => normalize({ title: 'x', totals: [['Tax', 'free']] }), /totals/);
  assert.throws(() => normalize({ title: 'x', total: 'lots' }), /total/);
  assert.throws(() => normalize({ title: 'x', currency: 'dollars' }), /currency/);
  assert.throws(() => normalize({ title: 'x', barcode: 'café' }), /barcode/);
});

test('too many items are refused', () => {
  const items = Array.from({ length: 501 }, (_, i) => ({ name: `item ${i}` }));
  assert.throws(() => normalize({ title: 'x', items }), /items/);
});

test('every line fits the paper at each width', () => {
  const data = {
    title: 'A rather long shop name that must wrap',
    meta: [['Order number', '123456789']],
    items: [{ name: 'Something with an awfully long name indeed', price: 2 }],
    body: 'word '.repeat(80) + 'x'.repeat(200),
    footer: 'Thank you for stopping by today',
    width: 32,
  };
  for (const width of [32, 42, 48]) {
    for (const line of toText({ ...data, width }).split('\n')) {
      assert.ok([...line].length <= width, `${width}: ${line}`);
    }
  }
});

test('newlines in the body are kept', () => {
  const t = toText({ title: 'x', body: 'one\ntwo' });
  assert.ok(t.includes('one\ntwo'));
});

test('control characters never reach the printer', () => {
  const n = normalize({ title: 'Hi\u001b@\u001dVBye\u0007' });
  assert.equal(n.title, 'Hi@VBye');
});

test('markup is escaped in SVG and HTML', () => {
  const data = { title: '<script>alert(1)</script>', barcode: 'A&1' };
  for (const out of [toSVG(data), toHTML(data)]) {
    assert.ok(!out.includes('<script>alert'));
    assert.ok(out.includes('&lt;script&gt;'));
  }
});

test('SVG is a real svg document with the text inside', () => {
  const svg = toSVG({ title: 'Corner Cafe', barcode: 'A-42' });
  assert.ok(svg.startsWith('<svg '));
  assert.ok(svg.trimEnd().endsWith('</svg>'));
  assert.ok(svg.includes('Corner Cafe'));
  assert.ok(svg.includes('<rect'));
});

test('HTML is a standalone page', () => {
  const html = toHTML({ title: 'Corner Cafe', barcode: 'A-42' });
  assert.ok(html.startsWith('<!doctype html>'));
  assert.ok(html.includes('<title>Corner Cafe</title>'));
  assert.ok(html.includes('<pre>'));
  assert.ok(html.includes('</html>'));
});

test('ESC/POS starts with init, ends with a cut, and cuts once', () => {
  const bytes = toEscPos({ title: 'Hi', barcode: 'A-42' });
  assert.ok(bytes instanceof Uint8Array);
  assert.deepEqual([...bytes.slice(0, 2)], [0x1b, 0x40]);
  assert.deepEqual([...bytes.slice(-3)], [0x1d, 0x56, 0x00]);
  let inits = 0;
  let cuts = 0;
  bytes.forEach((b, i) => {
    if (b === 0x1b && bytes[i + 1] === 0x40) inits++;
    if (b === 0x1d && bytes[i + 1] === 0x56) cuts++;
  });
  assert.equal(inits, 1);
  assert.equal(cuts, 1);
});

test('ESC/POS carries the text as readable bytes', () => {
  const bytes = toEscPos({ title: 'Corner Cafe' });
  assert.ok(new TextDecoder().decode(bytes).includes('Corner Cafe'));
});
