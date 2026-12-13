import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const read = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const html = read('index.html'), js = read('site.js'), css = read('site.css');

test('page structure', () => {
  assert.equal((html.match(/<h1[\s>]/g) || []).length, 1);
  assert.ok((html.match(/<h2[\s>]/g) || []).length >= 4, 'a heading on every section');
  assert.match(html, /<meta[^>]+viewport/);
  assert.match(html, /<script[^>]+type="module"[^>]+site\.js|<script[^>]+site\.js[^>]+type="module"/);
  assert.ok(html.includes('npm install github:koryei/tally'));
  assert.ok(html.includes('github:koryei/tally') && html.includes('mcpServers'));
});
test('the demo is the real product', () => {
  assert.match(js, /from\s+['"]\.\/src\/|import\s+['"]\.\/src\//);
  assert.ok(html.includes('<tally-receipt') || js.includes('tally-receipt'));
});
test('every local file it names exists', () => {
  for (const [, f] of (html + js).matchAll(/(?:src|href|from)\s*=?\s*["']\.?\/?((?:src\/)?[\w.-]+\.(?:js|css|svg|png|jpg))["']/g)) assert.ok(existsSync(new URL('../' + f, import.meta.url)), f);
});
test('house rules', () => {
  assert.ok(!/gradient\(/.test(css), 'no gradients');
  assert.match(css, /prefers-reduced-motion/);
});
