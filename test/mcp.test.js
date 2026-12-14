import { fileURLToPath } from 'node:url';
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import net from 'node:net';

const root = fileURLToPath(new URL('..', import.meta.url));
const server = join(root, 'mcp/server.js');
const dir = mkdtempSync(join(tmpdir(), 'tally-mcp-'));

// Start the server, write the messages, and collect the JSON replies it makes
// before the timeout.
function talk(messages, env = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn('node', [server], { env: { PATH: process.env.PATH, TALLY_OUT: join(dir, 'out'), ...env } });
    let out = '';
    child.stdout.on('data', (d) => (out += d));
    child.on('error', reject);
    child.stdin.write(messages.map((m) => (typeof m === 'string' ? m : JSON.stringify({ jsonrpc: '2.0', ...m }))).join('\n') + '\n');
    setTimeout(() => {
      child.kill();
      resolve(out.trim().split('\n').filter(Boolean).map((l) => JSON.parse(l)));
    }, 1500);
  });
}

test('initialize, list and call the tool', async () => {
  const replies = await talk([
    { id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {} } },
    { method: 'notifications/initialized' },
    { id: 2, method: 'ping' },
    { id: 3, method: 'tools/list' },
    { id: 4, method: 'tools/call', params: { name: 'print_receipt', arguments: { title: 'Agent run', items: [{ name: 'Tests', qty: 3 }] } } },
  ]);
  const by = Object.fromEntries(replies.map((r) => [r.id, r]));
  assert.equal(replies.length, 4);
  assert.equal(by[1].result.protocolVersion, '2025-06-18');
  assert.deepEqual(by[1].result.capabilities, { tools: {} });
  assert.equal(by[1].result.serverInfo.name, 'tally');
  assert.ok(by[2].result);
  assert.equal(by[3].result.tools.length, 1);
  assert.equal(by[3].result.tools[0].name, 'print_receipt');
  assert.match(by[4].result.content[0].text, /Agent run/);
  assert.match(by[4].result.content[0].text, /\.html/);
  assert.ok(readdirSync(join(dir, 'out')).some((f) => f.endsWith('.html')));
});

test('bad input, unknown methods and bad JSON', async () => {
  const replies = await talk([
    { id: 1, method: 'tools/call', params: { name: 'print_receipt', arguments: { title: 'x', width: 5 } } },
    { id: 2, method: 'nope' },
    'this is not json',
  ]);
  const by = Object.fromEntries(replies.map((r) => [r.id, r]));
  assert.equal(by[1].result.isError, true);
  assert.match(by[1].result.content[0].text, /width/);
  assert.equal(by[2].error.code, -32601);
  assert.equal(by.null.error.code, -32700);
});

test('send without TALLY_PRINTER asks the person to set it', async () => {
  const replies = await talk([
    { id: 1, method: 'tools/call', params: { name: 'print_receipt', arguments: { title: 'x', send: true, printer: '10.0.0.1' } } },
  ]);
  assert.match(replies[0].result.content[0].text, /TALLY_PRINTER/);
});

test('send goes to the printer the person set', async () => {
  const chunks = [];
  const printer = net.createServer((s) => s.on('data', (d) => chunks.push(d)));
  await new Promise((r) => printer.listen(0, '127.0.0.1', r));
  try {
    const replies = await talk(
      [{ id: 1, method: 'tools/call', params: { name: 'print_receipt', arguments: { title: 'Send me', send: true } } }],
      { TALLY_PRINTER: `127.0.0.1:${printer.address().port}` },
    );
    assert.match(replies[0].result.content[0].text, /Sent to the printer/);
  } finally {
    printer.close();
  }
  assert.deepEqual([...Buffer.concat(chunks).subarray(0, 2)], [0x1b, 0x40]);
});
