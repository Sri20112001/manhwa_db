/**
 * Tracks whether the PornhwaDB API is answering. A couple of failed requests
 * in a row (no response, or a 5xx gateway error) mark it unreachable so the
 * app can say "the site is down" instead of showing scattered errors. Any
 * successful response clears it.
 */
export type ApiReachability = 'ok' | 'unreachable';

const FAILURES_BEFORE_DOWN = 2;

let failures = 0;
let status: ApiReachability = 'ok';
const listeners = new Set<(status: ApiReachability) => void>();

function setStatus(next: ApiReachability): void {
  if (next === status) return;
  status = next;
  for (const listener of listeners) listener(status);
}

export function reportApiSuccess(): void {
  failures = 0;
  setStatus('ok');
}

export function reportApiFailure(): void {
  failures += 1;
  if (failures >= FAILURES_BEFORE_DOWN) setStatus('unreachable');
}

export function getApiReachability(): ApiReachability {
  return status;
}

export function subscribeApiReachability(listener: (status: ApiReachability) => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Whether an HTTP status means the server itself is down or overloaded. */
export function isServerDownStatus(httpStatus: number | undefined): boolean {
  return httpStatus === 502 || httpStatus === 503 || httpStatus === 504 || httpStatus === 520 || httpStatus === 521 || httpStatus === 522 || httpStatus === 523 || httpStatus === 524;
}

/** Test helper. */
export function resetApiReachability(): void {
  failures = 0;
  status = 'ok';
}
