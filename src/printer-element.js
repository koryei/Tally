// <tally-printer>: the 3D receipt printer, as a web component.
//
// Browser only. Imported in Node (a server, a test, a build) there is no DOM,
// so this file does nothing, and importing it is always safe.
//
// The component is a thin shell: it owns a sandboxed iframe and hands the
// finished page to it. All the drawing lives in src/printer.html, and all the
// data-shaping lives in printer-build.js, so neither is repeated here.

import { buildPrinterPage } from './printer-build.js';

// A DOM only exists in a browser. Everything below is guarded by this.
const hasDOM = typeof HTMLElement !== 'undefined' && typeof customElements !== 'undefined';

// The attributes a person can put on the tag, and the option each one sets.
const OPTIONS = [
  ['made-by', 'madeBy'],
  ['link', 'link'],
  ['finish', 'finish'],
  ['paper', 'paper'],
  ['ink', 'ink'],
];

let TallyPrinter = null;

if (hasDOM) {
  TallyPrinter = class extends HTMLElement {
    constructor() {
      super();
      this._data = null;
      this._frame = null;
      // Counts redraws, so a slow fetch for an old receipt cannot overwrite
      // the page for a newer one.
      this._drawing = 0;
    }

    connectedCallback() {
      this.attachShadow({ mode: 'open' });
      const iframe = document.createElement('iframe');
      // The printer page runs its own scripts, so it gets its own sandbox:
      // it can draw and download, and it can never touch this page.
      iframe.setAttribute('sandbox', 'allow-scripts allow-downloads');
      iframe.title = 'Tally receipt printer';
      this.shadowRoot.append(iframe);
      this._frame = iframe;
      this._redraw();
    }

    disconnectedCallback() {
      // Forget any fetch still in flight; nothing should draw into a
      // component that has left the page.
      this._drawing += 1;
    }

    // ---------- data ----------

    get data() {
      return this._data;
    }

    set data(value) {
      let next = value;
      if (typeof next === 'string') {
        try {
          next = JSON.parse(next);
        } catch {
          next = null;
        }
      }
      this._data = next;
      this._redraw();
    }

    // The receipt to draw: the data property first, then a JSON script child.
    _readData() {
      if (this._data !== null && this._data !== undefined) return this._data;
      const script = this.querySelector('script[type="application/json"]');
      if (!script || !script.textContent.trim()) return null;
      try {
        return JSON.parse(script.textContent);
      } catch {
        return null;
      }
    }

    _readOptions() {
      const options = {};
      for (const [attribute, key] of OPTIONS) {
        const value = this.getAttribute(attribute);
        if (value !== null) options[key] = value;
      }
      return options;
    }

    // ---------- drawing ----------

    async _redraw() {
      const data = this._readData();
      // No data means nothing is drawn: an empty frame is quieter than an
      // empty receipt.
      if (data === null || data === undefined || !this._frame) return;

      const ticket = (this._drawing += 1);
      const options = this._readOptions();
      try {
        const response = await fetch(new URL('./printer.html', import.meta.url));
        if (!response.ok) throw new Error('printer.html could not be loaded');
        const template = await response.text();
        // A newer receipt arrived while this one was loading; drop this one.
        if (ticket !== this._drawing || !this._frame) return;
        this._frame.srcdoc = buildPrinterPage(template, data, options);
      } catch (err) {
        if (ticket !== this._drawing) return;
        if (typeof this.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
          this.dispatchEvent(new CustomEvent('tally:error', {
            bubbles: true,
            composed: true,
            detail: { message: err && err.message ? err.message : 'the printer page could not be drawn' },
          }));
        }
      }
    }
  };

  if (!customElements.get('tally-printer')) {
    customElements.define('tally-printer', TallyPrinter);
  }
}
