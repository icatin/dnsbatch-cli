import test from 'node:test';
import assert from 'node:assert/strict';
import { parseArgs, parseDomainList } from '../src/cli.ts';
import { csvEscape, toCsvRow, toJsonl } from '../src/csv.ts';

const QUOTE = String.fromCharCode(34);
const NEWLINE = String.fromCharCode(10);

test('parses defaults', () => {
  const options = parseArgs(['domains.txt']);
  assert.equal(options.file, 'domains.txt');
  assert.deepEqual(options.types, ['A', 'CNAME']);
  assert.equal(options.timeoutMs, 2000);
  assert.equal(options.format, 'csv');
});

test('parses explicit flags', () => {
  const options = parseArgs(['list.txt', '--types', 'CNAME,A', '--timeout', '500', '--format', 'jsonl']);
  assert.deepEqual(options.types, ['CNAME', 'A']);
  assert.equal(options.timeoutMs, 500);
  assert.equal(options.format, 'jsonl');
});

test('rejects malformed flags', () => {
  assert.throws(() => parseArgs(['--types']), /requires a value/);
  assert.throws(() => parseArgs(['a.txt', '--timeout', '-1']), /non-negative/);
  assert.throws(() => parseArgs(['a.txt', '--format', 'xml']), /csv or jsonl/);
  assert.throws(() => parseArgs(['a.txt', 'b.txt']), /only one/);
});

test('filters and deduplicates domain lists', () => {
  const domains = parseDomainList(['# comment', 'Alpha.Test', '', 'alpha.test.', 'bad_domain', 'beta.test', ''].join(NEWLINE));
  assert.deepEqual(domains, ['alpha.test', 'beta.test']);
});

test('escapes csv fields', () => {
  assert.equal(csvEscape('plain'), 'plain');
  assert.equal(csvEscape('a,b' + QUOTE + 'c'), QUOTE + 'a,b' + QUOTE + QUOTE + 'c' + QUOTE);
  const row = toCsvRow({
    domain: 'alpha.test',
    type: 'A',
    values: ['192.0.2.1', '192.0.2.2'],
    error: null,
    elapsedMs: 12,
  });
  assert.equal(row, 'alpha.test,A,192.0.2.1;192.0.2.2,,12');
});

test('serializes jsonl records', () => {
  const line = toJsonl({
    domain: 'alpha.test',
    type: 'CNAME',
    values: [],
    error: 'ENODATA',
    elapsedMs: 4,
  });
  assert.equal(line, JSON.stringify({
    domain: 'alpha.test',
    type: 'CNAME',
    values: [],
    error: 'ENODATA',
    elapsed_ms: 4,
  }));
});
