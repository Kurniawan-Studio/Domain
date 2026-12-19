import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { GlobalRegistrator } from '@happy-dom/global-registrator';

/**
 * Boots the real application inside happy-dom and types into the editor,
 * then waits for the real autosave + preview debounce chain to land.
 * This is the "user edits code, preview must change" flow end to end.
 */
describe('app end to end', () => {
  beforeAll(() => {
    GlobalRegistrator.register();
    document.body.innerHTML = '<div id="app"></div>';
  });

  afterAll(() => {
    GlobalRegistrator.unregister();
  });

  async function waitFor(check: () => boolean, timeoutMs = 4000): Promise<void> {
    const started = Date.now();
    while (Date.now() - started < timeoutMs) {
      if (check()) {
        return;
      }
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    throw new Error('Timed out waiting for condition');
  }

  it('typing in the editor updates the preview frame', async () => {
    const { startApp } = await import('../src/app');
    const root = document.querySelector<HTMLElement>('#app');
    startApp(root!);

    const textarea = document.querySelector<HTMLTextAreaElement>('textarea[data-code-input]');
    expect(textarea).not.toBeNull();

    // Store finishes loading the starter project.
    await waitFor(() => Boolean(textarea!.value.length > 0 && !textarea!.disabled));
    expect(textarea!.value).toContain('<html');

    textarea!.value = '<body><p>MARKER-XYZ</p></body>';
    textarea!.dispatchEvent(new Event('input', { bubbles: true }));

    // 300 ms autosave + 120 ms preview debounce + margin.
    await new Promise((resolve) => setTimeout(resolve, 2000));

    const frame = document.querySelector<HTMLIFrameElement>('iframe[data-preview-frame]');
    const rendered = frame?.getAttribute('srcdoc') ?? String((frame as unknown as { srcdoc?: string })?.srcdoc ?? '');
    expect(rendered).toContain('MARKER-XYZ');
  }, 15_000);

  it('a finished shortcut expands when Enter is pressed', async () => {
    document.body.innerHTML = '<div id="app"></div>';
    const { startApp } = await import('../src/app');
    startApp(document.querySelector<HTMLElement>('#app')!);

    const textarea = document.querySelector<HTMLTextAreaElement>('textarea[data-code-input]');
    await waitFor(() => Boolean(textarea!.value.length > 0 && !textarea!.disabled));

    // happy-dom has no layout engine, so hand the caret measurement a width.
    Object.defineProperty(textarea!, 'clientWidth', { value: 480, configurable: true });

    textarea!.value = '!';
    textarea!.dispatchEvent(new Event('input', { bubbles: true }));

    const popup = document.querySelector<HTMLElement>('.suggest');
    expect(popup).not.toBeNull();
    expect(popup!.hidden).toBe(false);
    expect(popup!.querySelectorAll('li').length).toBeGreaterThan(0);

    textarea!.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }),
    );

    expect(textarea!.value.startsWith('<!doctype html>')).toBe(true);
    expect(popup!.hidden).toBe(true);
  }, 15_000);
});
