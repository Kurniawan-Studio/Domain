import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AutosaveEngine, ValidationError } from '../src/core/engine';

interface Payload {
  value: string;
}

function createHarness(options: { failTimes?: number; onStatusChange?: (s: string) => void } = {}) {
  const written: string[] = [];
  let failures = options.failTimes ?? 0;

  const engine = new AutosaveEngine<Payload>({
    delayMs: 100,
    maxRetries: 3,
    write: async ({ value }) => {
      if (failures > 0) {
        failures -= 1;
        throw new Error('Storage quota exceeded.');
      }
      written.push(value);
    },
    onStatusChange: (status) => options.onStatusChange?.(status),
  });

  return { engine, written };
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('autosave engine', () => {
  it('coalesces a burst of keystrokes into one write of the newest value', async () => {
    const { engine, written } = createHarness();

    engine.schedule({ value: 'a' });
    engine.schedule({ value: 'ab' });
    engine.schedule({ value: 'abc' });

    expect(engine.isBusy).toBe(true);
    expect(written).toEqual([]);

    await vi.advanceTimersByTimeAsync(100);

    expect(written).toEqual(['abc']);
    expect(engine.status).toBe('idle');
    expect(engine.isBusy).toBe(false);
  });

  it('does not write until the delay elapses', async () => {
    const { engine, written } = createHarness();

    engine.schedule({ value: 'a' });
    await vi.advanceTimersByTimeAsync(99);
    expect(written).toEqual([]);

    await vi.advanceTimersByTimeAsync(1);
    expect(written).toEqual(['a']);
  });

  it('retries a transient failure with backoff before giving up', async () => {
    const statuses: string[] = [];
    const { engine, written } = createHarness({
      failTimes: 2,
      onStatusChange: (status) => statuses.push(status),
    });

    engine.schedule({ value: 'a' });
    await vi.advanceTimersByTimeAsync(100);
    expect(written).toEqual([]);

    // Two backoff delays: 150ms then 300ms.
    await vi.advanceTimersByTimeAsync(1_000);

    expect(written).toEqual(['a']);
    expect(statuses).toContain('saving');
    expect(statuses[statuses.length - 1]).toBe('idle');
  });

  it('surfaces a permanent failure as an error state', async () => {
    const statuses: string[] = [];
    const { engine, written } = createHarness({
      failTimes: 99,
      onStatusChange: (status) => statuses.push(status),
    });

    engine.schedule({ value: 'a' });
    await vi.advanceTimersByTimeAsync(10_000);

    expect(written).toEqual([]);
    expect(engine.status).toBe('error');
    expect(statuses).toContain('error');
  });

  it('never retries a validation rejection', async () => {
    let attempts = 0;
    const engine = new AutosaveEngine<Payload>({
      delayMs: 100,
      maxRetries: 5,
      write: async () => {
        attempts += 1;
        throw new ValidationError('content-size', 'This file is too large.');
      },
    });

    engine.schedule({ value: 'a' });
    await vi.advanceTimersByTimeAsync(10_000);

    expect(attempts).toBe(1);
    expect(engine.status).toBe('error');
    engine.dispose();
  });

  it('flushes pending work immediately', async () => {
    const { engine, written } = createHarness();

    engine.schedule({ value: 'a' });
    await engine.flush();

    expect(written).toEqual(['a']);
    expect(engine.status).toBe('idle');
  });

  it('drops pending work on cancel', async () => {
    const { engine, written } = createHarness();

    engine.schedule({ value: 'a' });
    engine.cancel();

    await vi.advanceTimersByTimeAsync(1_000);

    expect(written).toEqual([]);
    expect(engine.status).toBe('idle');
  });

  it('stops accepting work once disposed', async () => {
    const { engine, written } = createHarness();

    engine.dispose();
    engine.schedule({ value: 'a' });
    await vi.advanceTimersByTimeAsync(1_000);

    expect(written).toEqual([]);
  });
});
