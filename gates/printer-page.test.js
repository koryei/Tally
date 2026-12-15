import test from 'node:test';
import assert from 'node:assert/strict';
import { toPrinterPage } from '../src/printer-page.js';
import { receiptSteps } from '../src/printer-build.js';
import { code128 } from '../src/barcode.js';

const receipt = {
  title: 'Gate </script> $& Cafe', subtitle: 'Low Street', meta: [['Order', '42']],
  items: [{ name: 'Tea', qty: 2, price: 2, note: 'hot' }, { name: 'Water the plants' }],
  body: 'Room 12', totals: [['Tax', 0.5]], barcode: 'A-42', footer: 'Bye',
};
const embedded = (html) => JSON.parse(html.match(/<script type="application\/json" id="receipt">([\s\S]*?)<\/script>/)[1]);

test('steps follow the spec, in order', () => {
  assert.deepEqual(receiptSteps(receipt), [
    ['title', 'Gate </script> $& Cafe'], ['sub', 'Low Street'], ['rule'], ['figure', 'Order', '42'],
    ['item', '2 x Tea', '$4.00'], ['text', '  hot'], ['text', 'Water the plants'], ['text', 'Room 12'],
    ['item', 'Tax', '$0.50'], ['total', '$4.50'], ['bars', code128('A-42')], ['sub', 'Bye'],
  ]);
});

test('the page carries the receipt safely', () => {
  const html = toPrinterPage(receipt, { madeBy: 'Sam', link: 'example.com/x', finish: 'Red' });
  assert.match(html, /^<!doctype html/i);
  const data = embedded(html);
  assert.equal(data.name, receipt.title);
  assert.equal(data.finish, 'Red');
  assert.equal(data.paper, 'White');
  assert.equal(data.ink, 'Black and red');
  assert.equal(data.madeBy, 'Sam');
  assert.deepEqual(data.steps.slice(-2), [['made'], ['link']]);
  assert.ok(!embedded(toPrinterPage({ title: 'x' })).steps.some((s) => s[0] === 'made' || s[0] === 'link'));
});

test('other currencies and bad choices', () => {
  assert.ok(receiptSteps({ title: 'x', currency: 'EUR', items: [{ name: 'a', price: 4 }] }).some((s) => s[2] === '€4.00'));
  assert.throws(() => toPrinterPage({ title: 'x' }, { finish: 'Pink' }), /finish/);
  assert.throws(() => toPrinterPage({ title: 'x' }, { ink: 'Gold' }), /ink/);
  assert.throws(() => toPrinterPage({}), /title/);
});
