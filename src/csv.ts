import type { LookupResult } from './dns.ts';

const QUOTE = String.fromCharCode(34);
const NEWLINE = String.fromCharCode(10);
const CARRIAGE = String.fromCharCode(13);

export function csvEscape(value: string): string {
  if (!value.includes(QUOTE) && !value.includes(',') && !value.includes(NEWLINE) && !value.includes(CARRIAGE)) {
    return value;
  }
  return QUOTE + value.replaceAll(QUOTE, QUOTE + QUOTE) + QUOTE;
}

export function csvHeader(): string {
  return 'domain,type,values,error,elapsed_ms';
}

export function toCsvRow(result: LookupResult): string {
  const values = result.values.join(';');
  return [
    result.domain,
    result.type,
    values,
    result.error ?? '',
    String(result.elapsedMs),
  ].map(csvEscape).join(',');
}

export function toJsonl(result: LookupResult): string {
  return JSON.stringify({
    domain: result.domain,
    type: result.type,
    values: result.values,
    error: result.error,
    elapsed_ms: result.elapsedMs,
  });
}
