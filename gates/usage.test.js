import test from 'node:test';
import assert from 'node:assert/strict';
import { formatTokens, usageReceipt } from '../src/usage.js';
import { toText } from '../src/receipt.js';

const rows = [
  { label: 'New input', tokens: 343496164, cost: 34.3496 },
  { label: 'Cached', tokens: 1011971584, cost: 10.1197 },
  { label: 'Output', tokens: 12943928, cost: 6.472 },
];

test('token counts read well', () => {
  assert.equal(formatTokens(13168138888), '13,168.1M');
  assert.equal(formatTokens(4162395), '4.2M');
  assert.equal(formatTokens(1500), '1.5K');
  assert.equal(formatTokens(950), '950');
});

test('usage becomes a money receipt', () => {
  const data = usageReceipt({ title: 'Probe', period: 'One week', rows, figures: [['Cache saved', '$91.08']], madeBy: 'Sam' });
  assert.deepEqual(data.items[0], { name: 'New input 343.5M', price: 34.35 });
  assert.deepEqual(data.meta, [['Tokens', '1,368.4M'], ['Cache saved', '$91.08']]);
  const text = toText(data);
  assert.match(text, /TOTAL\s+\$50\.94/);
  assert.match(text, /Made with love by Sam/);
  assert.doesNotMatch(toText(usageReceipt({ title: 'Probe', rows })), /Made with love/);
});

test('bad usage names the field', () => {
  assert.throws(() => usageReceipt({ title: 'x', rows: [{ label: 'a', tokens: -1, cost: 1 }] }), /rows\[0\]\.tokens/);
  assert.throws(() => usageReceipt({ title: 'x', rows: [{ label: 'a', tokens: 1, cost: 'free' }] }), /rows\[0\]\.cost/);
  assert.throws(() => usageReceipt({ title: 'x', rows: [] }), /rows/);
});
