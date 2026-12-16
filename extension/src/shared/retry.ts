export const RECONNECT_DELAYS_MS: readonly number[] = [0, 100, 250, 500, 1000];
export const RECONNECT_BUDGET_MS = 5000;

export interface RetryOptions {
  delays?: readonly number[];
  budgetMs?: number;
  now?: () => number;
  sleep?: (ms: number) => Promise<void>;
  cancelled?: () => boolean;
}

function defaultSleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function withTimeout<T>(work: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error("attempt timed out"));
    }, ms);
    work.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

export async function retryWithin(attempt: () => Promise<void>, options: RetryOptions = {}): Promise<boolean> {
  const delays = options.delays ?? RECONNECT_DELAYS_MS;
  const budgetMs = options.budgetMs ?? RECONNECT_BUDGET_MS;
  const now = options.now ?? Date.now;
  const sleep = options.sleep ?? defaultSleep;
  const cancelled = options.cancelled ?? (() => false);
  const started = now();
  for (let index = 0; ; index++) {
    const delay = delays[Math.min(index, delays.length - 1)] ?? 0;
    if (now() - started + delay >= budgetMs) return false;
    if (delay > 0) await sleep(delay);
    if (cancelled()) return false;
    const remaining = budgetMs - (now() - started);
    if (remaining <= 0) return false;
    try {
      await withTimeout(attempt(), remaining);
      return true;
    } catch {
      if (cancelled()) return false;
    }
  }
}
