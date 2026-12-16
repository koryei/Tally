import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { receiptSteps } from '../src/printer-build.js';

const sentence = 'Fixed the login redirect so it keeps the page you were on after signing in';
const name = 'Extra large oat milk flat white with cinnamon';

test('long lines wrap instead of shrinking, and nothing is lost', () => {
  const body = receiptSteps({ title: 'x', body: sentence }).filter((s) => s[0] === 'text').map((s) => s[1]);
  assert.ok(body.length > 1 && body.every((line) => line.length <= 28), body.join('|'));
  assert.equal(body.join(' '), sentence);
  const steps = receiptSteps({ title: 'x', items: [{ name, price: 4.5 }] }).filter((s) => s[0] === 'text' || s[0] === 'item');
  assert.equal(steps.at(-1)[0], 'item');
  assert.equal(steps.at(-1)[2], '$4.50');
  assert.ok(steps.at(-1)[1].length <= 28 - '$4.50'.length - 3);
  assert.equal(steps.map((s) => s[1]).join(' '), name);
  const long = receiptSteps({ title: 'x', body: 'y'.repeat(60), footer: sentence });
  assert.ok(long.filter((s) => s[0] === 'text' || s[0] === 'sub').every((s) => s[1].length <= 28));
});

const server = fileURLToPath(new URL('../mcp/server.js', import.meta.url));
function call(args) {
  const out = mkdtempSync(join(tmpdir(), 'tally-fix-'));
  return new Promise((resolve) => {
    const child = spawn('node', [server], { env: { PATH: process.env.PATH, TALLY_OUT: out } });
    let text = '';
    child.stdout.on('data', (d) => (text += d));
    child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'print_receipt', arguments: args } }) + '\n');
    setTimeout(() => {
      child.kill();
      resolve({ text: JSON.parse(text.trim()).result.content[0].text, page: readFileSync(join(out, readdirSync(out)[0]), 'utf8') });
    }, 1200);
  });
}

test('the signature prints once on the printer page, and also on paper', async () => {
  const usage = [{ label: 'Output', tokens: 1500000, cost: 1 }];
  const printer = await call({ title: 'Run', usage, style: 'printer', madeBy: 'Sam' });
  assert.match(printer.text, /Made with love by Sam/);
  const data = JSON.parse(printer.page.match(/id="receipt">([\s\S]*?)<\/script>/)[1]);
  assert.equal(data.steps.filter((s) => s[0] === 'made').length, 1);
  assert.ok(!data.steps.some((s) => s[0] === 'sub' && /made with love/i.test(s[1])));
  const paper = await call({ title: 'Note', body: 'done', madeBy: 'Sam' });
  assert.match(paper.text, /Made with love by Sam/);
  assert.match(paper.page, /Made with love by Sam/);
});
