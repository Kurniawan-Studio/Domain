import { afterEach, describe, expect, it, vi } from 'vitest';

/**
 * Failure modes for on-device settings: corrupted JSON, blocked storage
 * (private browsing / quota), and invalid patch values must never crash the
 * app or leave it in an impossible state.
 */
function stubDocument(): void {
  vi.stubGlobal('document', {
    documentElement: {
      dataset: {} as Record<string, string>,
      style: { setProperty: () => undefined },
    },
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

describe('settings failure handling', () => {
  it('falls back to defaults when stored JSON is corrupted', async () => {
    stubDocument();
    vi.stubGlobal('localStorage', {
      getItem: () => '{bukan json sama sekali',
      setItem: () => undefined,
    });
    vi.resetModules();

    const mod = await import('../src/features/settings/settings');
    expect(mod.getSettings()).toEqual(mod.DEFAULT_SETTINGS);
  });

  it('falls back to defaults when storage throws, and updates still apply', async () => {
    stubDocument();
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new Error('storage blocked');
      },
      setItem: () => {
        throw new Error('quota exceeded');
      },
    });
    vi.resetModules();

    const mod = await import('../src/features/settings/settings');
    expect(mod.getSettings()).toEqual(mod.DEFAULT_SETTINGS);
    expect(() => mod.updateSettings({ fontSize: 16 })).not.toThrow();
    expect(mod.getSettings().fontSize).toBe(16);
  });

  it('normalizes invalid patch values back to safe defaults', async () => {
    stubDocument();
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => undefined,
    });
    vi.resetModules();

    const mod = await import('../src/features/settings/settings');
    mod.updateSettings({
      fontSize: 999 as never,
      theme: 'neon' as never,
      wordWrap: 'yes' as never,
    });
    expect(mod.getSettings()).toEqual(mod.DEFAULT_SETTINGS);
  });
});
