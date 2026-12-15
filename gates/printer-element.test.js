import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('safe to import without a browser', async () => {
  await import('../src/printer-element.js?plain');
});

test('<tally-printer> draws the printer page in a sandboxed frame', async () => {
  const template = readFileSync(new URL('../src/printer.html', import.meta.url), 'utf8');
  const frame = { attributes: {}, style: {}, setAttribute(k, v) { this.attributes[k] = v; } };
  let Printer;
  globalThis.HTMLElement = class {
    attributes = { 'made-by': 'Sam', finish: 'Blue' };
    getAttribute(k) { return this.attributes[k] ?? null; }
    querySelector() { return null; }
    attachShadow() { assert.ok(!this.shadowRoot, 'attached twice'); return (this.shadowRoot = { append() {}, replaceChildren() {} }); }
  };
  globalThis.customElements = { get: () => undefined, define: (name, type) => { assert.equal(name, 'tally-printer'); Printer = type; } };
  globalThis.document = { createElement: (tag) => { assert.equal(tag, 'iframe'); return frame; } };
  globalThis.fetch = async (url) => { assert.match(String(url), /printer\.html$/); return { ok: true, text: async () => template }; };
  await import('../src/printer-element.js?browser');
  const element = new Printer();
  element.connectedCallback();
  element.data = { title: 'Element Cafe', items: [{ name: 'Tea', price: 2 }] };
  await new Promise((done) => setTimeout(done, 50));
  assert.equal(frame.attributes.sandbox, 'allow-scripts allow-downloads allow-popups');
  assert.equal(frame.style.width, '100%');
  assert.equal(frame.style.height, '860px');
  element.connectedCallback();
  assert.ok(frame.title);
  assert.match(frame.srcdoc, /"name":"Element Cafe"/);
  assert.match(frame.srcdoc, /"finish":"Blue"/);
  assert.match(frame.srcdoc, /"madeBy":"Sam"/);
});

test('data set before the element was registered still prints', async () => {
  const frame = { style: {}, setAttribute() {} };
  let Printer;
  globalThis.HTMLElement = class {
    getAttribute() { return null; }
    querySelector() { return null; }
    attachShadow() { return (this.shadowRoot = { append() {} }); }
  };
  globalThis.customElements = { get: () => undefined, define: (name, type) => { Printer = type; } };
  globalThis.document = { createElement: () => frame };
  await import('../src/printer-element.js?early');
  const element = new Printer();
  // What the browser leaves behind when `data` was assigned before the upgrade.
  Object.defineProperty(element, 'data', { value: { title: 'Early Cafe' }, writable: true, configurable: true, enumerable: true });
  element.connectedCallback();
  await new Promise((done) => setTimeout(done, 50));
  assert.match(frame.srcdoc ?? '', /"name":"Early Cafe"/);
});
