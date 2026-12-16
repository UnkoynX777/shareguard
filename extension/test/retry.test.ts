import { describe, expect, it } from "vitest";
import { retryWithin } from "../src/shared/retry";

function clock() {
  let time = 0;
  return {
    now: () => time,
    sleep: (ms: number) => {
      time += ms;
      return Promise.resolve();
    },
  };
}

describe("retry within a budget", () => {
  it("succeeds once an attempt works, after backing off", async () => {
    const time = clock();
    let attempts = 0;
    const ok = await retryWithin(
      () => {
        attempts += 1;
        return attempts < 3 ? Promise.reject(new Error("down")) : Promise.resolve();
      },
      { ...time, delays: [0, 100, 250], budgetMs: 5000 },
    );
    expect(ok).toBe(true);
    expect(attempts).toBe(3);
    expect(time.now()).toBe(350);
  });

  it("gives up when the next wait would pass the budget", async () => {
    const time = clock();
    let attempts = 0;
    const ok = await retryWithin(
      () => {
        attempts += 1;
        return Promise.reject(new Error("down"));
      },
      { ...time, delays: [0, 1000], budgetMs: 2500 },
    );
    expect(ok).toBe(false);
    expect(attempts).toBe(3);
  });

  it("stops when cancelled", async () => {
    const time = clock();
    let cancelled = false;
    const ok = await retryWithin(
      () => {
        cancelled = true;
        return Promise.reject(new Error("down"));
      },
      { ...time, delays: [0, 100], budgetMs: 5000, cancelled: () => cancelled },
    );
    expect(ok).toBe(false);
  });

  it("bounds a hanging attempt by the remaining budget", async () => {
    const ok = await retryWithin(() => new Promise<void>(() => undefined), { delays: [0], budgetMs: 30 });
    expect(ok).toBe(false);
  });
});
