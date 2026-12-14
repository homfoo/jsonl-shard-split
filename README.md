# jsonl-shard-split

`jsplit` splits a JSONL file into byte-balanced shards so parallel workers can read similar amounts of data. It is aimed at inventories such as parsed SSH host blocks, where one large `hosts.jsonl` can be sharded before a fleet check.

## Behavior

- Reads the input line by line and writes complete records only.
- Targets `ceil(total_bytes / shards)` per shard; the last shard may be smaller.
- Names files `prefix-00.jsonl`, `prefix-01.jsonl`, and so on.
- Writes `prefix-manifest.json` with byte and line counts unless `--no-manifest` is set.
- Keeps input order inside each shard and across shard indexes.
- Treats blank lines as records so byte counts stay predictable.

## Usage

```sh
git clone https://github.com/homfoo/jsonl-shard-split.git
cd jsonl-shard-split
node --experimental-strip-types src/cli.ts big.jsonl --shards 4 --out parts/
```

Example input:

```json
{"host":"bastion","user":"ops"}
{"host":"db-1","user":"deploy"}
```

Example output:

```text
wrote 4 shard(s) from 120 line(s)
manifest: parts/big-manifest.json
```

## Edge cases

- `--shards` must be a positive integer; invalid values exit with code 2.
- A missing input file exits with code 1 and prints the OS error.
- An empty input still produces one empty shard and a manifest.
- Very uneven record sizes can leave a shard under target; the splitter never splits a record.

## Tests

```sh
npm test
```
