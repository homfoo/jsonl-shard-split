import { parseArgs } from 'node:util';
import { pathToFileURL } from 'node:url';
import { splitJsonl } from './split.ts';

const usage = `Usage: jsplit <input.jsonl> --shards <n> --out <dir> [options]

Options:
  -s, --shards <n>   number of output shards (default: 4)
  -o, --out <dir>    output directory (default: parts)
      --prefix <s>   output filename prefix
      --no-manifest  skip manifest.json
  -h, --help         show this help
`;

export async function main(argv: string[] = process.argv.slice(2)): Promise<number> {
  const parsed = parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      shards: { type: 'string', short: 's', default: '4' },
      out: { type: 'string', short: 'o', default: 'parts' },
      prefix: { type: 'string' },
      'no-manifest': { type: 'boolean' },
      help: { type: 'boolean', short: 'h' },
    },
  });
  if (parsed.values.help) {
    process.stdout.write(usage);
    return 0;
  }
  const inputPath = parsed.positionals[0];
  if (!inputPath) {
    process.stderr.write('missing input file\n\n' + usage);
    return 2;
  }
  const shards = Number(parsed.values.shards);
  if (!Number.isInteger(shards) || shards < 1) {
    process.stderr.write('--shards must be a positive integer\n');
    return 2;
  }
  try {
    const result = await splitJsonl(inputPath, {
      shards,
      outDir: parsed.values.out,
      prefix: parsed.values.prefix,
      manifest: !parsed.values['no-manifest'],
    });
    process.stdout.write(`wrote ${result.shards.length} shard(s) from ${result.totalLines} line(s)\n`);
    if (result.manifestPath) {
      process.stdout.write(`manifest: ${result.manifestPath}\n`);
    }
    return 0;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    process.stderr.write(`jsplit: ${message}\n`);
    return 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = await main();
}
