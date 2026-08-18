import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeDomain, parseRecordTypes, resolveDomains } from '../src/dns.ts';

test('normalizes domains', () => {
  assert.equal(normalizeDomain('  Alpha.Test. '), 'alpha.test');
  assert.equal(normalizeDomain('sub.alpha.test'), 'sub.alpha.test');
});

test('rejects invalid domains', () => {
  assert.equal(normalizeDomain(''), null);
  assert.equal(normalizeDomain('localhost'), null);
  assert.equal(normalizeDomain('-bad.test'), null);
  assert.equal(normalizeDomain('bad..test'), null);
  assert.equal(normalizeDomain('bad_test.test'), null);
});

test('parses record types', () => {
  assert.deepEqual(parseRecordTypes('A,CNAME'), ['A', 'CNAME']);
  assert.deepEqual(parseRecordTypes('cname, a, CNAME'), ['CNAME', 'A']);
  assert.throws(() => parseRecordTypes('MX'), /unsupported record type/);
});

test('empty type list yields no results', async () => {
  const results = [];
  for await (const result of resolveDomains(['alpha.test'], { types: [] })) {
    results.push(result);
  }
  assert.deepEqual(results, []);
});
