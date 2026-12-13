# Tally: plan

The full specification is in [SPEC.md](SPEC.md) and the look in [DESIGN.md](DESIGN.md).

## Who builds what

Atrui's agents, running SubQ Savant 1.4 on the home server, write the library,
the server, the website and the README from the specification. Claude Code
directs: it writes the tickets and the gate tests, checks the results in a real
browser, and sends failures back as new tickets.

## Order of work

1. Core: layout, barcode, ESC/POS.
2. On-screen printer (web component).
3. Command line and MCP server.
4. Website and README.
5. Design checks, fixes, GitHub Pages.
