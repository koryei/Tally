# Tally: specification

## What it is

Tally turns what you write into a paper receipt. An app calls a function or
drops in one web component; an AI agent calls one tool. Both get the same
receipt: on screen, feeding out of an animated printer, and on real paper.

**Tally prints only what you give it.** It never adds a cashier, a store name, a
thank-you line or a date that was not asked for.

## Who it is for

- Programmers who want a "Print receipt" button in their app.
- AI agents (through MCP) that want to hand a person a short, physical summary:
  what was done, what was bought, what is left to do.

## Rules for the code

- Plain ES modules. No build step. **No dependencies at all.** Node 20+.
- Every user string is untrusted: escape it in HTML and SVG; strip control
  characters before it reaches a printer so text cannot smuggle printer commands.
- Money is added in whole cents, never in floating point.
- Invalid input is rejected with a clear message that names the field.
- Comments explain why, in plain words a non-developer can follow.

## Data

```js
{
  title: "Corner Cafe",              // required, the only required field
  subtitle: "12 Low Street",
  meta: [["Order", "42"], ["Table", "3"]],
  date: "2026-12-13 18:30",          // printed exactly as given
  items: [{ name: "Flat white", qty: 2, price: 3.4, note: "oat milk" }],
  body: "Free text.\nNew lines are kept and long lines wrap.",
  totals: [["Tax", 0.54]],           // extra lines added to the total
  total: 7.34,                       // computed when left out and prices exist
  currency: "USD",                   // ISO code, default "USD"
  footer: "See you tomorrow",
  barcode: "A-42",                   // printed as a real Code 128 barcode
  width: 42                          // characters per line: 32 (58 mm), 42 or 48 (80 mm)
}
```

`price` is the price of one. With a quantity of 1 the name and the price share
one line (`Croissant` on the left, `$2.80` on the right); with a larger quantity
the name is followed by a `2 x $3.40` line carrying the line total. The final
line is labelled `TOTAL`, label on the left and amount on the right. Items
without a price print just their name, so a to-do list is also a receipt. Limits: 500 items,
2000 characters per string (20000 for `body`).

## Files and their jobs

| File | Job |
|---|---|
| `src/receipt.js` | Pure core for Node and browser: validate, lay out as fixed-width lines, `toText`, `toSVG`, `toHTML` (standalone page), `toEscPos` (Uint8Array) |
| `src/barcode.js` | Code 128 (set B) as bar widths; used by SVG; ESC/POS uses the printer's own command |
| `src/element.js` | Browser only: `<tally-receipt>` web component and `printReceipt(data, options)` |
| `src/element-style.js` | The component's CSS, exported as the string `STYLES` |
| `bin/tally.js` | `tally <file.json>` prints text; `--html`, `--svg`, `--send` ; `tally mcp` starts the server |
| `mcp/server.js` | MCP server over stdio |
| `test/*.test.js` | `node --test` |

### Public API

```js
import { toText, toSVG, toHTML, toEscPos, normalize } from "tally-receipt";
import "tally-receipt/element";          // registers <tally-receipt>
```

`<tally-receipt>` takes data by property (`el.data = {...}`) or by a JSON
`<script type="application/json">` child. Methods: `el.print()` feeds the paper
out of the on-screen printer; `el.tear()`; `el.paperPrint()` opens the browser
print dialog with only the receipt, on an 80 mm (or 58 mm) page; `el.savePNG()`.
It fires `tally:printed` when the paper has finished feeding. The paper advances
line by line in small steps, like a thermal printer. With reduced motion it
appears at once. An optional `sound` attribute makes a quiet synthesised
printer noise, only after a click. The component uses shadow DOM and exposes CSS
custom properties for colours.

### MCP server

Newline-delimited JSON-RPC 2.0 on stdin/stdout. Nothing but protocol messages
may be written to stdout; logs go to stderr. Handle `initialize` (reply with
`protocolVersion` echoed from the client, `capabilities: {tools: {}}`,
`serverInfo`), `notifications/initialized` (no reply), `ping`, `tools/list`,
`tools/call`; unknown methods get error -32601; unreadable lines get -32700.

