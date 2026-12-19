import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mountPreview } from '../src/features/preview/preview-controller';
import { ProjectStore } from '../src/core/project-store';
import { createStarterProject } from '../src/core/starter-project';
import { MemoryProjectRepository } from '../src/data/project-repository';

/** Minimal stand-in for the preview section + iframe (no real DOM needed). */
function createFrameHarness() {
  const frame = {
    srcdoc: '',
    removeAttribute(name: string): void {
      if (name === 'srcdoc') {
        this.srcdoc = '';
      }
    },
  };
  const section = {
    querySelector(selector: string): unknown {
      return selector.includes('iframe') ? frame : null;
    },
  } as unknown as HTMLElement;

  return { frame, section };
}

async function createReadyStore(): Promise<ProjectStore> {
  const store = new ProjectStore(new MemoryProjectRepository(), createStarterProject);
  await store.initialize();
  return store;
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('live preview flow', () => {
  it('renders the starter project after the debounce', async () => {
    const store = await createReadyStore();
    const { frame, section } = createFrameHarness();
    const preview = mountPreview({ section, store });

    expect(frame.srcdoc).toBe('');

    await vi.advanceTimersByTimeAsync(250);

    expect(frame.srcdoc).toContain('<html');
    expect(frame.srcdoc.length).toBeGreaterThan(50);

    preview.destroy();
  });

  it('updates the frame when a file is edited', async () => {
    const store = await createReadyStore();
    const { frame, section } = createFrameHarness();
    const preview = mountPreview({ section, store });

    await vi.advanceTimersByTimeAsync(250);
    const first = frame.srcdoc;
    expect(first).not.toContain('HELLO-EDIT');

    const file = store.getState().project?.files[0];
    await store.updateFile(file!.id, '<body><p>HELLO-EDIT</p></body>');

    await vi.advanceTimersByTimeAsync(250);

    expect(frame.srcdoc).toContain('HELLO-EDIT');

    preview.destroy();
  });

  it('refresh() after an edit shows the edit instead of wiping the frame', async () => {
    const store = await createReadyStore();
    const { frame, section } = createFrameHarness();
    const preview = mountPreview({ section, store });

    await vi.advanceTimersByTimeAsync(250);

    const file = store.getState().project?.files[0];
    await store.updateFile(file!.id, '<body><p>SWITCH-TAB</p></body>');

    // The user taps the Preview tab before the debounce fires.
    preview.refresh();

    expect(frame.srcdoc).toContain('SWITCH-TAB');
    expect(frame.srcdoc).not.toBe('');

    preview.destroy();
  });

  it('refresh() with nothing pending keeps what is already on screen', async () => {
    const store = await createReadyStore();
    const { frame, section } = createFrameHarness();
    const preview = mountPreview({ section, store });

    await vi.advanceTimersByTimeAsync(250);
    const rendered = frame.srcdoc;
    expect(rendered).toContain('<html');

    // Switching tabs with no edit in flight must not blank the preview.
    preview.refresh();

    expect(frame.srcdoc).toBe(rendered);

    preview.destroy();
  });
});
