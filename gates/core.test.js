import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { normalize, toText, toSVG, toHTML, toEscPos } from '../src/receipt.js';
import { PATTERNS, code128 } from '../src/barcode.js';

const cafe = { title: 'Corner Cafe', items: [{ name: 'Flat white', qty: 2, price: 3.4, note: 'oat milk' }], totals: [['Tax', 0.54]], footer: 'See you', barcode: 'A-42' };

test('text holds what was written, and the right total', () => {
  const t = toText(cafe);
  for (const s of ['Corner Cafe', 'Flat white', 'oat milk', 'Tax', 'See you', '7.34']) assert.ok(t.includes(s), s);
});
test('the total is labelled, and a single item fits on one line', () => {
  const t = toText({ title: 'x', items: [{ name: 'Croissant', price: 2.8 }, { name: 'Flat white', qty: 2, price: 3.4 }] });
  assert.match(t, /^TOTAL +\$9\.60$/m);
  assert.match(t, /^Croissant +\$2\.80$/m);
  assert.match(t, /^2 x \$3\.40 +\$6\.80$/m);
  assert.ok(!t.includes('1 x '));
  assert.ok(!toText({ title: 'x', items: [{ name: 'milk' }] }).includes('TOTAL'));
});
test('no line is wider than the paper', () => {
  for (const width of [32, 42, 48]) {
    const t = toText({ ...cafe, width, body: 'word '.repeat(60) + 'x'.repeat(120), meta: [['A very long label indeed', 'and a very long value too']] });
    for (const line of t.split('\n')) assert.ok([...line].length <= width, `${width}: ${line}`);
  }
});
test('nothing is invented', () => {
  const t = toText({ title: 'Just a title' });
  assert.equal(t.replace(/[^A-Za-z]/g, ''), 'Justatitle');
});
test('bad input names the field', () => {
  assert.throws(() => normalize({}), /title/);
  assert.throws(() => normalize({ title: 'x', width: 7 }), /width/);
  assert.throws(() => normalize({ title: 'x', items: [{ name: 'a', price: 'free' }] }), /price/);
});
test('markup is escaped', () => {
  const data = { title: '<script>alert(1)</script>', items: [{ name: '"><img src=x onerror=1>' }] };
  for (const out of [toSVG(data), toHTML(data)]) { assert.ok(!out.includes('<script>alert')); assert.ok(!out.includes('<img src=x')); }
});
test('text cannot smuggle printer commands', () => {
  const bytes = toEscPos({ title: 'Hi\x1b@\x1dVBye', body: 'a\x1b@b' });
  assert.ok(bytes instanceof Uint8Array);
  assert.deepEqual([...bytes.slice(0, 2)], [0x1b, 0x40]);
  let inits = 0, cuts = 0;
  bytes.forEach((b, i) => { if (b === 0x1b && bytes[i + 1] === 0x40) inits++; if (b === 0x1d && bytes[i + 1] === 0x56) cuts++; });
  assert.equal(inits, 1); assert.equal(cuts, 1);
});
test('Code 128 is exact', () => {
  assert.equal(PATTERNS.length, 107);
  assert.equal(new Set(PATTERNS).size, 107);
  PATTERNS.forEach((p, i) => assert.equal([...p].reduce((a, c) => a + +c, 0), i === 106 ? 13 : 11, `pattern ${i}`));
  for (const [i, p] of [[0, '212222'], [13, '122132'], [18, '223211'], [20, '221231'], [33, '111323'], [103, '211412'], [104, '211214'], [105, '211232'], [106, '2331112']]) assert.equal(PATTERNS[i], p, `value ${i}`);
  assert.equal(code128('A-42').join(''), [104, 33, 13, 20, 18, 89, 106].map((v) => PATTERNS[v]).join(''));
});
test('package has no dependencies', () => {
  const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url)));
  assert.equal(pkg.name, 'tally-receipt'); assert.equal(pkg.type, 'module'); assert.equal(pkg.license, 'Apache-2.0');
  assert.ok(!pkg.dependencies && !pkg.devDependencies);
  assert.ok(pkg.bin?.tally); assert.ok(pkg.exports?.['.'] && pkg.exports?.['./element']);
});
