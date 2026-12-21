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

  it('settings open, switch the theme and list every shortcut', async () => {
    document.body.innerHTML = '<div id="app"></div>';
    const { startApp } = await import('../src/app');
    startApp(document.querySelector<HTMLElement>('#app')!);

    const textarea = document.querySelector<HTMLTextAreaElement>('textarea[data-code-input]');
    await waitFor(() => Boolean(textarea!.value.length > 0 && !textarea!.disabled));

    expect(document.querySelector('.brand')!.textContent).toContain('Domain');

    // The line-number gutter counts the editor's lines.
    textarea!.value = '<body>\n<p>satu</p>\n<p>dua</p>';
    textarea!.setSelectionRange(0, 0);
    textarea!.dispatchEvent(new Event('input', { bubbles: true }));
    const gutter = document.querySelector<HTMLElement>('[data-line-gutter]')!;
    expect(Number(gutter.textContent!.trim().split('\n').pop())).toBe(3);

    // The path bar names the file that is open.
    const path = document.querySelector<HTMLElement>('[data-editor-path]');
    expect(path!.textContent).toContain('index.html');

    // The learning panel explains the starter HTML without extra setup.
    const learnItems = document.querySelectorAll('[data-learn-list] li');
    expect(learnItems.length).toBeGreaterThan(1);
    expect(document.querySelector('[data-learn-list]')!.textContent).toContain('<body>');

    // The line under the caret gets a short explanation plus a deep one.
    const current = document.querySelector<HTMLElement>('[data-learn-current]');
    expect(current!.textContent).toContain('<body>');
    expect(current!.textContent).toContain('Penjelasan lengkap');

    // Asking a question returns the long explanation for that topic.
    const question = document.querySelector<HTMLInputElement>('[data-learn-question]')!;
    question.value = 'apa itu body?';
    document.querySelector<HTMLFormElement>('[data-learn-ask-form]')!
      .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    expect(document.querySelector('[data-learn-answer]')!.textContent).toContain('wadah semua konten');

    // Quick chips are built from the file's own topics and answer on tap.
    const firstChip = document.querySelector<HTMLButtonElement>('[data-learn-chip]')!;
    expect(firstChip).not.toBeNull();
    const chipTopic = firstChip.dataset.learnChip!;
    firstChip.click();
    expect(document.querySelector('[data-learn-answer]')!.textContent).toContain(chipTopic);

    // Pages are separate now: Home menu opens Belajar, Code returns via menu.
    document.querySelector<HTMLButtonElement>('[data-open-learn]')!.click();
    expect(document.querySelector<HTMLElement>('[data-learn-panel]')!.hidden).toBe(false);
    expect(document.querySelector<HTMLElement>('[data-code-panel]')!.hidden).toBe(true);
    document.querySelector<HTMLButtonElement>('[data-back-home]')!.click();
    expect(document.querySelector<HTMLElement>('[data-home-main]')!.hidden).toBe(false);
    document.querySelector<HTMLButtonElement>('[data-open-code]')!.click();
    expect(document.querySelector<HTMLElement>('[data-code-panel]')!.hidden).toBe(false);

    // The play button opens Preview as its own page (no code visible).
    document.querySelector<HTMLButtonElement>('[data-open-preview]')!.click();
    expect(document.querySelector<HTMLElement>('[data-preview-panel]')!.hidden).toBe(false);
    expect(document.querySelector<HTMLElement>('[data-code-panel]')!.hidden).toBe(true);
    document.querySelector<HTMLButtonElement>('[data-back-code]')!.click();
    expect(document.querySelector<HTMLElement>('[data-code-panel]')!.hidden).toBe(false);

    // Files live on the Code page now: the 📁 drawer lists them.
    document.querySelector<HTMLButtonElement>('[data-toggle-files]')!.click();
    const drawer = document.querySelector<HTMLElement>('[data-files-drawer]')!;
    expect(drawer.hidden).toBe(false);
    expect(drawer.textContent).toContain('index.html');
    expect(drawer.querySelector('[data-new-file]')).not.toBeNull();

    // The tab strip mirrors the open file; ✎ flips read-only on and off.
    expect(document.querySelector('[data-file-tab-name]')!.textContent).toContain('index.html');
    document.querySelector<HTMLButtonElement>('[data-toggle-readonly]')!.click();
    expect(textarea!.readOnly).toBe(true);
    document.querySelector<HTMLButtonElement>('[data-toggle-readonly]')!.click();
    expect(textarea!.readOnly).toBe(false);

    // The Acode-style keybar inserts an indent at the caret.
    const before = textarea!.value.length;
    textarea!.setSelectionRange(0, 0);
    document.querySelector<HTMLButtonElement>('[data-key-action="tab"]')!
      .dispatchEvent(new Event('pointerdown', { bubbles: true, cancelable: true }));
    expect(textarea!.value.length).toBe(before + 2);

    document.querySelector<HTMLButtonElement>('[data-settings]')!.click();

    const dialog = document.querySelector<HTMLDialogElement>('[data-settings-dialog]');
    expect(dialog).not.toBeNull();
    expect(dialog!.hasAttribute('open') || dialog!.open).toBe(true);

    document.querySelector<HTMLButtonElement>('[data-theme-choice="dark"]')!.click();
    expect(document.documentElement.dataset.theme).toBe('dark');

    document.querySelector<HTMLButtonElement>('[data-theme-choice="light"]')!.click();
    expect(document.documentElement.dataset.theme).toBe('light');

    const stored = JSON.parse(
      String(globalThis.localStorage.getItem('ai-code-editor:settings:v1')),
    ) as { theme: string };
    expect(stored.theme).toBe('light');

    // Every language tab fills the cheat sheet.
    document.querySelector<HTMLButtonElement>('[data-language="css"]')!.click();
    const cssRows = document.querySelectorAll('.shortcut-row').length;
    expect(cssRows).toBeGreaterThanOrEqual(100);

    document.querySelector<HTMLButtonElement>('[data-language="js"]')!.click();
    expect(document.querySelectorAll('.shortcut-row').length).toBeGreaterThanOrEqual(120);

    document.querySelector<HTMLButtonElement>('[data-language="svg"]')!.click();
    expect(document.querySelectorAll('.shortcut-row').length).toBeGreaterThanOrEqual(20);

    document.querySelector<HTMLButtonElement>('[data-language="html"]')!.click();
    expect(document.querySelectorAll('.shortcut-row').length).toBeGreaterThanOrEqual(45);
  }, 15_000);

  it('the tab trash button deletes the open file from the Code page', async () => {
    document.body.innerHTML = '<div id="app"></div>';
    const { startApp } = await import('../src/app');
    startApp(document.querySelector<HTMLElement>('#app')!);

    const textarea = document.querySelector<HTMLTextAreaElement>('textarea[data-code-input]');
    await waitFor(() => Boolean(textarea!.value.length > 0 && !textarea!.disabled));

    document.querySelector<HTMLButtonElement>('[data-open-code]')!.click();
    document.querySelector<HTMLButtonElement>('[data-toggle-files]')!.click();
    const drawer = document.querySelector<HTMLElement>('[data-files-drawer]')!;
    expect(drawer.textContent).toContain('index.html');

    document.querySelector<HTMLButtonElement>('[data-delete-tab]')!.click();
    const dialog = document.querySelector<HTMLDialogElement>('[data-delete-dialog]')!;
    expect(dialog.hasAttribute('open') || dialog.open).toBe(true);
    expect(dialog.textContent).toContain('index.html');

    document.querySelector<HTMLButtonElement>('[data-delete-submit]')!.click();

    await waitFor(() => !drawer.textContent!.includes('index.html'));
    expect(drawer.textContent).toContain('styles.css');
    // Still on the Code page with the next file selected, not stranded.
    expect(document.querySelector<HTMLElement>('[data-code-panel]')!.hidden).toBe(false);
  }, 15_000);
});
