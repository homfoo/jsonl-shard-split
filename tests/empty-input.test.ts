import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { splitJsonl } from '../src/split.ts';

test('empty input still creates a shard and manifest', async () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'jsplit-empty-'));
  const input = path.join(dir, 'empty.jsonl');
  writeFileSync(input, '', 'utf8');
  try {
    const result = await splitJsonl(input, { shards: 3, outDir: path.join(dir, 'parts') });
    assert.equal(result.shards.length, 1);
    assert.equal(result.shards[0].lines, 0);
    assert.equal(readFileSync(result.shards[0].path, 'utf8'), '');
    assert.ok(result.manifestPath);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
