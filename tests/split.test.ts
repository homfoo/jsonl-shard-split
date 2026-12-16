import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { shardName, splitJsonl } from '../src/split.ts';

function makeDir(): string {
  return mkdtempSync(path.join(tmpdir(), 'jsplit-'));
}

test('splits records into ordered shards and writes a manifest', async () => {
  const dir = makeDir();
  const input = path.join(dir, 'hosts.jsonl');
  const records = [
    '{"host":"bastion","user":"ops"}',
    '{"host":"db-1","user":"deploy"}',
    '{"host":"db-2","user":"deploy"}',
    '{"host":"cache-1","user":"svc"}',
    '{"host":"cache-2","user":"svc"}',
    '{"host":"build-1","user":"ci"}',
  ];
  writeFileSync(input, `${records.join('\n')}\n`, 'utf8');
  try {
    const result = await splitJsonl(input, { shards: 3, outDir: path.join(dir, 'parts'), prefix: 'hosts' });
    assert.equal(result.shards.length, 3);
    assert.equal(result.totalLines, 6);
    assert.ok(result.manifestPath);
    const seen: string[] = [];
    for (const shard of result.shards) {
      const text = readFileSync(shard.path, 'utf8');
      const lines = text.trimEnd().split('\n').filter(Boolean);
      assert.equal(lines.length, shard.lines);
      for (const line of lines) {
        seen.push(JSON.parse(line).host);
      }
    }
    assert.deepEqual(seen, ['bastion', 'db-1', 'db-2', 'cache-1', 'cache-2', 'build-1']);
    const manifest = JSON.parse(readFileSync(result.manifestPath, 'utf8'));
    assert.equal(manifest.totalLines, 6);
    assert.equal(manifest.shards.length, 3);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('empty input creates one empty shard', async () => {
  const dir = makeDir();
  const input = path.join(dir, 'empty.jsonl');
  writeFileSync(input, '', 'utf8');
  try {
    const result = await splitJsonl(input, { shards: 4, outDir: path.join(dir, 'parts') });
    assert.equal(result.shards.length, 1);
    assert.equal(result.shards[0].lines, 0);
    assert.equal(readFileSync(result.shards[0].path, 'utf8'), '');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('rejects invalid shard counts', async () => {
  const dir = makeDir();
  const input = path.join(dir, 'one.jsonl');
  writeFileSync(input, '{"host":"a"}\n', 'utf8');
  try {
    await assert.rejects(() => splitJsonl(input, { shards: 0, outDir: path.join(dir, 'parts') }), /positive integer/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('pads shard names from the requested count', () => {
  assert.equal(shardName('hosts', 0, 4), 'hosts-00.jsonl');
  assert.equal(shardName('hosts', 3, 4), 'hosts-03.jsonl');
  assert.equal(shardName('hosts', 9, 12), 'hosts-09.jsonl');
});
