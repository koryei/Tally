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

// ---------- the newest parts of Tally ----------

const section = (id) => html.match(new RegExp(`<section[^>]+id="${id}"[\\s\\S]*?\\n  </section>`))?.[0] ?? '';

test('the 3D section is the real element, with a flat receipt holding its place', () => {
  const box = section('printer');
  const markup = html.replace(/<!--[\s\S]*?-->/g, '');
  assert.ok(box, 'the section is on the page');
  assert.match(box, /id="printer-stage"[\s\S]*<tally-receipt id="printer-plain"><\/tally-receipt>/, 'a real receipt is in the space');
  assert.ok(!/<tally-printer[\s>]/.test(markup), 'the 3D element is never in the markup');
  assert.match(js, /import\(\s*'\.\/src\/printer-element\.js'\s*\)/, 'it is imported only when it is wanted');
  assert.match(js, /IntersectionObserver/, 'which is when the section comes near the screen');
  assert.match(js, /createElement\('tally-printer'\)/);
  assert.match(js, /'tally:error'/, 'a printer page that cannot be fetched leaves the flat receipt');
  assert.match(js, /plainPrinter\.print\(\)/, 'the flat receipt is printed, not just set');
  assert.ok(existsSync(new URL('../src/printer-element.js', import.meta.url)));
});

