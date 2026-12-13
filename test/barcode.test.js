import test from 'node:test';
import assert from 'node:assert/strict';
import { PATTERNS, code128 } from '../src/barcode.js';

test('the table has 107 unique patterns, each 11 modules wide', () => {
  assert.equal(PATTERNS.length, 107);
  assert.equal(new Set(PATTERNS).size, 107);
  PATTERNS.forEach((p, i) => {
    assert.equal([...p].reduce((a, c) => a + Number(c), 0), i === 106 ? 13 : 11, `pattern ${i}`);
  });
});

test('known patterns match the standard table', () => {
  assert.equal(PATTERNS[0], '212222');
  assert.equal(PATTERNS[33], '111323');
  assert.equal(PATTERNS[103], '211412'); // start A
  assert.equal(PATTERNS[104], '211214'); // start B
  assert.equal(PATTERNS[105], '211232'); // start C
  assert.equal(PATTERNS[106], '2331112'); // stop
});

test('code128 walks start B, the characters, the check symbol and stop', () => {
  // "A-42" -> values 33, 13, 20, 18, and a check symbol of 89.
  assert.equal(code128('A-42').join(''), [104, 33, 13, 20, 18, 89, 106].map((v) => PATTERNS[v]).join(''));
});

test('the check symbol is the standard weighted sum', () => {
  const text = 'Hello';
  const values = [104, ...[...text].map((c) => c.charCodeAt(0) - 32)];
  const expected = (values[0] + values.slice(1).reduce((sum, v, i) => sum + v * (i + 1), 0)) % 103;
  const widths = code128(text);
  assert.equal(widths.join(''), [...values, expected, 106].map((v) => PATTERNS[v]).join(''));
});

test('the result is a flat list of numbers', () => {
  const widths = code128('x');
  assert.ok(Array.isArray(widths));
  assert.ok(widths.every((w) => Number.isInteger(w) && w > 0));
  // A single character: start (6 elements) + one symbol (6) + check (6) + stop (7).
  assert.equal(widths.length, 6 + 6 + 6 + 7);
});

test('non printable characters are refused', () => {
  assert.throws(() => code128('café'), /ASCII/);
  assert.throws(() => code128('a\tb'), /ASCII/);
});
