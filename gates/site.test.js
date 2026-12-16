import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const read = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const html = read('index.html'), js = read('site.js'), css = read('site.css'), look = read('site-printer.css');
const printerPage = read('src/printer.html');

test('the website is one screen with one headline', () => {
  assert.equal((html.match(/<h1[\s>]/g) || []).length, 1);
  assert.ok(!/<h2[\s>]|<section[\s>]|<footer[\s>]/.test(html), 'nothing below the hero');
  assert.match(html, /<meta[^>]+viewport/);
  assert.match(css, /min-height:\s*100svh/);
});

test('the printer on it is the real one the package ships', () => {
  assert.match(html, /<iframe[^>]+src="src\/printer\.html"[^>]+title="[^"]{8,}"/);
  assert.match(printerPage, /id="line"/, 'you can type on it');
});

test('every local file it names exists', () => {
  const named = [...(html + js).matchAll(/(?:src|href|from|import\(|URL\()\s*=?\s*["']\.?\/?((?:src\/)?[\w.-]+\.(?:js|css|svg|html))["']/g)].map((m) => m[1]);
  assert.ok(named.length >= 5);
  for (const f of named) assert.ok(existsSync(new URL('../' + f, import.meta.url)), f);
});

test('the website look only names parts the printer page really has', () => {
  for (const [, id] of look.matchAll(/#([a-z]+)\b(?=[^;{}]*\{)/g)) assert.ok(printerPage.includes(`id="${id}"`), id);
  for (const [, name] of look.matchAll(/\.([a-z]+)\b(?=[^;{}]*\{)/g)) assert.match(printerPage, new RegExp(`class="${name}"|className: "${name}"`), name);
});

test('without 3D the flat printer takes its place', () => {
  assert.match(html, /<tally-receipt id="flat" hidden>/);
  assert.match(js, /#stage canvas/);
  assert.match(js, /flat\.hidden = false/);
});

test('the install command can be copied, and says so when copying is refused', () => {
  assert.ok(html.includes('npm install github:koryei/Tally') && html.includes('aria-label="Copy install command"'));
  assert.match(js, /clipboard\.writeText/);
  assert.match(js, /selectAllChildren/);
});

test('house rules', () => {
  assert.ok(!/gradient\(/.test(css + look), 'no gradients');
  assert.ok(!/\p{Extended_Pictographic}/u.test(html + js), 'no emoji');
  assert.match(css, /prefers-reduced-motion/);
  assert.match(css, /:focus-visible/);
  assert.match(css, /@media \(hover: hover\)/);
  assert.match(html, /<link[^>]+rel="icon"[^>]+favicon\.svg/);
});
