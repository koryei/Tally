import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (f) => readFileSync(new URL('../src/' + f, import.meta.url), 'utf8');
const src = read('element.js') + read('element-style.js');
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
test('the styles live in their own module', async () => {
  const { STYLES } = await import('../src/element-style.js');
  assert.ok(STYLES.includes('.printer') && STYLES.includes('.paper'));
  assert.match(read('element.js'), /from '\.\/element-style\.js'/);
});
test('the whole receipt shows: the type scales to the paper, nothing scrolls sideways', () => {
  assert.match(src, /container-type:\s*inline-size/);
  assert.match(src, /cqi/);
  assert.match(src, /--cols/);
  assert.ok(!/overflow-x:\s*(auto|scroll)/.test(src), 'no sideways scrolling');
  assert.match(src, /class="paper"[^>]*data-ui/);
});
test('the torn edge hangs under the paper, where the background shows between its teeth', () => {
  assert.match(src, /\.torn\s*\{[^}]*position:\s*absolute[^}]*top:\s*100%/);
  assert.ok(!/overflow-y:\s*hidden/.test(src), 'hiding one axis makes the other one scroll');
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
test('the feed button does not stick in its hover state on touch', () => {
  assert.ok(!outsideHover(read('element-style.js')).includes(':hover'));
});
