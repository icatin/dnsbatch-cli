import { readFile } from 'node:fs/promises';
import { normalizeDomain, parseRecordTypes, resolveDomains } from './dns.ts';
import type { RecordType } from './dns.ts';
import { csvHeader, toCsvRow, toJsonl } from './csv.ts';

export type OutputFormat = 'csv' | 'jsonl';

export type CliOptions = {
  file: string;
  types: RecordType[];
  timeoutMs: number;
  format: OutputFormat;
  help: boolean;
};

const DEFAULT_TIMEOUT_MS = 2000;
const NEWLINE = String.fromCharCode(10);

export function parseArgs(argv: string[]): CliOptions {
  const options: CliOptions = {
    file: '',
    types: ['A', 'CNAME'],
    timeoutMs: DEFAULT_TIMEOUT_MS,
    format: 'csv',
    help: false,
  };
  const positional: string[] = [];
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === '--help' || arg === '-h') {
      options.help = true;
    } else if (arg === '--types') {
      const value = argv[index + 1];
      if (value === undefined) {
        throw new Error('--types requires a value');
      }
      options.types = parseRecordTypes(value);
      index += 1;
    } else if (arg === '--timeout') {
      const value = argv[index + 1];
      if (value === undefined) {
        throw new Error('--timeout requires a value');
      }
      const timeoutMs = Number.parseInt(value, 10);
      if (!Number.isInteger(timeoutMs) || timeoutMs < 0) {
        throw new Error('--timeout must be a non-negative integer');
      }
      options.timeoutMs = timeoutMs;
      index += 1;
    } else if (arg === '--format') {
      const value = argv[index + 1];
      if (value !== 'csv' && value !== 'jsonl') {
        throw new Error('--format must be csv or jsonl');
      }
      options.format = value;
      index += 1;
    } else if (arg.startsWith('-')) {
      throw new Error(`unknown option: ${arg}`);
    } else {
      positional.push(arg);
    }
  }
  if (positional.length > 1) {
    throw new Error('only one domain file may be provided');
  }
  if (positional.length === 1) {
    options.file = positional[0];
  }
  return options;
}

export function parseDomainList(text: string): string[] {
  const seen = new Set<string>();
  const domains: string[] = [];
  for (const line of text.split(NEWLINE)) {
    const trimmed = line.trim();
    if (trimmed.length === 0 || trimmed.startsWith('#')) {
      continue;
    }
    const domain = normalizeDomain(trimmed);
    if (domain === null || seen.has(domain)) {
      continue;
    }
    seen.add(domain);
    domains.push(domain);
  }
  return domains;
}

export async function main(argv: string[]): Promise<number> {
  let options: CliOptions;
  try {
    options = parseArgs(argv);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    process.stderr.write(`error: ${message}${NEWLINE}`);
    return 2;
  }
  if (options.help) {
    process.stdout.write(`usage: dnsbatch <domains.txt> [--types A,CNAME] [--timeout MS] [--format csv|jsonl]${NEWLINE}`);
    return 0;
  }
  if (options.file.length === 0) {
    process.stderr.write(`error: domain file is required${NEWLINE}`);
    return 2;
  }
  let text: string;
  try {
    text = await readFile(options.file, 'utf8');
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    process.stderr.write(`error: cannot read ${options.file}: ${message}${NEWLINE}`);
    return 1;
  }
  const domains = parseDomainList(text);
  if (domains.length === 0) {
    process.stderr.write(`error: no valid domains found${NEWLINE}`);
    return 1;
  }
  if (options.format === 'csv') {
    process.stdout.write(`${csvHeader()}${NEWLINE}`);
  }
  for await (const result of resolveDomains(domains, {
    types: options.types,
    timeoutMs: options.timeoutMs,
  })) {
    const line = options.format === 'csv' ? toCsvRow(result) : toJsonl(result);
    process.stdout.write(`${line}${NEWLINE}`);
  }
  return 0;
}

if (import.meta.url === 'file://' + process.argv[1]) {
  main(process.argv.slice(2)).then((code) => {
    process.exitCode = code;
  });
}
