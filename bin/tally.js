#!/usr/bin/env node
// The tally command.
//
//   tally receipt.json          print the receipt as text
//   tally receipt.json --svg    print it as an SVG drawing
//   tally receipt.json --html   print a standalone HTML page
//   tally receipt.json --printer  print the 3D printer page
//   tally receipt.json --send   also send it to the printer in TALLY_PRINTER
//   tally mcp                   start the MCP server for AI agents
//
// The printer address always comes from the person's environment, never from
// the command line or from an agent, so a receipt cannot be sent somewhere
// unexpected.

import { readFileSync } from 'node:fs';
import net from 'node:net';
import { toText, toSVG, toHTML, toEscPos } from '../src/receipt.js';
import { toPrinterPage } from '../src/printer-page.js';

const USAGE = `usage: tally <file.json> [--svg | --html | --printer] [--send]
       tally mcp

  <file.json>  a receipt written as JSON
  --svg        output an SVG drawing instead of text
  --html       output a standalone HTML page instead of text
  --printer    output the 3D printer page instead of text
  --made-by    who made the receipt (with --printer)
  --link       a link shown on the receipt (with --printer)
  --finish     printer finish: Graphite, Ivory, Red or Blue
  --paper      paper colour: White, Canary, Rose or Mint
  --ink        ink colour: "Black and red", Blue, Violet or Green
  --send       also send the receipt to the printer at TALLY_PRINTER (host[:port])
  mcp          start the MCP server for AI agents

The printer address is set by you, in TALLY_PRINTER, never by an agent.`;

// These options carry a value in the next argument, e.g. --finish Ivory.
const VALUE_FLAGS = ['--made-by', '--link', '--finish', '--paper', '--ink'];
const KNOWN_FLAGS = ['--svg', '--html', '--printer', '--send', ...VALUE_FLAGS];

function fail(message) {
  process.stderr.write(`tally: ${message}\n`);
  process.exit(1);
}

// "host" or "host:port"; port 9100 is what receipt printers listen on.
function parsePrinter(address) {
  const trimmed = String(address).trim();
  const at = trimmed.lastIndexOf(':');
  if (at > 0 && /^\d+$/.test(trimmed.slice(at + 1))) {
    return { host: trimmed.slice(0, at), port: Number(trimmed.slice(at + 1)) };
  }
  return { host: trimmed, port: 9100 };
}

// Open a short connection to the printer, hand it the bytes and wait until it
// has taken them. A printer that never answers should not hang the command.
function sendBytes(bytes, address) {
  return new Promise((resolve, reject) => {
    const { host, port } = parsePrinter(address);
    const socket = net.connect({ host, port });
    socket.setTimeout(10000);
    socket.on('connect', () => socket.end(Buffer.from(bytes)));
    socket.on('close', () => resolve());
    socket.on('error', reject);
    socket.on('timeout', () => socket.destroy(new Error(`no answer from the printer at ${address}`)));
  });
}

const argv = process.argv.slice(2);

if (argv[0] === 'mcp') {
  const { startServer } = await import('../mcp/server.js');
  startServer();
} else {
  // Walk the arguments in order: a value flag swallows the next word, so
  // --finish Ivory never mistakes Ivory for the receipt file.
  const flags = new Set();
  const values = {};
  const positional = [];
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (!arg.startsWith('-')) {
      positional.push(arg);
      continue;
    }
    flags.add(arg);
    if (VALUE_FLAGS.includes(arg)) {
      const value = argv[i + 1];
      if (value === undefined) fail(`${arg} needs a value\n\n${USAGE}`);
      values[arg] = value;
      i++;
    }
  }

  const file = positional[0];
  const unknown = [...flags].filter((flag) => !KNOWN_FLAGS.includes(flag));

  if (unknown.length) fail(`unknown option ${unknown[0]}\n\n${USAGE}`);
  if (!file) {
    process.stderr.write(USAGE + '\n');
    process.exit(2);
  }

  let data;
  try {
    data = JSON.parse(readFileSync(file, 'utf8'));
  } catch (err) {
    fail(`cannot read ${file}: ${err.message}`);
  }

  // Rendering first means bad input is reported before anything is sent.
  try {
    if (flags.has('--printer')) {
      process.stdout.write(toPrinterPage(data, {
        madeBy: values['--made-by'],
        link: values['--link'],
        finish: values['--finish'],
        paper: values['--paper'],
        ink: values['--ink'],
      }));
    } else if (flags.has('--svg')) process.stdout.write(toSVG(data) + '\n');
    else if (flags.has('--html')) process.stdout.write(toHTML(data));
    else if (!flags.has('--send')) process.stdout.write(toText(data) + '\n');
  } catch (err) {
    fail(err.message);
  }

  if (flags.has('--send')) {
    const address = process.env.TALLY_PRINTER;
    if (!address) fail('send: set TALLY_PRINTER to the printer address (host[:port]) first');
    try {
      await sendBytes(toEscPos(data), address);
      process.stderr.write(`tally: sent to ${address}\n`);
    } catch (err) {
      fail(`send: could not reach the printer at ${address}: ${err.message}`);
    }
  }
}
