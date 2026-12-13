import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const src = readFileSync(new URL('../src/element.js', import.meta.url), 'utf8');
test('imports in Node without a DOM', async () => {
  const mod = await import('../src/element.js');
  assert.equal(typeof mod.printReceipt, 'function');
});
test('has what the spec asks for', () => {
  for (const s of ['tally-receipt', 'attachShadow', 'print()', 'tear()', 'paperPrint()', 'savePNG()', 'tally:printed', 'prefers-reduced-motion', '@page', 'application/json', 'data-ui']) assert.ok(src.includes(s), s);
  assert.ok(!/linear-gradient|radial-gradient/.test(src), 'no gradients');
});
test('user text never goes through innerHTML unescaped', () => {
  for (const line of src.split('\n')) if (/innerHTML\s*[+]?=/.test(line)) assert.ok(!/data\.|\.title|\.name/.test(line), line);
});
