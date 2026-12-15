# Tally

Turns what you write into a paper receipt: on screen, feeding out of a little
animated printer, and on real thermal paper if you have a printer.

Tally prints only what you give it. It never adds a cashier, a store name, a
thank-you line or a date you did not ask for.

Try it in the browser: **https://koryei.github.io/Tally/**

## What you can do with it

- Put a **"Print receipt" button** in a web page, or drop in one web component.
- Turn a JSON file into **text, an SVG, an HTML page or ESC/POS printer bytes**.
- Let an **AI agent** hand you a short receipt: what it did, what it bought,
  what is left to do.

No build step, no dependencies, no framework. It is plain ES modules for the
browser and for Node 20 or newer.

## 60-second start

### In a web page

Install it:

```bash
npm install github:koryei/Tally
```

Then import the element and put it on the page:

```html
<script type="module">
  import "./node_modules/tally-receipt/src/element.js";

  const receipt = document.querySelector("tally-receipt");
  receipt.data = {
    title: "Corner Cafe",
    items: [
      { name: "Flat white", qty: 2, price: 3.4, note: "oat milk" },
      { name: "Almond croissant", price: 3.2 }
    ]
  };
  receipt.print();          // feed it out of the printer
</script>

<tally-receipt></tally-receipt>
```

With a bundler the short name `tally-receipt/element` works too. With no
install at all you can import `https://koryei.github.io/Tally/src/element.js`.

`<tally-receipt>` can also read its data from a JSON child, with no JavaScript
of yours at all:

```html
<tally-receipt>
  <script type="application/json">
    { "title": "To do", "items": [{ "name": "Water the plants" }] }
  </script>
</tally-receipt>
```

The component has these methods, all callable from your own script:

| Method | What it does |
|---|---|
| `el.print()` | feeds the paper out, line by line, like a thermal printer |
| `el.tear()` | lifts the printed receipt off the printer |
| `el.paperPrint()` | opens the browser print dialog with only the receipt, on a 58 mm or 80 mm page |
| `el.savePNG()` | saves the receipt as an image |

It fires a `tally:printed` event (with `detail.lines`) when the paper has
finished feeding. Add the `sound` attribute for a quiet synthesised printer
noise, which only ever plays after a click. Colours can be changed with CSS
custom properties such as `--tally-accent` and `--tally-paper`.

If you would rather not write the element yourself, `printReceipt(data)` makes
one, fills it and prints it for you:

```js
import { printReceipt } from "./node_modules/tally-receipt/src/element.js";

printReceipt({ title: "Shopping", items: [{ name: "Oat milk" }] });
```

A bundler accepts the short name `tally-receipt/element` here as well.

### In Node

Install it the same way, then write a receipt as JSON:

```json
{
  "title": "Tally Depot",
  "subtitle": "12 Low Street",
  "meta": [["Order", "42"], ["Table", "3"]],
  "date": "2026-12-13 18:30",
  "items": [{ "name": "Desk lamp", "qty": 1, "price": 128 }],
  "totals": [["Tax", 0.54]],
  "footer": "See you tomorrow",
  "barcode": "A-42"
}
```

Then print it:

```bash
npx tally receipt.json          # the receipt as text
npx tally receipt.json --svg    # as an SVG drawing
npx tally receipt.json --html   # as a standalone HTML page
npx tally receipt.json --send   # also send it to a real printer (see below)
```

A local install does not put `tally` on your PATH, so run it through `npx`.
From a checkout of this repository the same command is
`node bin/tally.js receipt.json`.

Inside your own code, everything is a plain function:

```js
import { toText, toSVG, toHTML, toEscPos, normalize } from "tally-receipt";

console.log(toText({
  title: "Tally Depot",
  width: 32,
  items: [{ name: "Desk lamp", price: 128 }]
}));

const bytes = toEscPos({ title: "Hello" }); // a Uint8Array for a thermal printer
```

It prints:

```
          Tally Depot
--------------------------------
Desk lamp                $128.00
TOTAL                    $128.00
```

One of a thing keeps its name and price on one line, and the last line is
always labelled `TOTAL`.

`normalize(data)` checks a receipt and fills in the defaults; the other
functions print it. All of them throw an `Error` whose message names the field
to fix, like `items[0].price: must be a number, 0 or more`.

### For an AI agent (MCP)

Tally speaks the Model Context Protocol over stdio, so an agent can hand you a
receipt with one tool call. Add it to your MCP settings:

```json
{ "mcpServers": { "tally": { "command": "npx", "args": ["-y", "github:koryei/Tally", "mcp"] } } }
```

(From a checkout, use `"command": "node", "args": ["mcp/server.js"]`.)

