import { resolve4, resolveCname } from 'node:dns/promises';

export type RecordType = 'A' | 'CNAME';

export type LookupResult = {
  domain: string;
  type: RecordType;
  values: string[];
  error: string | null;
  elapsedMs: number;
};

export type LookupOptions = {
  types: RecordType[];
  timeoutMs?: number;
};

const LABEL_PATTERN = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;

export function normalizeDomain(input: string): string | null {
  const trimmed = input.trim().toLowerCase();
  if (trimmed.length === 0) {
    return null;
  }
  const domain = trimmed.endsWith('.') ? trimmed.slice(0, -1) : trimmed;
  if (domain.length === 0 || domain.length > 253) {
    return null;
  }
  const labels = domain.split('.');
  if (labels.length < 2) {
    return null;
  }
  for (const label of labels) {
    if (!LABEL_PATTERN.test(label)) {
      return null;
    }
  }
  return domain;
}

export function parseRecordTypes(raw: string): RecordType[] {
  const types = new Set<RecordType>();
  for (const part of raw.split(',')) {
    const value = part.trim().toUpperCase();
    if (value !== 'A' && value !== 'CNAME') {
      throw new Error(`unsupported record type: ${part.trim() || '(empty)'}`);
    }
    types.add(value);
  }
  if (types.size === 0) {
    throw new Error('at least one record type is required');
  }
  return [...types];
}

async function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  if (timeoutMs <= 0) {
    return promise;
  }
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`lookup timed out after ${timeoutMs}ms`)), timeoutMs);
  });
  try {
    return await Promise.race([promise, timeout]);
  } finally {
    if (timer !== undefined) {
      clearTimeout(timer);
    }
  }
}

export async function resolveOne(
  domain: string,
  type: RecordType,
  timeoutMs = 2000,
): Promise<LookupResult> {
  const started = Date.now();
  try {
    const values = type === 'A'
      ? await withTimeout(resolve4(domain), timeoutMs)
      : await withTimeout(resolveCname(domain), timeoutMs);
    return {
      domain,
      type,
      values,
      error: null,
      elapsedMs: Date.now() - started,
    };
  } catch (error) {
    return {
      domain,
      type,
      values: [],
      error: error instanceof Error ? error.message : String(error),
      elapsedMs: Date.now() - started,
    };
  }
}

export async function* resolveDomains(
  domains: string[],
  options: LookupOptions,
): AsyncGenerator<LookupResult> {
  const timeoutMs = options.timeoutMs ?? 2000;
  for (const domain of domains) {
    for (const type of options.types) {
      yield await resolveOne(domain, type, timeoutMs);
    }
  }
}
