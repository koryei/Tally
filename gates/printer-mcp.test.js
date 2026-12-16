import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const server = fileURLToPath(new URL('../mcp/server.js', import.meta.url));

function talk(out, messages) {
  return new Promise((resolve, reject) => {
    const child = spawn('node', [server], { env: { PATH: process.env.PATH, TALLY_OUT: out } });
    let text = '';
    child.stdout.on('data', (d) => (text += d));
    child.on('error', reject);
    child.stdin.write(messages.map((m) => JSON.stringify({ jsonrpc: '2.0', ...m })).join('\n') + '\n');
    setTimeout(() => { child.kill(); resolve(text.trim().split('\n').filter(Boolean).map((l) => JSON.parse(l))); }, 1500);
  });
}

test('an agent prints a usage receipt on the 3D printer', async () => {
  const out = mkdtempSync(join(tmpdir(), 'tally-mcp-'));
  const usage = [{ label: 'New input', tokens: 343496164, cost: 34.35 }, { label: 'Cached', tokens: 1011971584, cost: 10.12 }, { label: 'Output', tokens: 12943928, cost: 6.47 }];
  const replies = await talk(out, [
    { id: 1, method: 'tools/list' },
    { id: 2, method: 'tools/call', params: { name: 'print_receipt', arguments: { title: 'Run', usage, style: 'printer', madeBy: 'Sam' } } },
    { id: 3, method: 'tools/call', params: { name: 'print_receipt', arguments: { title: 'x', style: 'hologram' } } },
  ]);
  const by = Object.fromEntries(replies.map((r) => [r.id, r]));
  assert.equal(by[1].result.tools.length, 1);
  for (const key of ['style', 'madeBy', 'link', 'usage']) assert.ok(by[1].result.tools[0].inputSchema.properties[key], key);
  assert.match(by[2].result.content[0].text, /TOTAL\s+\$50\.94/);
  assert.match(by[2].result.content[0].text, /1,368\.4M/);
  assert.equal(by[3].result.isError, true);
  assert.match(by[3].result.content[0].text, /style/);
  const page = readFileSync(join(out, readdirSync(out).find((f) => f.endsWith('.html'))), 'utf8');
  assert.match(page, /id="receipt"/);
  assert.match(page, /"madeBy":"Sam"/);
});
