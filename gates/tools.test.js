import { fileURLToPath } from 'node:url';
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn, execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import net from 'node:net';

const root = fileURLToPath(new URL('..', import.meta.url));
const dir = mkdtempSync(join(tmpdir(), 'tally-gate-'));
const file = join(dir, 'r.json');
writeFileSync(file, JSON.stringify({ title: 'Gate Cafe', items: [{ name: 'Tea', price: 2 }] }));

test('command line', () => {
  const cli = join(root, 'bin/tally.js');
  assert.match(execFileSync('node', [cli, file], { encoding: 'utf8' }), /Gate Cafe[\s\S]*Tea/);
  assert.match(execFileSync('node', [cli, file, '--svg'], { encoding: 'utf8' }), /<svg/);
  assert.match(execFileSync('node', [cli, file, '--html'], { encoding: 'utf8' }), /<!doctype html/i);
  writeFileSync(join(dir, 'bad.json'), '{}');
  const bad = spawnSync('node', [cli, join(dir, 'bad.json')], { encoding: 'utf8' });
  assert.notEqual(bad.status, 0); assert.match(bad.stderr, /title/);
});

function talk(env, messages) {
  return new Promise((resolve, reject) => {
    const child = spawn('node', [join(root, 'mcp/server.js')], { env: { PATH: process.env.PATH, TALLY_OUT: join(dir, 'out'), ...env } });
    let out = '';
    child.stdout.on('data', (d) => (out += d));
    child.on('error', reject);
    child.stdin.write(messages.map((m) => (typeof m === 'string' ? m : JSON.stringify({ jsonrpc: '2.0', ...m }))).join('\n') + '\n');
    setTimeout(() => { child.kill(); resolve(out.trim().split('\n').filter(Boolean).map((l) => JSON.parse(l))); }, 1500);
  });
}

test('MCP protocol and tool', async () => {
  const replies = await talk({}, [
    { id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {} } },
    { method: 'notifications/initialized' },
    { id: 2, method: 'tools/list' },
    { id: 3, method: 'tools/call', params: { name: 'print_receipt', arguments: { title: 'Agent run', body: 'all done' } } },
    { id: 4, method: 'tools/call', params: { name: 'print_receipt', arguments: {} } },
    { id: 5, method: 'no/such' },
    'not json',
    { id: 6, method: 'tools/call', params: { name: 'print_receipt', arguments: { title: 'x', send: true, printer: '10.0.0.1' } } },
  ]);
  const by = Object.fromEntries(replies.map((r) => [r.id, r]));
  assert.equal(replies.length, 7);
  assert.equal(by[1].result.protocolVersion, '2025-06-18');
  assert.equal(by[2].result.tools[0].name, 'print_receipt');
  assert.ok(by[2].result.tools[0].inputSchema.required.includes('title'));
  assert.match(by[3].result.content[0].text, /Agent run/);
  assert.equal(by[4].result.isError, true);
  assert.equal(by[5].error.code, -32601);
  assert.equal(by.null.error.code, -32700);
  assert.match(by[6].result.content[0].text, /TALLY_PRINTER/);
  assert.ok(readdirSync(join(dir, 'out')).some((f) => f.endsWith('.html')));
});

test('the printer the person chose receives the bytes', async () => {
  const chunks = [];
  const server = net.createServer((s) => s.on('data', (d) => chunks.push(d)));
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  await talk({ TALLY_PRINTER: `127.0.0.1:${server.address().port}` }, [{ id: 1, method: 'tools/call', params: { name: 'print_receipt', arguments: { title: 'Send me', send: true } } }]);
  server.close();
  assert.deepEqual([...Buffer.concat(chunks).subarray(0, 2)], [0x1b, 0x40]);
});