One tool, `print_receipt`, whose input schema is the data above plus
`send: boolean`. It returns the receipt as text in a code block, and writes an
HTML copy into the folder `TALLY_OUT` (default: the system temp folder +
`/tally`) and returns its path. Invalid input returns a result with
`isError: true` and the reason.

**The printer address is set by the person, never by the agent:** with
`TALLY_PRINTER=host[:port]` (default port 9100) set, `send: true` sends ESC/POS
bytes there. The agent cannot choose a host or a file path.

## Website

GitHub Pages from the root of `main`: `index.html`, `site.css`, `site.js`. It
imports the real library from `src/`, so the demo is the product.

The visitor's first act: edit a small receipt (title, lines of items) and press
**Print receipt**. It feeds out of the printer with exactly what they wrote.
Then they can tear it off, save it as an image, or print it on paper.

Voice: a cheerful till clerk. Short, warm, a little cheeky. No invented
customers, numbers or praise.

Design direction: `.taste-skill/sheet.md` (one motif: the torn zigzag edge of
receipt paper; cool grey and cobalt; Jost; receipts themselves in a monospace
face, because they are real product interface, marked `data-ui`).

Sentence that drives it: *on this page, the torn edge of receipt paper becomes
the shape of everything: the printer's stage, the buttons and the bands.*

Install lines to show:

```bash
npm install github:koryei/Tally
```

```json
{ "mcpServers": { "tally": { "command": "npx", "args": ["-y", "github:koryei/Tally", "mcp"] } } }
```

## Exact contract (the gate tests in `gates/` check these)

- `src/receipt.js` exports `normalize(data)`, `toText(data)`, `toSVG(data)`,
  `toHTML(data)` (strings) and `toEscPos(data)` (Uint8Array that starts with
  ESC @ and ends with a GS V cut). `normalize` throws an `Error` whose message
  contains the name of the bad field. Items count as `qty x price` (qty 1 when
  left out); `total` is items plus every `totals` line unless given.
- `src/barcode.js` exports `PATTERNS` (107 strings of module widths, index =
  Code 128 value) and `code128(text)`, an array of numbers: every bar and space
  width from the start B symbol to the stop symbol. Printable ASCII only.
- `src/element.js` can be imported in Node without a DOM (it then does nothing)
  and exports `printReceipt`.
- `bin/tally.js <file.json>` prints the text; `--svg`, `--html`, `--send`. Bad
  input exits non-zero with the reason on stderr.
- `mcp/server.js` run with `node` speaks MCP on stdio. With `send: true` and no
  `TALLY_PRINTER`, the reply says to set `TALLY_PRINTER`.
- `package.json`: name `tally-receipt`, version `0.1.0`, `"type": "module"`,
  license `Apache-2.0`, bin `tally`, exports `.` and `./element`, a `files` list,
  `engines.node >=20`, script `test` = `node --test`. No dependencies.


## The 3D printer, anywhere (second release)

`src/printer.html` is a finished 3D receipt printer page. **Do not edit it.** It
loads three.js from a CDN when viewed; the library itself still has no
dependencies. A receipt page is that file with the comment `<!-- project -->`
replaced by one data block:

```html
<script type="application/json" id="receipt">{...}</script>
```

The data is `{ name, madeBy, link, finish, paper, ink, steps }`. Every `<` in it
is written as `<`, and the replacement is done with a function so that `$`
in a title is never treated as a pattern. `name` is the receipt title.
`finish` is one of Graphite, Ivory, Red, Blue (default Graphite). `paper` is one
of White, Canary, Rose, Mint (default White). `ink` is one of "Black and red",
Blue, Violet, Green (default "Black and red"). Anything else throws an `Error`
naming the field.

`steps` is printed top to bottom. Each step is an array, in this order:

