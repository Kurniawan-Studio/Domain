import { PROJECT_LIMITS } from './limits';
import { ValidationError } from './validation-pipeline';

export type AutosaveStatus = 'idle' | 'scheduled' | 'saving' | 'error';

export interface AutosaveOptions<T> {
  readonly delayMs?: number;
  readonly maxRetries?: number;
  readonly write: (value: T) => Promise<void>;
  readonly onStatusChange?: (status: AutosaveStatus) => void;
  readonly onSettled?: (value: T, error: unknown | null) => void;
}

/**
 * Debounced, coalescing, self-retrying write scheduler.
 *
 * Keystrokes never hit storage directly: they collapse into a single pending
 * value that is flushed once the user pauses. A failed write is retried with
 * capped exponential backoff before it is finally surfaced, and only the
 * newest value is ever written, so an old payload can never overwrite a newer
 * one.
 */
export class AutosaveEngine<T> {
  private pending: T | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private inFlight: Promise<void> | null = null;
  private attempt = 0;
  private currentStatus: AutosaveStatus = 'idle';
  private disposed = false;

  private readonly delayMs: number;
  private readonly maxRetries: number;

  constructor(private readonly options: AutosaveOptions<T>) {
    this.delayMs = options.delayMs ?? PROJECT_LIMITS.autosaveDelayMs;
    this.maxRetries = options.maxRetries ?? PROJECT_LIMITS.autosaveMaxRetries;
  }

  get status(): AutosaveStatus {
    return this.currentStatus;
  }

  /** True while a timer is armed or a write is running. */
  get isBusy(): boolean {
    return this.timer !== null || this.inFlight !== null;
  }

  get hasPending(): boolean {
    return this.pending !== null;
  }

  schedule(value: T): void {
    if (this.disposed) {
      return;
    }

    this.pending = value;
    this.setStatus('scheduled');
    this.arm();
  }

  /** Flush immediately and resolve once the write settles. */
  async flush(): Promise<void> {
    if (this.timer !== null) {
      clearTimeout(this.timer);
      this.timer = null;
    }

    if (this.inFlight) {
      await this.inFlight;
      if (this.pending !== null) {
        return this.flush();
      }
      return;
    }

    await this.run();
  }

  cancel(): void {
    if (this.timer !== null) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    this.pending = null;
    this.attempt = 0;
    if (this.currentStatus !== 'error') {
      this.setStatus('idle');
    }
  }

  dispose(): void {
    this.cancel();
    this.disposed = true;
  }

  private arm(): void {
    if (this.timer !== null) {
      clearTimeout(this.timer);
    }

    this.timer = setTimeout(() => {
      this.timer = null;
      void this.run().catch(() => {
        // Final failure is already reported through onSettled/onStatusChange.
      });
    }, this.delayMs);
  }

  private async run(): Promise<void> {
    if (this.inFlight || this.pending === null || this.disposed) {
      return;
    }

    const value = this.pending;
    this.pending = null;
    this.setStatus('saving');

    const operation = this.attemptLoop(value);
    this.inFlight = operation;

    try {
      await operation;
    } finally {
      this.inFlight = null;
    }
  }

  private async attemptLoop(value: T): Promise<void> {
    for (;;) {
      try {
        await this.options.write(value);
        this.attempt = 0;
        this.setStatus('idle');
        this.options.onSettled?.(value, null);
        return;
      } catch (error) {
        // A rejected value will never be accepted on a retry, so failing fast
        // avoids hammering storage with a payload that is known to be invalid.
        if (error instanceof ValidationError) {
          this.attempt = 0;
          this.setStatus('error');
          this.options.onSettled?.(value, error);
          throw error;
        }

        this.attempt += 1;

        if (this.attempt > this.maxRetries || this.disposed) {
          this.attempt = 0;
          this.setStatus('error');
          this.options.onSettled?.(value, error);
          throw error;
        }

        await delay(backoffMs(this.attempt));

        // A newer value arrived while backing off; restart with it instead.
        const next = this.pending;
        if (next !== null) {
          this.pending = null;
          return this.attemptLoop(next);
        }
      }
    }
  }

  private setStatus(status: AutosaveStatus): void {
    if (this.currentStatus === status) {
      return;
    }
    this.currentStatus = status;
    this.options.onStatusChange?.(status);
  }
}

function backoffMs(attempt: number): number {
  return Math.min(2_000, 150 * 2 ** (attempt - 1));
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}
