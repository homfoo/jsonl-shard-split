import { createReadStream } from 'node:fs';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';

export type SplitOptions = {
  shards: number;
  outDir: string;
  prefix?: string;
  manifest?: boolean;
};

export type ShardInfo = {
  index: number;
  path: string;
  bytes: number;
  lines: number;
};

export type SplitResult = {
  totalBytes: number;
  totalLines: number;
  targetBytes: number;
  shards: ShardInfo[];
  manifestPath?: string;
};

export function shardName(prefix: string, index: number, shards: number): string {
  const width = Math.max(2, String(Math.max(0, shards - 1)).length);
  return `${prefix}-${String(index).padStart(width, '0')}.jsonl`;
}

export async function splitJsonl(inputPath: string, options: SplitOptions): Promise<SplitResult> {
  if (!Number.isInteger(options.shards) || options.shards < 1) {
    throw new Error('shards must be a positive integer');
  }
  const stat = await fs.stat(inputPath);
  if (!stat.isFile()) {
    throw new Error(`not a file: ${inputPath}`);
  }
  await fs.mkdir(options.outDir, { recursive: true });
  const prefix = options.prefix ?? path.basename(inputPath, path.extname(inputPath));
  const targetBytes = Math.max(1, Math.ceil(stat.size / options.shards));
  const shards: ShardInfo[] = [];
  let buffer: string[] = [];
  let bufferBytes = 0;
  let totalLines = 0;

  const flush = async (): Promise<void> => {
    if (buffer.length === 0 && shards.length > 0) {
      return;
    }
    const index = shards.length;
    const filePath = path.join(options.outDir, shardName(prefix, index, options.shards));
    await fs.writeFile(filePath, buffer.join(''), 'utf8');
    shards.push({ index, path: filePath, bytes: bufferBytes, lines: buffer.length });
    buffer = [];
    bufferBytes = 0;
  };

  const input = createReadStream(inputPath, { encoding: 'utf8' });
  const lines = readline.createInterface({ input, crlfDelay: Infinity });
  for await (const line of lines) {
    const record = `${line}\n`;
    const recordBytes = Buffer.byteLength(record, 'utf8');
    if (buffer.length > 0 && bufferBytes + recordBytes > targetBytes && shards.length < options.shards - 1) {
      await flush();
    }
    buffer.push(record);
    bufferBytes += recordBytes;
    totalLines += 1;
  }
  if (buffer.length > 0 || shards.length === 0) {
    await flush();
  }

  let manifestPath: string | undefined;
  if (options.manifest !== false) {
    manifestPath = path.join(options.outDir, `${prefix}-manifest.json`);
    const manifest = {
      input: inputPath,
      totalBytes: stat.size,
      totalLines,
      targetBytes,
      shards,
    };
    await fs.writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
  }
  return { totalBytes: stat.size, totalLines, targetBytes, shards, manifestPath };
}