| Step | When |
|---|---|
| `["title", title]` | always |
| `["sub", subtitle]`, `["sub", date]` | when given |
| `["rule"]` | always |
| `["figure", label, value]` | one per `meta` pair |
| `["item", name, amount]` | a priced item; name is `"2 x Tea"` when qty is above 1; amount is qty x price, formatted, e.g. `"$4.00"` |
| `["text", line]` | an item without a price (its name); an item note (`"  " + note`, after its item); each line of `body` |
| `["item", label, amount]` | one per `totals` pair |
| `["total", amount]` | when the receipt has a total |
| `["bars", widths]` | when `barcode` is given: `code128(barcode)` |
| `["sub", footer]` | when given |
| `["made"]`, `["link"]` | when `madeBy` / `link` are given |

Money is formatted as `Intl.NumberFormat('en-US', { style: 'currency', currency })`.

The paper is 28 characters wide, so `receiptSteps` wraps between words (and
splits a single word that is too long). `sub` and `text` steps hold at most 28
characters. An `item` name holds at most `28 - amount.length - 3`; a longer name
becomes `text` steps followed by the `item` step with the last part of the name.

### New files and names

| File | Job |
|---|---|
| `src/usage.js` | Pure. `formatTokens(n)` and `usageReceipt({ title, period, rows, figures, madeBy })`, which turns AI usage into ordinary receipt data |
| `src/printer-build.js` | Pure (browser and Node). `receiptSteps(data)` and `buildPrinterPage(template, data, options)`; `options` is `{ madeBy, link, finish, paper, ink }`. `receiptSteps` covers every step except `made` and `link`, which `buildPrinterPage` adds |
| `src/printer-page.js` | Node only. `toPrinterPage(data, options)`: reads `src/printer.html` and calls `buildPrinterPage` |
| `src/printer-element.js` | Browser only, safe to import in Node. The `<tally-printer>` element |

**`formatTokens(n)`**: from a million up, `n / 1e6` with one decimal, thousands
commas and `M` (`13,168.1M`); from a thousand up, the same in `K` (`1.5K`);
otherwise the number itself.

**`usageReceipt`**: `rows` is a non-empty list of `{ label, tokens, cost }`
(tokens and cost are numbers, 0 or more; errors name `rows[0].tokens` and so
on). Returns `{ title, subtitle: period, meta, items, footer }`. Each item is
`{ name: label + " " + formatTokens(tokens), price: cost rounded to cents }`.
`meta` is `["Tokens", formatTokens(sum of tokens)]` followed by `figures`.
`footer` is `"Made with love by " + madeBy`, and is left out without `madeBy`.
`period`, `figures` and `madeBy` are optional.

**`<tally-printer>`**: in `connectedCallback` it calls
`this.attachShadow({ mode: 'open' })`, makes an `iframe` with
`document.createElement('iframe')`, adds it to the shadow root with `append`,
and calls `iframe.setAttribute('sandbox', 'allow-scripts allow-downloads allow-popups')`
and sets `iframe.title`, `iframe.style.display = 'block'`, `iframe.style.width = '100%'`,
`iframe.style.border = '0'` and `iframe.style.height` (the `height` attribute in
pixels, default `860px`). The element may be moved around the page, which calls
`connectedCallback` again: attach the shadow root and frame only once. If `data`
was set before the element was registered, it still takes effect. Data comes from the `data` property, or from a
`this.querySelector('script[type="application/json"]')` child. It fetches the
template from `new URL('./printer.html', import.meta.url)` and sets
`iframe.srcdoc = buildPrinterPage(template, data, options)`, with options read
using `getAttribute` from `made-by`, `link`, `finish`, `paper` and `ink`.
Setting `data` again redraws. No data means nothing is drawn.

**Command line**: `tally <file.json> --printer` prints the printer page, with
optional `--made-by`, `--link`, `--finish`, `--paper`, `--ink` values.

**MCP**: still one tool, `print_receipt`. New optional inputs: `style`
(`"paper"`, the default, or `"printer"`, which saves the 3D printer page as the
HTML copy), `madeBy`, `link`, and `usage`, a list of `{ label, tokens, cost }`
that becomes the items and the `Tokens` line, exactly as `usageReceipt` does.
`madeBy` also signs the paper and text receipt (as the footer, unless a footer is
given). On the printer page the signature appears once.

**Package**: `exports` gains `./usage`, `./printer` (`src/printer-page.js`) and
`./printer-element`. Still no dependencies.
