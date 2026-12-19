import {
  AutosaveEngine,
  PROJECT_LIMITS,
  ValidationError,
  type AutosaveStatus,
} from '../../core/engine';
import { getFileExtension } from '../../core/path-utils';
import type { ProjectStore } from '../../core/project-store';
import { requireElement, setText } from '../../ui/dom';

interface CodeEditorOptions {
  section: HTMLElement;
  store: ProjectStore;
}

export interface CodeEditorController {
  focus(): void;
  destroy(): void;
}

interface PendingWrite {
  fileId: string;
  content: string;
}

/**
 * Plain-text editor with hidden write scheduling.
 *
 * Keystrokes only touch the textarea: persistence is debounced by the
 * autosave engine, typing bursts collapse into a single undo step inside the
 * store, and pending work is flushed whenever the tab is hidden so a
 * backgrounded mobile tab cannot strand unsaved text.
 */
export function mountCodeEditor({ section, store }: CodeEditorOptions): CodeEditorController {
  const textarea = requireElement<HTMLTextAreaElement>(section, 'textarea[data-code-input]');
  const statusLine = requireElement<HTMLElement>(section, '[data-editor-status]');
  const countLine = requireElement<HTMLElement>(section, '[data-char-count]');

  let activeFileId: string | null = null;
  let status: AutosaveStatus = 'idle';
  let failureMessage: string | null = null;

  const autosave = new AutosaveEngine<PendingWrite>({
    delayMs: PROJECT_LIMITS.autosaveDelayMs,
    write: async ({ fileId, content }) => {
      await store.updateFile(fileId, content);
    },
    onStatusChange: (next) => {
      status = next;
      if (next !== 'error') {
        failureMessage = null;
      }
      paintStatus();
    },
    onSettled: (_value, error) => {
      if (error) {
        // Validation rejections never reach storage, so say so precisely.
        failureMessage = error instanceof ValidationError ? error.message : 'Could not save.';
        paintStatus();
      }
    },
  });

  function paintStatus(): void {
    if (status === 'error') {
      setText(statusLine, failureMessage ?? 'Could not save.');
      statusLine.dataset.state = 'error';
      return;
    }

    if (status === 'saving' || status === 'scheduled') {
      setText(statusLine, 'Saving…');
      statusLine.dataset.state = 'saving';
      return;
    }

    setText(statusLine, 'Saved on this device');
    statusLine.dataset.state = 'saved';
  }

  function paintCount(): void {
    const units = textarea.value.length;
    setText(
      countLine,
      `${units.toLocaleString()} ${units === 1 ? 'character' : 'characters'}`,
    );
    countLine.dataset.state = units > PROJECT_LIMITS.maxFileUnits ? 'over' : 'normal';
  }

  function currentFileId(): string | null {
    return store.getState().selectedFileId;
  }

  const handleInput = (): void => {
    const fileId = currentFileId();
    if (!fileId || fileId !== activeFileId) {
      return;
    }

    autosave.schedule({ fileId, content: textarea.value });
    paintCount();
  };

  const handleVisibility = (): void => {
    if (document.visibilityState === 'hidden') {
      void autosave.flush().catch(() => undefined);
    }
  };

  textarea.addEventListener('input', handleInput);
  document.addEventListener('visibilitychange', handleVisibility);

  paintStatus();
  paintCount();

  const unsubscribe = store.subscribe((state) => {
    const file = state.project?.files.find((item) => item.id === state.selectedFileId) ?? null;

    if (!file) {
      activeFileId = null;
      autosave.cancel();
      textarea.value = '';
      textarea.disabled = true;
      paintCount();
      return;
    }

    textarea.disabled = false;

    if (file.id !== activeFileId) {
      const previousId = activeFileId;
      activeFileId = file.id;

      if (previousId !== null && autosave.hasPending) {
        // Land the edits for the file we are leaving before switching away.
        void autosave.flush().catch(() => undefined);
      } else {
        autosave.cancel();
      }

      textarea.value = file.content;
      textarea.dataset.lang = getFileExtension(file.path).slice(1) || 'text';
      paintCount();
      return;
    }

    // Never overwrite what the user is typing; only adopt external changes
    // such as an undo, a redo, or a restore from storage.
    if (!autosave.isBusy && textarea.value !== file.content) {
      textarea.value = file.content;
      paintCount();
    }
  });

  return {
    focus(): void {
      if (!textarea.disabled) {
        textarea.focus();
      }
    },
    destroy(): void {
      unsubscribe();
      autosave.dispose();
      textarea.removeEventListener('input', handleInput);
      document.removeEventListener('visibilitychange', handleVisibility);
    },
  };
}
