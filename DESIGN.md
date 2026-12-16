# Tally: how it looks

**One screen.** The owner asked for one hero and nothing else (2026-12-16). The
printer is the website: you type, it prints.

**One motif:** the torn zigzag edge of receipt paper, on the receipt itself and
on the strip that holds the install command. No other decorative shape.

## Tokens

| Role | Value |
|---|---|
| ink | `#0b0c0e` |
| ground (cobalt) | `#1f2de6`, text on it `#ffffff` |
| paper | `#ffffff` |

Type: **Jost** from Google Fonts (400, 500, 700). Display is 700, tracking
-0.03em, leading 0.9, uppercase. Receipts are real product interface: a
monospace face is right there, on an element marked `data-ui`.

Sizes are in `site.css`: one very large headline, one sentence, body text.

## The screen

- **Top row:** the wordmark (four strokes and a slash, drawn in SVG) and a
  GitHub link.
- **Left:** the one `h1`, "Write it. Print it.", one sentence, and the install
  command with a copy button.
- **Right:** the real 3D printer page, `src/printer.html`, in a frame. What you
  type lands on the paper. Its colours, total, tear off, save, power and sound
  are the page's own controls. `site-printer.css` only dresses it in the
  website's colours; the page that ships in the package is not changed.
- **On a phone** the words come first and the printer follows.

Everything else (the API, the command line, MCP) is in the README.

## Rules

- The ground is flat cobalt from edge to edge, so the printer stands on the page
  and not in a box.
- No gradients, no emoji, no labels above the headline, no numbering, no
  monospace outside receipts and code.
- Text contrast 4.5:1 or better. Visible focus. Every control answers hover.
- With reduced motion the paper appears without moving.
- If 3D cannot run, the flat `<tally-receipt>` printer takes its place.
- No invented customers, numbers or praise.
- No sideways scrolling at 390, 768, 1280 and 1440 pixels wide.