test('the 3D frame reserves its space, and the script takes its height from the CSS', () => {
  const stage = css.match(/\.three-stage\s*\{[^}]*\}/)?.[0] ?? '';
  assert.match(stage, /--print-height:\s*\d+px/);
  assert.match(stage, /min-height:\s*calc\(var\(--print-height\)/);
  assert.match(stage, /position:\s*relative/, 'the frame is laid over the flat receipt');
  assert.match(css, /\.three-stage tally-printer\s*\{[^}]*position:\s*absolute/);
  assert.match(js, /--print-height/, 'one number, read in both places');
  assert.match(css, /@media \(max-width: 719px\)[\s\S]*?\.three-stage\s*\{\s*--print-height:\s*940px/, 'a phone needs a taller frame');
});

test('the printer controls offer only the options the element really has', () => {
  const build = read('src/printer-build.js');
  const choices = build.match(/const CHOICES = \{[\s\S]*?\n\};/)?.[0] ?? '';
  assert.ok(choices, 'the element lists its choices');
  for (const key of ['finish', 'paper', 'ink']) {
    const allowed = [...(choices.match(new RegExp(`${key}: \\[([^\\]]*)\\]`))?.[1] ?? '').matchAll(/'([^']+)'/g)].map((m) => m[1]);
    assert.ok(allowed.length >= 2, key);
    const used = [...html.matchAll(new RegExp(`data-${key}="([^"]+)"`, 'g'))].map((m) => m[1]);
    assert.deepEqual([...new Set(used)].sort(), [...allowed].sort(), `the ${key} chips are the element's own list`);
  }
  assert.equal((html.match(/class="three-group"/g) || []).length, 3, 'three labelled rows');
  for (const label of ['Finish', 'Paper', 'Ink']) assert.ok(html.includes(`>${label}</p>`), label);
  assert.match(html, /role="group" aria-labelledby="finish-label"/, 'the row says what it changes');
  assert.match(js, /\.three-chips \.chip/, 'a chip is wired to the element');
  assert.match(js, /aria-pressed/, 'and it says which one is chosen');
});

test('the page says where three.js comes from, and that Tally itself has none', () => {
  assert.match(html, /three\.js from a CDN/);
  assert.match(html, /no dependencies/i);
  assert.match(js, /https:\/\/cdn\.jsdelivr\.net\/npm\/three@/, 'the same file the printer page imports');
  const pkg = JSON.parse(read('package.json'));
  assert.equal(pkg.dependencies, undefined, 'the library still has no dependencies');
});

test('the HTML for the 3D printer can be copied like the other snippets', () => {
  assert.ok(html.includes('aria-label="Copy the printer HTML"'));
  assert.match(html, /data-copy="#printer-code"/);
  assert.match(html, /<pre id="printer-code"><code>&lt;script type="module"&gt;/, 'the short way to use it');
  assert.match(html, /&lt;tally-printer\n\s+finish="Graphite"/);
  assert.ok(!/&lt;tally-printer[^;]*made-by/.test(html), "a visitor's copy is not signed with our name");
  assert.match(css, /\.three-stage\.is-3d #printer-plain\s*\{[^}]*visibility:\s*hidden/, 'never two printers on top of each other');
  assert.match(js, /classList\.add\('is-3d'\)/);
  assert.match(js, /querySelectorAll\('\.copy'\)/, 'the one copy handler covers it');
  // The snippet is written from the same choices as the chips, so the code on
  // screen is always the code for the printer being shown.
  assert.match(js, /function writePrinterCode/, 'the snippet follows the controls');
  for (const key of ['finish', 'paper', 'ink']) {
    const chosen = html.match(new RegExp(`data-${key}="([^"]+)" aria-pressed="true"`))?.[1];
    assert.ok(chosen, `one ${key} is chosen`);
    assert.ok(html.includes(`  ${key}="${chosen}"`), `the snippet prints the chosen ${key}`);
  }
});

test('the usage example is the real usageReceipt, and says its numbers are invented', () => {
  assert.match(js, /import \{ usageReceipt \} from '\.\/src\/usage\.js';/);
  const block = js.match(/usage:\s*\{[\s\S]*?\n  \},/)?.[0] ?? '';
  assert.ok(block, 'there is a usage example');
  assert.match(block, /data: usageReceipt\(\{/, 'built by the real function');
  assert.match(block, /Example: invented numbers/, 'the receipt says so on its own paper');
  assert.match(block, /fact: '[^']*example/i, 'and the line beside it says so too');
  assert.ok(html.includes('data-example="usage"') && html.includes('>AI usage<'), 'there is a pick for it');
  assert.ok(existsSync(new URL('../src/usage.js', import.meta.url)));
});

test('the command line and the tool options are said the way the code has them', () => {
  const cli = read('bin/tally.js');
  const mcp = read('mcp/server.js');
  assert.match(html, /npx tally receipt\.json --printer/);
  assert.ok(cli.includes("'--printer'"), 'that flag exists');
  assert.match(cli, /'--made-by', '--link', '--finish', '--paper', '--ink'/, 'the value flags the README names');
  for (const name of ['style', 'madeBy', 'link', 'usage']) {
    assert.ok(html.includes(name), `the page names ${name}`);
    assert.match(mcp, new RegExp(`\\n    ${name}: \\{`), `the tool takes ${name}`);
  }
});

test('every section is in the navigation, and no width hides the links', () => {
  for (const id of ['printer', 'uses', 'how', 'inside', 'start']) {
    assert.ok(html.includes(`href="#${id}"`), `${id} link`);
    assert.ok(html.includes(`id="${id}"`), `${id} section`);
  }
  assert.ok(!/\.nav-links\s*\{[^}]*display:\s*none/.test(css), 'the links are never hidden');
  assert.match(css, /@media \(max-width: 719px\)[\s\S]*?\.nav-links\s*\{[^}]*gap/, 'on a phone they wrap instead');
});

test('the mosaic is still full, with the two new tiles and no holes at any width', () => {
  assert.equal((html.match(/class="mosaic-tile/g) || []).length, 10, 'two adverts and eight filled tiles');
  assert.equal((html.match(/class="mosaic-tile tile-ad/g) || []).length, 2);
  // Six columns: two adverts fill one row, then four-plus-two and two rows of
  // three fill the next three rows exactly.
  assert.match(css, /@media \(min-width: 980px\)[\s\S]*?\.tile-three\s*\{\s*grid-column:\s*span 4/);
  assert.match(css, /@media \(max-width: 719px\)[\s\S]*?\.tile-ad\s*\{\s*grid-column:\s*span 6/);
  assert.ok(!/\.tile-three\s*\{[^}]*span 4/.test(css.replace(/@media \(min-width: 980px\)[\s\S]*$/, '')), 'the wide tile is only wide where there is room');
});

test('a receipt fills its paper, and nothing on the page is too faint to read', () => {
  const line = css.match(/\.uses-receipt \.paper-line\s*\{[^}]*\}/)?.[0] ?? '';
  assert.match(line, /font-size:\s*min\(1\.[2-9]/, 'the type is allowed to grow with the paper');
  assert.match(line, /100cqi \/ \(var\(--cols/);
  const disabled = css.match(/\.button\[disabled\]\s*\{[^}]*\}/)?.[0] ?? '';
  assert.match(disabled, /background:\s*var\(--surface\)/);
  assert.match(disabled, /color:\s*var\(--ink\)/, 'a disabled button keeps its contrast');
  assert.ok(!/\.button\[disabled\][^}]*opacity/.test(css), 'no faint disabled buttons');
});

test('the design notes describe the page as it now is', () => {
  const design = read('DESIGN.md');
  assert.match(design, /The printer in 3D/, 'the new section is in the running order');
  assert.match(design, /six real uses/i);
  assert.match(design, /usage receipt/i);
  assert.match(design, /three\.js from a CDN/);
  assert.match(design, /--print-height/, 'the reserved space is described');
});
