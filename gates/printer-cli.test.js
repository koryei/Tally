import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const cli = fileURLToPath(new URL('../bin/tally.js', import.meta.url));
const file = join(mkdtempSync(join(tmpdir(), 'tally-cli-')), 'r.json');
writeFileSync(file, JSON.stringify({ title: 'Cli Cafe', items: [{ name: 'Tea', price: 2 }] }));

test('tally file --printer prints the printer page', () => {
  const html = execFileSync('node', [cli, file, '--printer', '--made-by', 'Sam', '--link', 'example.com', '--finish', 'Ivory'], { encoding: 'utf8' });
  assert.match(html, /id="receipt"/);
  assert.match(html, /"madeBy":"Sam"/);
  assert.match(html, /"link":"example.com"/);
  assert.match(html, /"finish":"Ivory"/);
  const bad = spawnSync('node', [cli, file, '--printer', '--finish', 'Pink'], { encoding: 'utf8' });
  assert.notEqual(bad.status, 0);
  assert.match(bad.stderr, /finish/);
});
