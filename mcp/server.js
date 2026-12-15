// The MCP server: it lets an AI agent print a receipt for a person.
//
// Agents talk to it as JSON-RPC 2.0 messages, one per line, on stdin and
// stdout. Two rules matter here:
//  - stdout carries protocol messages only (logs go to stderr), or the agent
//    would read our chatter as an answer;
//  - the agent can never pick a printer address or a file path. It can ask for
//    a receipt to be sent, but the address comes from TALLY_PRINTER, which the
//    person sets, and the HTML copy always goes to the folder the person chose.

import { mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import net from 'node:net';
import { toText, toHTML, toEscPos } from '../src/receipt.js';
import { usageReceipt } from '../src/usage.js';
import { toPrinterPage } from '../src/printer-page.js';

const SERVER_INFO = { name: 'tally', version: '0.1.0' };
const DEFAULT_PROTOCOL = '2025-06-18';

// How the receipt is shown: flat paper (the default), or the 3D printer page.
const STYLES = ['paper', 'printer'];

// The shape of a receipt, described for the agent. These are ours, not the
// receipt's: they ask for a printer, a style, usage rows and the person's name.
// There is deliberately no address or path here.
const OWN_FIELDS = ['send', 'style', 'usage', 'madeBy', 'link'];

const INPUT_SCHEMA = {
  type: 'object',
  properties: {
    title: { type: 'string', description: 'The heading, e.g. a store or task name. Required.' },
    subtitle: { type: 'string', description: 'A second line under the title.' },
    meta: {
      type: 'array',
      description: 'Small [label, value] lines, like [["Order", "42"]].',
      items: { type: 'array', items: { type: ['string', 'number'] }, minItems: 2, maxItems: 2 },
    },
    date: { type: 'string', description: 'Printed exactly as given.' },
    items: {
      type: 'array',
      description: 'Lines of the receipt: things bought or things done.',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          qty: { type: 'integer', minimum: 1 },
          price: { type: 'number', minimum: 0, description: 'Price of one.' },
          note: { type: 'string' },
        },
        required: ['name'],
      },
    },
    body: { type: 'string', description: 'Free text. New lines are kept, long lines wrap.' },
    totals: {
      type: 'array',
      description: 'Extra [label, amount] lines added to the total, like [["Tax", 0.54]].',
      items: { type: 'array', items: { type: ['string', 'number'] }, minItems: 2, maxItems: 2 },
    },
    total: { type: 'number', description: 'The total. Computed from the prices when left out.' },
    currency: { type: 'string', description: 'ISO code, default USD.' },
    footer: { type: 'string' },
    barcode: { type: 'string', description: 'Printable ASCII text, printed as a Code 128 barcode.' },
    width: { type: 'integer', enum: [32, 42, 48], description: 'Characters per line.' },
    usage: {
      type: 'array',
      description: 'AI usage rows; each becomes an item and they add up to the Tokens line.',
      items: {
        type: 'object',
        properties: {
          label: { type: 'string' },
          tokens: { type: 'number', minimum: 0 },
          cost: { type: 'number', minimum: 0 },
        },
        required: ['label', 'tokens', 'cost'],
      },
    },
    style: { type: 'string', enum: STYLES, description: 'How it is shown: "paper" (default) or "printer", the 3D printer page.' },
    madeBy: { type: 'string', description: 'The person the receipt is from; printed in the footer.' },
    link: { type: 'string', description: 'A web address printed on the printer page.' },
    send: { type: 'boolean', description: 'Also send it to the printer the person configured (TALLY_PRINTER).' },
  },
  required: ['title'],
};

const TOOLS = [{
  name: 'print_receipt',
  description: 'Print a short receipt for the person: what was done, what was bought, what is left. '
    + 'Returns the receipt as text and saves an HTML copy. Usage rows become the items and the Tokens line. '
    + 'Set style to "printer" for the 3D printer page, and send to true to print it on their printer.',
  inputSchema: INPUT_SCHEMA,
}];

// "host" or "host:port"; receipt printers usually listen on port 9100.
function parsePrinter(address) {
  const trimmed = String(address).trim();
  const at = trimmed.lastIndexOf(':');
  if (at > 0 && /^\d+$/.test(trimmed.slice(at + 1))) {
    return { host: trimmed.slice(0, at), port: Number(trimmed.slice(at + 1)) };
  }
  return { host: trimmed, port: 9100 };
}

// Hand the printer its bytes and wait until it has taken them.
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

// Where the HTML copy goes: the person's TALLY_OUT folder, or a tally folder
// in the system temp folder. The agent cannot influence this.
function outFolder() {
  const folder = process.env.TALLY_OUT || join(tmpdir(), 'tally');
  mkdirSync(folder, { recursive: true });
  return folder;
}

let saved = 0;
function saveHTML(html) {
  saved += 1;
  const name = `receipt-${Date.now()}-${saved}.html`;
  const path = join(outFolder(), name);
  writeFileSync(path, html);
  return path;
}

function styleOf(value) {
  if (value === undefined || value === null || value === '') return 'paper';
  if (!STYLES.includes(value)) {
    throw new Error(`style: must be one of ${STYLES.map((s) => `"${s}"`).join(', ')}`);
  }
  return value;
}

