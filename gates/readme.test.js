import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const md = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
test('README covers the three ways in, printing, safety and how it was built', () => {
  for (const s of ['npm install github:koryei/Tally', '<tally-receipt', 'mcpServers', 'TALLY_PRINTER', 'barcode', 'Savant', 'Atrui', 'SPEC.md', 'Apache', 'koryei.github.io/Tally']) assert.ok(md.includes(s), s);
});
test('the examples run as written', () => {
  assert.ok(md.includes('./node_modules/tally-receipt/src/element.js'), 'a browser cannot resolve a bare package name');
  assert.ok(md.includes('npx tally receipt.json'), 'a local install is not on the PATH');
  assert.ok(!/^tally receipt\.json/m.test(md));
});
