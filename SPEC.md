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

