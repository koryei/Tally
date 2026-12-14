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
  assert.ok(html.includes('npm install github:koryei/Tally'));
  assert.ok(html.includes('github:koryei/Tally') && html.includes('mcpServers'));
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
test('the pictures are on the page, sized, described and credited', () => {
  for (const f of ['registers', 'machine-tokyo', 'machine-1912', 'ad-public', 'ad-portability']) {
    const tag = html.match(new RegExp(`<img[^>]+assets/${f}\\.jpg[^>]*>`))?.[0];
    assert.ok(tag, f);
    for (const attr of [/\salt="[^"]{8,}"/, /\swidth="\d+"/, /\sheight="\d+"/]) assert.match(tag, attr, `${f} ${attr}`);
  }
  assert.ok(html.includes('class="credits"') && html.includes('Eric Friedebach'));
  assert.ok(html.includes('https://creativecommons.org/licenses/by/2.0/'));
});
test('no emoji, a favicon, and nothing hidden until scrolled to', () => {
  assert.ok(!/\p{Extended_Pictographic}|&#9986;|&#x2702;/u.test(html + js), 'no emoji');
  assert.match(html, /<link[^>]+rel="icon"[^>]+favicon\.svg/);
  assert.ok(existsSync(new URL('../favicon.svg', import.meta.url)));
  assert.ok(!/\.enter[^{]*\{[^}]*opacity:\s*0/.test(css), 'sections must not start invisible');
});
test('sample receipts fit their paper, the mosaic has no holes, the printer is centred', () => {
  const box = css.match(/\.uses-receipt\s*\{[^}]*\}/)?.[0] ?? '';
  assert.match(box, /container-type:\s*inline-size/);
  assert.ok(!/overflow-x/.test(box), 'no sideways scrolling');
  assert.match(css, /\.uses-receipt \.paper-line\s*\{[^}]*cqi/);
  assert.match(css, /\.mosaic\s*\{[^}]*repeat\(6,/);
  assert.ok(!css.includes('"ad1 ad1'), 'the old area map is gone');
  assert.match(css, /\.stage\s*\{[^}]*align-items:\s*center/);
});
// Everything outside "@media (hover: hover) { ... }", found by counting braces.
const outsideHover = (text) => {
  let out = '', i = 0;
  for (;;) {
    const at = text.indexOf('@media (hover: hover)', i);
    if (at < 0) return out + text.slice(i);
    out += text.slice(i, at);
    let depth = 0, j = text.indexOf('{', at);
    do { if (text[j] === '{') depth++; else if (text[j] === '}') depth--; j++; } while (depth > 0 && j < text.length);
    i = j;
  }
};
test('keyboard focus is visible on the torn buttons, whose clip-path cuts an outside ring', () => {
  const rule = css.match(/\.button:focus-visible,\s*\.pick:focus-visible,\s*\.copy:focus-visible\s*\{[^}]*\}/)?.[0] ?? '';
  assert.match(rule, /outline:\s*3px solid currentColor/);
  assert.match(rule, /outline-offset:\s*-\d/);
});
test('phones get the narrow roll, so the receipt stays readable', () => {
  assert.match(js, /matchMedia\([^)]*max-width/);
  assert.match(js, /\b32\b/);
  assert.match(js, /setProperty\(\s*'--cols'/);
  assert.match(css, /var\(--cols/);
});
test('words say what the controls do', () => {
  for (const s of ['>See examples<', '>Print on paper<', 'aria-label="Copy install command"', 'aria-label="Copy MCP settings"', 'One item per line, price last', 'role="img" aria-label="Tally"']) assert.ok(html.includes(s), s);
  assert.match(html, /<input id="shop"[^>]*\srequired/);
  assert.match(js, /addEventListener\(\s*'submit'/);
  assert.ok(!js.includes("'Untitled'"), 'never invent a title');
});
test('touch screens do not get stuck hovers, and text is set with care', () => {
  assert.ok(!outsideHover(css).includes(':hover'));
  assert.match(css, /text-wrap:\s*pretty/);
  assert.match(css, /-webkit-font-smoothing:\s*antialiased/);
});
