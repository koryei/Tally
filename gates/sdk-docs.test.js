import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

test('the package exposes the new pieces', () => {
  const pkg = JSON.parse(read('package.json'));
  assert.equal(pkg.exports['./usage'], './src/usage.js');
  assert.equal(pkg.exports['./printer'], './src/printer-page.js');
  assert.equal(pkg.exports['./printer-element'], './src/printer-element.js');
  assert.ok(!pkg.dependencies && !pkg.devDependencies);
  for (const path of Object.values(pkg.exports)) assert.ok(existsSync(new URL(`../${path}`, import.meta.url)), path);
});

test('the README shows how to use it anywhere', () => {
  const readme = read('README.md');
  for (const words of ['<tally-printer', 'toPrinterPage', 'usageReceipt', '--printer', 'claude mcp add', 'style']) assert.ok(readme.includes(words), words);
});
