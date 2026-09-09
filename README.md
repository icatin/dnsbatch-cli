# dnsbatch-cli

A small batch resolver for lists of domain names. It resolves A and CNAME records through Node's `dns/promises` module and writes one row per lookup, which keeps downstream diffing and archival simple.

## Motivation

Manual `dig` loops are awkward to compare across runs. This tool reads a text file, normalizes entries, and produces stable CSV. JSONL is available when another process wants to consume records without parsing CSV.

## Behavior

- Domains are lowercased, trailing dots are removed, and duplicates are dropped while preserving first-seen order.
- Blank lines and `#` comment lines are ignored.
- A and CNAME queries run separately, so one domain may produce two output rows.
- Lookup failures are data, not fatal errors: the row includes the error text and an empty `values` field.
- `--timeout` bounds each DNS request; `0` disables the wrapper and relies on the system resolver.
- CSV values are joined with `;` inside a single field and quoted when needed.

## Usage

```sh
node --experimental-strip-types src/cli.ts domains.txt --types A,CNAME --format csv
```

Input:

```text
# domains.txt
alpha.test
Beta.Test.
alpha.test
```

Output shape:

```csv
domain,type,values,error,elapsed_ms
alpha.test,A,192.0.2.1,,12
alpha.test,CNAME,,ENODATA,9
```

For stream-oriented consumers:

```sh
node --experimental-strip-types src/cli.ts domains.txt --format jsonl
```

## Caveats

- This is a resolver front end, not a DNS cache; repeated runs repeat queries.
- There is no retry policy beyond the system resolver's own behavior.
- Results reflect the resolver configuration of the host that runs the command.
- Very large lists run sequentially to keep output order deterministic.

## Tests

```sh
npm test
npm run check
```
