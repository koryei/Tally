import { fileURLToPath } from 'node:url';
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import net from 'node:net';

const root = fileURLToPath(new URL('..', import.meta.url));
const cli = join(root, 'bin/tally.js');
const dir = mkdtempSync(join(tmpdir(), 'tally-cli-'));
const file = join(dir, 'r.json');
writeFileSync(file, JSON.stringify({ title: 'Cli Cafe', items: [{ name: 'Bun', qty: 2, price: 1.5 }] }));

test('prints the receipt as text', () => {
  const out = execFileSync('node', [cli, file], { encoding: 'utf8' });
  assert.match(out, /Cli Cafe/);
  assert.match(out, /Bun/);
  assert.match(out, /3\.00/);
});

test('prints svg and html', () => {
  assert.match(execFileSync('node', [cli, file, '--svg'], { encoding: 'utf8' }), /^<svg/);
  assert.match(execFileSync('node', [cli, file, '--html'], { encoding: 'utf8' }), /<!doctype html>/i);
});

test('bad input exits non-zero with the field name', () => {
  const bad = join(dir, 'bad.json');
  writeFileSync(bad, JSON.stringify({ title: 'x', width: 10 }));
  const run = spawnSync('node', [cli, bad], { encoding: 'utf8' });
  assert.notEqual(run.status, 0);
  assert.match(run.stderr, /width/);
});

test('a missing file exits non-zero', () => {
  const run = spawnSync('node', [cli, join(dir, 'nope.json')], { encoding: 'utf8' });
  assert.notEqual(run.status, 0);
  assert.match(run.stderr, /nope\.json/);
});

test('--send without TALLY_PRINTER says to set it', () => {
  const run = spawnSync('node', [cli, file, '--send'], { encoding: 'utf8', env: { PATH: process.env.PATH } });
  assert.notEqual(run.status, 0);
  assert.match(run.stderr, /TALLY_PRINTER/);
});

test('--send sends ESC/POS bytes to the printer from TALLY_PRINTER', async () => {
  const chunks = [];
  const printer = net.createServer((s) => s.on('data', (d) => chunks.push(d)));
  await new Promise((r) => printer.listen(0, '127.0.0.1', r));
  const address = `127.0.0.1:${printer.address().port}`;
  // Spawned, not run with execFileSync: the printer lives in this process, so
  // blocking the event loop would stop it from ever answering.
  const code = await new Promise((resolve, reject) => {
    const child = spawn('node', [cli, file, '--send'], { env: { PATH: process.env.PATH, TALLY_PRINTER: address } });
    child.on('error', reject);
    child.on('close', resolve);
  });
  printer.close();
  assert.equal(code, 0);
  const bytes = Buffer.concat(chunks);
  assert.deepEqual([...bytes.subarray(0, 2)], [0x1b, 0x40]);
  assert.deepEqual([...bytes.subarray(-3)], [0x1d, 0x56, 0x00]);
});