// The line that signs a receipt. One spelling for paper and for the page.
const signature = (madeBy) => 'Made with love by ' + madeBy;

// Usage rows are turned into receipt lines by the same helper the library
// uses, so the paper receipt and the printer page agree on every number.
function withUsage(data, usage, madeBy) {
  if (usage === undefined) return data;
  const fromUsage = usageReceipt({ title: data.title, rows: usage, madeBy });
  const merged = {
    ...data,
    meta: [...fromUsage.meta, ...(data.meta || [])],
    items: [...fromUsage.items, ...(data.items || [])],
  };
  if (fromUsage.footer && merged.footer === undefined) merged.footer = fromUsage.footer;
  return merged;
}

// One tool call. Everything wrong with the input becomes an isError result, so
// the agent sees the reason and can fix it.
async function callTool(params) {
  const name = params && params.name;
  if (name !== 'print_receipt') {
    return { content: [{ type: 'text', text: `unknown tool ${JSON.stringify(name)}; try print_receipt` }], isError: true };
  }
  const args = (params && params.arguments) || {};
  // Only the fields a receipt knows are passed on. Anything else an agent
  // sends (a printer address, a path) is dropped, not honoured.
  const data = {};
  for (const key of Object.keys(INPUT_SCHEMA.properties)) {
    if (!OWN_FIELDS.includes(key) && args[key] !== undefined) data[key] = args[key];
  }
  const send = args.send === true;
  const madeBy = args.madeBy === undefined || args.madeBy === null ? '' : String(args.madeBy);
  const link = args.link === undefined || args.link === null ? '' : String(args.link);

  let text;
  let html;
  let bytes;
  try {
    const style = styleOf(args.style);
    const receipt = withUsage(data, args.usage, madeBy);
    // The person's name signs the receipt, unless they wrote their own footer.
    if (madeBy && receipt.footer === undefined) receipt.footer = signature(madeBy);
    text = toText(receipt);
    if (style === 'printer') {
      // The printer page draws the signature as its own "made" step, so the
      // same words must not also appear as a footer line: once is enough.
      const page = { ...receipt };
      if (madeBy && page.footer === signature(madeBy)) delete page.footer;
      html = toPrinterPage(page, { madeBy, link });
    } else {
      html = toHTML(receipt);
    }
    if (send) bytes = toEscPos(receipt);
  } catch (err) {
    return { content: [{ type: 'text', text: err.message }], isError: true };
  }

  const path = saveHTML(html);
  let answer = '```\n' + text + '\n```\n';
  answer += `Saved an HTML copy at ${path}.`;

  if (send) {
    const address = process.env.TALLY_PRINTER;
    if (!address) {
      answer += '\nNot sent: set TALLY_PRINTER (host[:port]) to the printer address first.';
    } else {
      try {
        await sendBytes(bytes, address);
        answer += `\nSent to the printer at ${address}.`;
      } catch (err) {
        answer += `\nNot sent: could not reach the printer at ${address} (${err.message}).`;
      }
    }
  }
  return { content: [{ type: 'text', text: answer }] };
}

// Handle one message and return the reply, or null when nothing should be sent
// back (a notification, or a message that is not a request).
async function handle(message) {
  if (!message || typeof message !== 'object' || Array.isArray(message)) {
    return { jsonrpc: '2.0', id: null, error: { code: -32600, message: 'invalid request' } };
  }
  const { id, method, params } = message;
  const isNotification = id === undefined || id === null;
  const reply = (result) => ({ jsonrpc: '2.0', id: id ?? null, result });
  const error = (code, text) => ({ jsonrpc: '2.0', id: id ?? null, error: { code, message: text } });

  if (typeof method !== 'string') {
    return isNotification ? null : error(-32600, 'invalid request: method must be a string');
  }

  switch (method) {
    case 'initialize': {
      // Echo the version the client asked for: that is how MCP negotiates.
      const protocolVersion = (params && params.protocolVersion) || DEFAULT_PROTOCOL;
      return reply({ protocolVersion, capabilities: { tools: {} }, serverInfo: SERVER_INFO });
    }
    case 'notifications/initialized':
      return null;
    case 'ping':
      return reply({});
    case 'tools/list':
      return reply({ tools: TOOLS });
    case 'tools/call':
      return reply(await callTool(params));
    default:
      return isNotification ? null : error(-32601, `method not found: ${method}`);
  }
}

// Read whole lines from stdin and answer each one in order, so a slow printer
// never mixes up the replies.
export function startServer(input = process.stdin, output = process.stdout) {
  let pending = Promise.resolve();
  let buffer = '';
  input.setEncoding('utf8');
  input.on('data', (chunk) => {
    buffer += chunk;
    let at;
    while ((at = buffer.indexOf('\n')) !== -1) {
      const line = buffer.slice(0, at).trim();
      buffer = buffer.slice(at + 1);
      if (!line) continue;
      pending = pending.then(async () => {
        let message;
        try {
          message = JSON.parse(line);
        } catch {
          output.write(JSON.stringify({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'parse error: not JSON' } }) + '\n');
          return;
        }
        const result = await handle(message);
        if (result) output.write(JSON.stringify(result) + '\n');
      });
    }
  });
}

// Running the file directly (node mcp/server.js) starts the server; importing
// it (from bin/tally.js) only gets the function.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  startServer();
}
