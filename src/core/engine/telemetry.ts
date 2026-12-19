export interface TimingStat {
  readonly count: number;
  readonly totalMs: number;
  readonly maxMs: number;
  readonly avgMs: number;
}

export interface TelemetrySnapshot {
  readonly counters: Readonly<Record<string, number>>;
  readonly timings: Readonly<Record<string, TimingStat>>;
  readonly listenerErrors: number;
}

/**
 * Local-only instrumentation.
 *
 * Counts and timings are kept in memory for diagnostics and never leave the
 * browser: there is no transport, no queue and no persistence. Values are
 * bounded so a long-lived session cannot grow this structure without limit.
 */
export class Telemetry {
  private readonly counters = new Map<string, number>();
  private readonly timings = new Map<string, { count: number; totalMs: number; maxMs: number }>();
  private readonly maxKeys = 200;

  increment(name: string, by = 1): void {
    if (!this.counters.has(name) && this.counters.size >= this.maxKeys) {
      return;
    }
    this.counters.set(name, (this.counters.get(name) ?? 0) + by);
  }

  recordDuration(name: string, durationMs: number): void {
    const safe = Number.isFinite(durationMs) && durationMs >= 0 ? durationMs : 0;

    if (!this.timings.has(name) && this.timings.size >= this.maxKeys) {
      return;
    }

    const current = this.timings.get(name) ?? { count: 0, totalMs: 0, maxMs: 0 };
    current.count += 1;
    current.totalMs += safe;
    current.maxMs = Math.max(current.maxMs, safe);
    this.timings.set(name, current);
  }

  /** Times a synchronous or asynchronous unit of work. */
  async time<T>(name: string, work: () => T | Promise<T>): Promise<T> {
    const startedAt = performance.now();
    try {
      return await work();
    } finally {
      this.recordDuration(name, performance.now() - startedAt);
    }
  }

  getCounter(name: string): number {
    return this.counters.get(name) ?? 0;
  }

  snapshot(listenerErrors = 0): TelemetrySnapshot {
    const counters: Record<string, number> = {};
    for (const [key, value] of this.counters) {
      counters[key] = value;
    }

    const timings: Record<string, TimingStat> = {};
    for (const [key, value] of this.timings) {
      timings[key] = {
        count: value.count,
        totalMs: value.totalMs,
        maxMs: value.maxMs,
        avgMs: value.count > 0 ? value.totalMs / value.count : 0,
      };
    }

    return { counters, timings, listenerErrors };
  }

  reset(): void {
    this.counters.clear();
    this.timings.clear();
  }
}
