# Tally: how it looks

**One motif:** the torn zigzag edge of receipt paper. It shapes the printer
stage's corner, the buttons, the list bullets and the bands between sections.
No other decorative shape.

**Idea:** on this page, the torn edge of receipt paper becomes the shape of
everything, and the page itself is something you can print.

## Tokens

| Role | Value |
|---|---|
| ground | `#eef0f3` |
| surface | `#e2e5ea` |
| ink | `#0b0c0e` |
| muted | `#5d6470` |
| accent (cobalt) | `#1f2de6`, text on it `#ffffff` |
| paper | `#ffffff` |

Type: **Jost** from Google Fonts (400, 500, 700). Display is 700, tracking
-0.03em, leading 0.9, uppercase. Receipts are real product interface: a
monospace face is right there, on an element marked `data-ui`.

Sizes (the only ones): small `clamp(.8125rem,.79rem+.1vw,.875rem)`, body
`clamp(1.0625rem,1rem+.25vw,1.1875rem)`, lead `clamp(1.25rem,1.1rem+.7vw,1.625rem)`,
head `clamp(2rem,1.3rem+3.2vw,4rem)`, and the hero `clamp(52px,5.2vw,80px)`.

## Page, top to bottom

1. **First screen.** Plain nav row: wordmark left (a tally mark, four strokes
   and a slash, drawn in SVG, plus "Tally"), five links right, one per section
   below. Upper left: the one `h1`, two lines at most; one sentence; one
   button. A flat cobalt stage fills the right side **down to the bottom of the
   first screen** (no empty grey block under it), its top-left corner cut with
   the torn edge. On it, working: a small editor and a big printer that feeds
   out exactly what was typed. The whole receipt is visible, prices and total
   included. On a phone: headline, sentence, button, then the stage full width,
   editor above printer. The section links wrap onto a second row rather than
   disappearing, so every section stays reachable with a thumb.
2. **The printer in 3D.** Directly after the first screen: the real
   `<tally-printer>` element, holding a real receipt, in a torn-edged stage on
   the surface grey with the white paper inside it. Beside it, three labelled
   rows of chips — finish, paper, ink — that only ever offer the options the
   element really has; the snippet under them is written from the same choices,
   so the code on screen is always the code for the printer on screen. Then the
   short HTML needed to do the same, with a copy button, and one line saying
   that the 3D page loads three.js from a CDN when it is viewed while the
   library itself has no dependencies. The element is loaded only when the
   section comes near the screen; its height is reserved first (`--print-height`
   in the CSS, read by the script) so nothing below it jumps; and a plain
   `<tally-receipt>` with the same receipt holds that space until the 3D page
   is ready, and stays if it cannot be drawn at all. On a phone the words come
   first, then the printer, then the chips.
3. **What you can print.** Six real uses: coffee order, agent run, AI usage,
   shopping list, split bill, a day of commits. The usage receipt is built by
   the real `usageReceipt` and its numbers are labelled as an example, because
   they are invented. Choosing one swaps the receipt shown on a large
   torn-edge shape, with one fact beside it. The receipt's type is sized from
   the paper's own width, so the longest line reaches the edge of the sheet at
   every width instead of leaving a white margin.
4. **Picture band.** `assets/registers.jpg` edge to edge, with one line of large
   type on a flat cobalt slab overlapping its lower edge.
5. **How it works.** `assets/machine-tokyo.jpg` tall on one side; the four
   stages (written, sent, printing, torn off) stacked on the other, the same
   receipt further along in each. On a phone all four sit on the same surface
   with no offset, so the stack reads straight.
6. **What is inside.** A mosaic with no empty cells: the two 1926 adverts
   (`assets/ad-public.jpg`, `assets/ad-portability.jpg`) shown whole as tall
   tiles, then filled tiles for the real parts, the wide 3D tile first:
   the printer in 3D, usage receipts, feed button, barcode, calm by default,
   two paper widths, printer bytes, no dependencies.
7. **Start.** A full cobalt field: a short closing line, one sentence, the
   install command, the MCP settings and the `--printer` command with copy
   buttons, one line naming the MCP tool's own options, and
   `assets/machine-1912.jpg` large beside them.
8. **Footer.** "TALLY" built huge from solid blocks, links, and the picture
   credits.

## Pictures

| File | Size | What it shows |
|---|---|---|
| `assets/registers.jpg` | 1400 x 933 | a shop shelf of ornate silver cash registers |
| `assets/machine-tokyo.jpg` | 800 x 1036 | a black Burroughs adding machine with its paper carriage, behind museum glass |
| `assets/machine-1912.jpg` | 800 x 1060 | a 1912 Burroughs adding and listing machine, close up on its keys |
| `assets/ad-public.jpg` | 900 x 1238 | a 1926 advert: "The public was waiting for the Burroughs Portable Adding Machine", $100 |
| `assets/ad-portability.jpg` | 900 x 1260 | a 1926 advert: "Portability Plus", the $100 portable adding machine |

Credits are recorded in `assets/credits.json` and must show on the page. The
photograph of the registers is CC BY 2.0, so its credit is required by law.

## Rules

- Headlines two lines or fewer at every width. A heading on every section.
- No labels above headings, no numbering (01, 02), no 1px rules or outlines, no
  gradients, no shadows on things at rest, no emoji, no icon cards, no grid of
  identical cards, no tiny uppercase tracked labels, no monospace outside
  receipts and code.
- Equal page margins (16 to 32px). Sections 120 to 240px apart. No big empty
  stretches.
- Body text 16px or more in full ink. Contrast 4.5:1 or better.
- Buttons are flat, one shape. Visible focus. Every control answers hover and
  press.
- Motion uses transform and opacity; parts of each section enter in a short
  stagger; with reduced motion nothing travels and nothing is hidden. Content is
  never hidden when the script fails.
- Pictures are the product's own receipts and interface plus the files in
  `assets/`. No invented customers, numbers or praise.
- Every control offers only what the library really has. The printer's chips
  are the element's own finish, paper and ink lists and nothing invented. An
  example with invented numbers says so on its own paper.
- Anything that loads slowly reserves its space first, and anything that can
  fail to load leaves something real in its place.
- Works at 390, 768 and 1440 pixels wide with no sideways scrolling.