The server offers one tool, `print_receipt`, which takes a receipt (the same
fields as below) plus `send: true` if you want it on paper. It replies with the
receipt as text, and saves an HTML copy in `TALLY_OUT` (by default a `tally`
folder inside the system temp folder) so you can look at it later. A `madeBy`
name signs the receipt, on paper and on the 3D page alike.

## Use it anywhere

The same receipt comes out in more than one shape: on paper, in a 3D printer
page, or as an AI usage report.

Add the MCP server to Claude Code with one line:

```bash
claude mcp add tally -- npx -y github:koryei/Tally mcp
```

The `print_receipt` tool also takes `style`: `"paper"` (the default) or
`"printer"` for the 3D page.

The 3D printer page is one function away in Node:

```js
import { toPrinterPage } from "tally-receipt/printer";

const page = toPrinterPage(
  { title: "Tally Depot", items: [{ name: "Desk lamp", price: 128 }] },
  { madeBy: "Atrui", finish: "Ivory", paper: "Canary" }
);

console.log(page); // a whole HTML page, ready to save or serve
```

The page loads three.js from a CDN, so opening it needs an internet connection.

On the command line the same page comes out of `--printer`:

```bash
npx tally receipt.json --printer > receipt.html
```

In a browser, `<tally-printer>` draws it for you:

```html
<script type="module">
  import "./node_modules/tally-receipt/src/printer-element.js";
</script>

<tally-printer made-by="Atrui" finish="Ivory" paper="Canary">
  <script type="application/json">
    { "title": "Tally Depot", "items": [{ "name": "Desk lamp", "price": 128 }] }
  </script>
</tally-printer>
```

And a usage report is just receipt data with a little help:

```js
import { usageReceipt } from "tally-receipt/usage";

const receipt = usageReceipt({
  title: "Claude Code",
  period: "December 2026",
  rows: [{ label: "Opus", tokens: 1500, cost: 1.25 }],
  madeBy: "Atrui"
});

// { title, subtitle, meta: [["Tokens", "1.5K"]], items: [{ name: "Opus 1.5K", price: 1.25 }], footer }
```

## The fields

Only `title` is required. Everything else is optional.

| Field | What it is |
|---|---|
| `title` | the heading, e.g. a shop or a task name |
| `subtitle` | a second line under the title |
| `meta` | small `[label, value]` lines, like `[["Order", "42"]]` |
| `date` | printed exactly as given, e.g. `"2026-12-13 18:30"` |
| `items` | lines of the receipt: `{ name, qty, price, note }` |
| `body` | free text; new lines are kept and long lines wrap |
| `totals` | extra `[label, amount]` lines added to the total, like `[["Tax", 0.54]]` |
| `total` | the total; worked out from the prices when you leave it out |
| `currency` | three-letter ISO code, default `USD` |
| `footer` | a line at the bottom |
| `barcode` | text drawn as a real Code 128 barcode |
| `width` | characters per line: `32` (58 mm paper), `42` or `48` (80 mm paper) |

`price` is the price of one. One of a thing puts its name and its price on the
same line; more than one adds a `2 x $3.40` line carrying the line total. Leave
the price out and the item prints just its name, which is how a to-do list
becomes a receipt too. Limits are 500 items, 2000 characters per string and
20000 for `body`.

Money is added in whole cents, so `2 x 3.40` plus `0.54` is exactly `7.34` and
never `7.340000000000001`.

## Printing on a real thermal printer

The printer's address is always set by you, in an environment variable, never
by the receipt and never by an agent:

```bash
export TALLY_PRINTER=192.168.1.50       # port 9100 is assumed
export TALLY_PRINTER=192.168.1.50:9100  # or name the port

npx tally receipt.json --send
```

With `TALLY_PRINTER` set, an agent's `print_receipt` call with `send: true` will
also print on that printer. Without it, the agent is told to ask you to set
`TALLY_PRINTER` first. The agent can never choose a host, and it can never
choose where the HTML copy is written either.

## Safety notes

- **Every string you pass in is treated as untrusted.** It is escaped in HTML
  and SVG, and control characters are stripped before anything reaches a
  printer, so text cannot smuggle printer commands.
- **Barcodes are printable ASCII only**, because that is all Code 128 set B can
  encode; anything else is refused with a clear message.
- **The printer address and output folder come from your environment**
  (`TALLY_PRINTER`, `TALLY_OUT`), so a receipt from an agent cannot be sent
  somewhere you did not choose.
- **No dependencies at all**, so there is no third-party code to trust.

## How it was built

Tally was written from `SPEC.md` by Atrui agents running SubQ Savant 1.4, with
Claude Code directing the work and checking the result against the spec and its
tests. The spec is in the repository, so you can compare what it asks for with
what the code does.

## License

Apache 2.0. See `LICENSE`.
