// <tally-receipt>: the little printer that feeds your receipt out on screen.
//
// Browser only. Imported in Node (a server, a test, a build) there is no DOM,
// so this file does nothing except export printReceipt, and importing it is
// always safe.
//
// The look lives in element-style.js; here is only the behaviour. The printer
// is drawn with the torn zigzag edge of receipt paper as its one motif: the
// paper's bottom edge is torn, and the machine is a chunky block with a roll on
// top, a deep slot, a status light, a proud nameplate, little feet and one big
// round feed button.
//
// Every string from the user is untrusted. Line text is put on the paper with
// textContent (never parsed as markup), and anything that has to become HTML
// goes through escapeHTML first.

import { toText } from './receipt.js';
import { STYLES } from './element-style.js';

const MONO = 'ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", monospace';

// A DOM only exists in a browser. Everything below is guarded by this.
const hasDOM = typeof window !== 'undefined' && typeof document !== 'undefined' && typeof HTMLElement !== 'undefined';

// Escape text before it goes anywhere near markup, so a receipt title like
// "<img onerror=...>" prints as those characters and never runs.
function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// The torn edge at the bottom of the paper, as one SVG path: a straight top
// and a zigzag underside. Drawn once at load and reused.
const ZIGZAG = (() => {
  const step = 5;
  let d = 'M0 0 L100 0 L100 2';
  for (let x = 100; x > 0; x -= step) d += ` L${x - step / 2} 6 L${x - step} 2`;
  return `${d} Z`;
})();

const PRINTER_HTML = `
  <div class="stage">
    <div class="printer" part="printer">
      <div class="roll" aria-hidden="true"></div>
      <div class="machine">
        <div class="head">
          <span class="nameplate">Tally</span>
          <span class="light" data-state="idle" aria-hidden="true"></span>
        </div>
        <div class="controls">
          <button class="feed" type="button">Print</button>
        </div>
        <p class="notice" role="status" aria-live="polite"></p>
        <div class="slot" aria-hidden="true"></div>
      </div>
      <div class="feet" aria-hidden="true"></div>
    </div>
    <div class="out">
      <div class="paper" part="paper" data-ui>
        <div class="lines"></div>
        <svg class="torn" viewBox="0 0 100 6" preserveAspectRatio="none" aria-hidden="true" focusable="false">
          <path d="${ZIGZAG}" fill="currentColor"></path>
        </svg>
      </div>
    </div>
  </div>
`;

