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
   and a slash, drawn in SVG, plus "Tally"), a few links right. Upper left: the
   one `h1`, two lines at most, saying what it does; one sentence; one button.
   From 42% down, columns 5 to 12, a flat cobalt stage bleeding off the right
   and bottom, its top-left corner cut with the torn edge. On it, working: a
   small editor (title and lines of items) and the printer that feeds out
   exactly what was typed. On a phone: headline, sentence, button, then the
   stage full width with editor above printer.
2. **What you can print.** A list of five real uses (coffee order, agent run
   summary, shopping list, split bill, day's commits). Choosing one swaps the
   receipt shown on a large torn-edge shape, with one fact beside it.
3. **How it works.** Four flat fields side by side, the same receipt further
   along in each: written, sent, printing, torn off. Stacked on a phone.
4. **What is inside.** A mosaic of filled tiles, each a big close crop of one
   real part: feed button, barcode, width switch 58/80 mm, ESC/POS, reduced
   motion, no dependencies. No empty cells.
5. **Start.** A full cobalt field: left a two-to-four word closing line and one
   sentence; right a panel with the install command and the MCP settings, each
   with a working copy button.
6. **Footer.** "TALLY" built huge from solid blocks, links below.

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
- Pictures are the product's own receipts and interface. No invented customers,
  numbers or praise.
- Works at 390, 768 and 1440 pixels wide with no sideways scrolling.
