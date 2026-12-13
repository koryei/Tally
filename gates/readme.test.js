import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const md = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
test('README covers the three ways in, printing, safety and how it was built', () => {
  for (const s of ['npm install github:koryei/tally', '<tally-receipt', 'mcpServers', 'TALLY_PRINTER', 'barcode', 'Savant', 'Atrui', 'SPEC.md', 'Apache', 'koryei.github.io/tally']) assert.ok(md.includes(s), s);
});