// The page the browser prints when el.paperPrint() is called: only the
// receipt, on a page the size of the paper roll (58 mm or 80 mm wide).
function printPage(data) {
  const text = toText(data);
  const narrow = data && data.width === 32;
  const pageWidth = narrow ? '58mm' : '80mm';
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Tally receipt</title>
<style>
  @page { size: ${pageWidth} auto; margin: 6mm; }
  html, body { margin: 0; background: #fff; }
  body { color: #111; font-family: ${MONO}; font-size: 11.5px; line-height: 1.45; }
  pre { margin: 0; white-space: pre-wrap; overflow-wrap: anywhere; }
</style>
</head>
<body>
<pre>${escapeHTML(text)}</pre>
</body>
</html>`;
}

let TallyReceipt = null;

if (hasDOM) {
  TallyReceipt = class extends HTMLElement {
    constructor() {
      super();
      this._data = null;
      this._timers = [];
      this._ready = false;
      this._audio = null;
    }

    connectedCallback() {
      if (!this._ready) this._build();
      // Data may also arrive as a JSON script child:
      // <tally-receipt><script type="application/json">{...}</script></tally-receipt>
      const script = this.querySelector('script[type="application/json"]');
      if (script && script.textContent.trim() && this._data === null) {
        try {
          this._data = JSON.parse(script.textContent);
        } catch {
          this._showError('data: that JSON script is not valid JSON');
        }
      }
    }

    disconnectedCallback() {
      this._clearTimers();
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
          this._showError('data: that is not valid JSON');
          return;
        }
      }
      this._data = next;
    }

    // ---------- building the shadow tree ----------

    _build() {
      this.setAttribute('data-ui', '');
      const root = this.attachShadow({ mode: 'open' });
      root.innerHTML = `<style>${STYLES}</style>${PRINTER_HTML}`;
      this._root = root;
      this._paper = root.querySelector('.paper');
      this._lines = root.querySelector('.lines');
      this._light = root.querySelector('.light');
      this._notice = root.querySelector('.notice');
      this._button = root.querySelector('.feed');
      this._button.addEventListener('click', () => this.print());
      this._ready = true;
    }

    // ---------- the printer ----------

    // Feed the receipt out line by line, like a thermal printer.
    print() {
      if (!this._ready) return;
      if (this._data === null || this._data === undefined) {
        this._showError('data: set el.data to a receipt first');
        return;
      }
      let text;
      try {
        text = toText(this._data);
      } catch (err) {
        this._showError(err && err.message ? err.message : 'That receipt is not printable');
        return;
      }

      // Printing again starts a fresh sheet: stop any feed still running.
      this._clearTimers();
      this._notice.textContent = '';
      this._notice.removeAttribute('data-tone');
      this._paper.classList.remove('torn-off', 'settle');

      const lines = text.split('\n');
      this._fitColumns(lines);
      const nodes = this._showLines(lines);
      this._setLight('printing');

      const reduced = typeof window.matchMedia === 'function'
        && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      if (reduced) {
        for (const node of nodes) node.classList.add('in');
        this._finish(lines.length);
        return;
      }

      let at = 0;
      const step = () => {
        if (at >= nodes.length) {
          this._finish(lines.length);
          return;
        }
        const node = nodes[at];
        // A tiny jitter per line: no two lines land in exactly the same spot.
        node.style.setProperty('--j', `${(Math.random() * 2 - 1).toFixed(2)}px`);
        node.classList.add('in');
        if (this.hasAttribute('sound')) this._tick();
        at += 1;
        this._timers.push(window.setTimeout(step, 24 + Math.random() * 26));
      };
      this._timers.push(window.setTimeout(step, 40));
    }

    // Lift the printed receipt off the printer.
    tear() {
      if (!this._paper) return;
      this._clearTimers();
      this._paper.classList.remove('settle');
      this._paper.classList.add('torn-off');
      this._setLight('idle');
    }

    // Print the receipt on real paper, with nothing else on the page.
    paperPrint() {
      if (!this._ready) return;
      if (this._data === null || this._data === undefined) {
        this._showError('data: set el.data to a receipt first');
        return;
      }
      let page;
      try {
        page = printPage(this._data);
      } catch (err) {
        this._showError(err && err.message ? err.message : 'That receipt is not printable');
        return;
      }

      // A hidden frame prints without opening a popup window.
      const frame = document.createElement('iframe');
      frame.setAttribute('aria-hidden', 'true');
      frame.setAttribute('title', 'Receipt to print');
      frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;';
      document.body.appendChild(frame);
      const doc = frame.contentDocument;
      if (!doc) {
        frame.remove();
        this._showError('paper print: the browser blocked the print frame');
        return;
      }
      doc.open();
      doc.write(page);
      doc.close();
      window.setTimeout(() => {
        try {
          frame.contentWindow.focus();
          frame.contentWindow.print();
        } catch {
          this._showError('paper print: the browser blocked the print dialog');
        }
        window.setTimeout(() => frame.remove(), 2000);
      }, 80);
    }

    // Save the receipt as a PNG image: white paper, black monospace text.
    savePNG() {
      if (!this._ready) return;
      if (this._data === null || this._data === undefined) {
        this._showError('data: set el.data to a receipt first');
        return;
      }
      let text;
      try {
        text = toText(this._data);
      } catch (err) {
        this._showError(err && err.message ? err.message : 'That receipt is not printable');
        return;
      }

      const lines = text.split('\n');
      const scale = 2;
      const fontSize = 15;
      const lineHeight = 22;
      const pad = 26;
      const charWidth = fontSize * 0.6;
      const maxChars = Math.max(20, ...lines.map((line) => [...line.trimEnd()].length));
      const width = Math.ceil(maxChars * charWidth + pad * 2);
      const height = Math.ceil(lines.length * lineHeight + pad * 2);

      const canvas = document.createElement('canvas');
      canvas.width = width * scale;
      canvas.height = height * scale;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        this._showError('save: this browser cannot draw a canvas');
        return;
      }
      ctx.scale(scale, scale);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, width, height);
      ctx.fillStyle = '#16181c';
      ctx.font = `${fontSize}px ${MONO}`;
      ctx.textBaseline = 'top';
      lines.forEach((line, i) => ctx.fillText(line, pad, pad + i * lineHeight));

      const link = document.createElement('a');
      link.download = 'tally-receipt.png';
      link.href = canvas.toDataURL('image/png');
      link.click();
    }

    // ---------- helpers ----------

    // Tell the paper how many characters its longest line has, so the type
    // can shrink until every price on the right is visible, never cut off.
    _fitColumns(lines) {
      if (!this._paper) return;
      let widest = 0;
      for (const line of lines) widest = Math.max(widest, [...line].length);
      this._paper.style.setProperty('--cols', String(Math.max(32, widest)));
    }

    _showLines(lines) {
      this._lines.textContent = '';
      const nodes = [];
      for (const text of lines) {
        const line = document.createElement('div');
        line.className = 'line';
        line.textContent = text; // user text, never parsed as markup
        this._lines.appendChild(line);
        nodes.push(line);
      }
      return nodes;
    }

    _finish(lineCount) {
      this._paper.classList.add('settle');
      this._setLight('done');
      this.dispatchEvent(new CustomEvent('tally:printed', {
        bubbles: true,
        composed: true,
        detail: { lines: lineCount },
      }));
    }

    _showError(reason) {
      this._clearTimers();
      this._setLight('error');
      if (this._notice) {
        this._notice.textContent = String(reason);
        this._notice.setAttribute('data-tone', 'error');
      }
      if (this._paper) this._paper.classList.remove('settle');
    }

    _setLight(state) {
      if (this._light) this._light.setAttribute('data-state', state);
    }

    _clearTimers() {
      for (const timer of this._timers) window.clearTimeout(timer);
      this._timers = [];
    }

    // A quiet printer noise, made by the browser. Only ever after a click,
    // because browsers block sound until the person has touched the page.
    _tick() {
      try {
        const Audio = window.AudioContext || window.webkitAudioContext;
        if (!Audio) return;
        if (!this._audio) this._audio = new Audio();
        const ctx = this._audio;
        if (ctx.state === 'suspended') ctx.resume();
        const frames = Math.max(1, Math.floor(ctx.sampleRate * 0.012));
        const buffer = ctx.createBuffer(1, frames, ctx.sampleRate);
        const channel = buffer.getChannelData(0);
        for (let i = 0; i < frames; i += 1) channel[i] = (Math.random() * 2 - 1) * (1 - i / frames);
        const source = ctx.createBufferSource();
        source.buffer = buffer;
        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = 2400;
        filter.Q.value = 0.8;
        const gain = ctx.createGain();
        gain.gain.value = 0.05;
        source.connect(filter).connect(gain).connect(ctx.destination);
        source.start();
      } catch {
        // Sound is a nicety; it must never stop a print.
      }
    }
  };

  if (!customElements.get('tally-receipt')) {
    customElements.define('tally-receipt', TallyReceipt);
  }
}

/**
 * Drop a printer on the page, give it a receipt and print it.
 * Returns the <tally-receipt> element (or null outside a browser).
 */
export function printReceipt(data, options = {}) {
  if (!hasDOM) return null;
  const el = document.createElement('tally-receipt');
  if (options.sound) el.setAttribute('sound', '');
  const target = options.target || document.body;
  target.appendChild(el);
  el.data = data;
  if (options.autoPrint !== false) el.print();
  return el;
}
