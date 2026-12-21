import {
  AutosaveEngine,
  PROJECT_LIMITS,
  ValidationError,
  type AutosaveStatus,
} from '../../core/engine';
import { getFileExtension } from '../../core/path-utils';
import type { ProjectStore } from '../../core/project-store';
import { requireElement, setText } from '../../ui/dom';
import { askAbout, explainCode, explainLine, lineAtCaret } from '../learn/explain';
import { getSettings, subscribeSettings } from '../settings/settings';
import { mountSuggestionPopup, type SuggestAnchor } from './suggestion-popup';
import {
  expandSnippet,
  findSuggestions,
  indentAfterEnter,
  languageForPath,
  readToken,
  tokenStartsLine,
  type SnippetLanguage,
} from './snippets';

interface CodeEditorOptions {
  section: HTMLElement;
  /** The Belajar page that hosts the explanation widgets (defaults to section). */
  learnSection?: HTMLElement;
  store: ProjectStore;
}

export interface CodeEditorController {
  focus(): void;
  /** Writes any keystroke still waiting on the autosave timer. */
  flush(): Promise<void>;
  destroy(): void;
}

interface PendingWrite {
  fileId: string;
  content: string;
}

interface PendingSuggestions {
  tokenStart: number;
  token: string;
  indent: string;
  exact: boolean;
}

/**
 * Plain-text editor with hidden write scheduling and inline shortcuts.
 *
 * Keystrokes only touch the textarea: persistence is debounced by the
 * autosave engine, typing bursts collapse into a single undo step inside the
 * store, and pending work is flushed whenever the tab is hidden so a
 * backgrounded mobile tab cannot strand unsaved text.
 *
 * While a shortcut word sits before the caret, a popup lists what it can
 * become. Enter only expands a word that is finished (`!`, `div.box`); a
 * half-typed word needs a tap, Tab or an arrow key first, so pressing Enter
 * in the middle of a sentence still starts a new line.
 */
export function mountCodeEditor({ section, learnSection, store }: CodeEditorOptions): CodeEditorController {
  const textarea = requireElement<HTMLTextAreaElement>(section, 'textarea[data-code-input]');
  const statusLine = requireElement<HTMLElement>(section, '[data-editor-status]');
  const countLine = requireElement<HTMLElement>(section, '[data-char-count]');
  const pathLine = requireElement<HTMLElement>(section, '[data-editor-path]');
  const subLine = requireElement<HTMLElement>(section, '[data-editor-sub]');
  const lineGutter = section.querySelector<HTMLElement>('[data-line-gutter]');
  const learnHost = learnSection ?? section;
  const learnList = learnHost.querySelector<HTMLElement>('[data-learn-list]');
  const learnCurrent = learnHost.querySelector<HTMLElement>('[data-learn-current]');
  const learnAnswer = learnHost.querySelector<HTMLElement>('[data-learn-answer]');
  const learnAskForm = learnHost.querySelector<HTMLFormElement>('[data-learn-ask-form]');
  const learnQuestion = learnHost.querySelector<HTMLInputElement>('[data-learn-question]');
  const learnChips = learnHost.querySelector<HTMLElement>('[data-learn-chips]');
  const learnCount = learnHost.querySelector<HTMLElement>('[data-learn-count]');

  const LANGUAGE_LABELS: Record<SnippetLanguage, string> = {
    html: 'HTML',
    css: 'CSS',
    js: 'JS',
    svg: 'SVG',
  };

  let activeFileId: string | null = null;
  let activeLanguage: SnippetLanguage | null = null;
  let status: AutosaveStatus = 'idle';
  let failureMessage: string | null = null;
  let pending: PendingSuggestions | null = null;
  let explicitChoice = false;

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

  const popup = mountSuggestionPopup({
    host: section,
    onAccept: (snippet) => {
      const context = pending;
      if (!context) {
        return;
      }

      const expansion = expandSnippet(snippet, {
        token: context.token,
        start: context.tokenStart,
        indent: context.indent,
      });

      const tokenEnd = context.tokenStart + context.token.length;
      textarea.value =
        textarea.value.slice(0, context.tokenStart) +
        expansion.text +
        textarea.value.slice(tokenEnd);

      const position = context.tokenStart + expansion.selectionStart;
      textarea.setSelectionRange(position, position);

      pending = null;
      explicitChoice = false;
      popup.hide();
      handleInput();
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
    paintGutter();
  }

  /** Line numbers in the gutter, like Acode. Capped so huge pastes stay cheap. */
  function paintGutter(): void {
    if (!lineGutter) {
      return;
    }
    const total = Math.min(textarea.value.split('\n').length, 5000);
    let text = '';
    for (let line = 1; line <= total; line += 1) {
      text += `${line}\n`;
    }
    if (lineGutter.textContent !== text) {
      lineGutter.textContent = text;
    }
    lineGutter.scrollTop = textarea.scrollTop;
  }

  const handleTextareaScroll = (): void => {
    if (lineGutter) {
      lineGutter.scrollTop = textarea.scrollTop;
    }
  };

  /** Acode-style accessory keys: keep the caret without leaving the editor. */
  function moveCaretTo(position: number): void {
    const target = Math.max(0, Math.min(position, textarea.value.length));
    textarea.focus();
    textarea.setSelectionRange(target, target);
    paintLearnCurrent();
  }

  function moveCaretVertical(delta: number): void {
    const value = textarea.value;
    const pos = textarea.selectionStart;
    const lineStart = value.lastIndexOf('\n', pos - 1) + 1;
    const column = pos - lineStart;

    if (delta < 0) {
      if (lineStart === 0) {
        return;
      }
      const prevEnd = lineStart - 1;
      const prevStart = value.lastIndexOf('\n', prevEnd - 1) + 1;
      moveCaretTo(Math.min(prevStart + column, prevEnd));
      return;
    }

    const nextStart = value.indexOf('\n', pos) + 1;
    if (nextStart === 0) {
      return;
    }
    let nextEnd = value.indexOf('\n', nextStart);
    if (nextEnd === -1) {
      nextEnd = value.length;
    }
    moveCaretTo(Math.min(nextStart + column, nextEnd));
  }

  const keybarButtons = section.querySelectorAll<HTMLButtonElement>('[data-key-action]');
  const readonlyButton = section.querySelector<HTMLButtonElement>('[data-toggle-readonly]');

  const handleKeybar = (event: Event): void => {
    // pointerdown + preventDefault keeps focus (and the caret) in the editor.
    event.preventDefault();
    const action = (event.currentTarget as HTMLButtonElement).dataset.keyAction;
    switch (action) {
      case 'tab':
        if (!textarea.readOnly && !textarea.disabled) {
          insertText('  ');
        }
        break;
      case 'left':
        moveCaretTo(textarea.selectionStart - 1);
        break;
      case 'right':
        moveCaretTo(textarea.selectionStart + 1);
        break;
      case 'up':
        moveCaretVertical(-1);
        break;
      case 'down':
        moveCaretVertical(1);
        break;
      case 'save':
        void autosave.flush().catch(() => undefined);
        break;
      default:
        break;
    }
  };

  const handleReadonlyToggle = (): void => {
    textarea.readOnly = !textarea.readOnly;
    readonlyButton?.classList.toggle('is-active', textarea.readOnly);
    readonlyButton?.setAttribute('aria-pressed', String(textarea.readOnly));
    if (textarea.readOnly) {
      pending = null;
      explicitChoice = false;
      popup.hide();
    }
  };

  /** Refreshes the beginner explanations for the code currently in the editor. */
  function paintLearn(): void {
    if (!learnList) {
      return;
    }
    const explained = explainCode(textarea.value, activeLanguage);
    const items = explained.map((item) => {
      const row = document.createElement('li');
      const topic = document.createElement('strong');
      topic.textContent = item.topic;
      row.append(topic, ` — ${item.summary}`);
      return row;
    });
    learnList.replaceChildren(...items);

    // Learning progress: how many concepts this file already uses.
    if (learnCount) {
      const hasCode = activeLanguage !== null && textarea.value.trim().length > 0;
      learnCount.textContent = hasCode
        ? `${explained.length} konsep terdeteksi di file ini${explained.length >= 3 ? ' — bagus, lanjutkan!' : ''}`
        : '';
      learnCount.hidden = learnCount.textContent.length === 0;
    }

    // Quick questions built from whatever this file actually contains.
    if (learnChips) {
      const chips = explained.slice(0, 5).map((item) => {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'learn-chip';
        chip.dataset.learnChip = item.topic;
        chip.textContent = item.topic;
        return chip;
      });
      learnChips.replaceChildren(...chips);
    }

    paintLearnCurrent();
  }

  /**
   * Short explanation for the line under the caret, with the long version one
   * tap away. Built with textContent only — the learner's code is never parsed
   * as markup.
   */
  function paintLearnCurrent(): void {
    if (!learnCurrent) {
      return;
    }

    const line = lineAtCaret(textarea.value, textarea.selectionStart);
    const item = explainLine(line, activeLanguage);

    const codeEl = document.createElement('code');
    codeEl.textContent = line.trim() || '(baris kosong)';

    if (!item) {
      const note = document.createElement('span');
      note.textContent = activeLanguage
        ? 'Baris ini belum ada penjelasannya. Ketik tag/properti/fungsi dasar, atau pakai kotak Tanya di bawah.'
        : 'Buka file .html, .css, .js, atau .svg untuk penjelasan per baris.';
      learnCurrent.replaceChildren(codeEl, note);
      return;
    }

    const topic = document.createElement('strong');
    topic.textContent = item.topic;

    const short = document.createElement('span');
    short.textContent = ` — ${item.summary}`;

    const details = document.createElement('details');
    const summary = document.createElement('summary');
    summary.textContent = 'Penjelasan lengkap';
    const deep = document.createElement('p');
    deep.textContent = item.deep;
    details.append(summary, deep);

    learnCurrent.replaceChildren(codeEl, topic, short, details);
  }

  function paintAnswer(): void {
    if (!learnAnswer || !learnQuestion) {
      return;
    }

    const answers = askAbout(learnQuestion.value, textarea.value, activeLanguage);
    const nodes = answers.map((item) => {
      const box = document.createElement('div');
      box.className = 'answer-item';

      const topic = document.createElement('strong');
      topic.textContent = item.topic;

      const short = document.createElement('p');
      short.textContent = item.summary;

      const deep = document.createElement('p');
      deep.textContent = item.deep;

      box.append(topic, short, deep);
      return box;
    });

    learnAnswer.replaceChildren(...nodes);
  }

  const handleLearnAsk = (event: Event): void => {
    event.preventDefault();
    paintAnswer();
  };

  const handleLearnChip = (event: Event): void => {
    const chip = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-learn-chip]');
    if (!chip || !learnQuestion) {
      return;
    }
    learnQuestion.value = chip.dataset.learnChip ?? '';
    paintAnswer();
  };

  function currentFileId(): string | null {
    return store.getState().selectedFileId;
  }

  /** Title shows the file name; the subtitle shows its folder + language. */
  function paintPath(path: string | null, language: SnippetLanguage | null): void {
    const name = path ? (path.split('/').pop() ?? path) : null;
    setText(pathLine, name ?? 'no file open');
    const dir = path && path.includes('/') ? path.slice(0, path.lastIndexOf('/')) : '';
    setText(subLine, language ? `${dir ? `${dir} · ` : ''}${LANGUAGE_LABELS[language]}` : '');
  }

  function buildAnchor(): SuggestAnchor | null {
    const caret = popup.measure(textarea, textarea.selectionStart);
    if (!caret) {
      return null;
    }

    const hostBox = section.getBoundingClientRect();
    const areaBox = textarea.getBoundingClientRect();

    return {
      left: areaBox.left - hostBox.left + caret.left - textarea.scrollLeft,
      top: areaBox.top - hostBox.top + caret.top - textarea.scrollTop,
      lineHeight: caret.lineHeight,
      bounds: {
        left: areaBox.left - hostBox.left,
        top: areaBox.top - hostBox.top,
        right: areaBox.right - hostBox.left,
        bottom: areaBox.bottom - hostBox.top,
      },
    };
  }

  function updateSuggestions(): void {
    const language = activeLanguage;
    const selectionIsCollapsed = textarea.selectionStart === textarea.selectionEnd;

    if (!language || textarea.disabled || textarea.readOnly || !selectionIsCollapsed) {
      pending = null;
      explicitChoice = false;
      popup.hide();
      return;
    }

    const context = readToken(textarea.value, textarea.selectionStart);
    if (!context) {
      pending = null;
      explicitChoice = false;
      popup.hide();
      return;
    }

    const suggestions = findSuggestions(language, context.token);
    if (suggestions.length === 0) {
      pending = null;
      explicitChoice = false;
      popup.hide();
      return;
    }

    const anchor = buildAnchor();
    if (!anchor) {
      pending = null;
      popup.hide();
      return;
    }

    pending = {
      tokenStart: context.start,
      token: context.token,
      indent: context.indent,
      exact: suggestions.some(
        (snippet) => snippet.trigger.toLowerCase() === context.token.toLowerCase(),
      ),
    };
    explicitChoice = false;
    popup.show(suggestions, anchor);
  }

  function insertText(text: string): void {
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    textarea.value = textarea.value.slice(0, start) + text + textarea.value.slice(end);

    const position = start + text.length;
    textarea.setSelectionRange(position, position);
    handleInput();
  }

  const handleInput = (): void => {
    paintCount();
    paintLearn();
    updateSuggestions();

    const fileId = currentFileId();
    if (!fileId || fileId !== activeFileId) {
      return;
    }

    autosave.schedule({ fileId, content: textarea.value });
  };

  const handleKeydown = (event: KeyboardEvent): void => {
    const wantsNewLine = event.key === 'Enter' && !event.shiftKey && !event.isComposing;

    if (popup.isOpen) {
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        explicitChoice = true;
        popup.move(event.key === 'ArrowDown' ? 1 : -1);
        return;
      }

      if (event.key === 'Escape') {
        event.preventDefault();
        pending = null;
        explicitChoice = false;
        popup.hide();
        return;
      }

      if (event.key === 'Tab') {
        event.preventDefault();
        popup.accept();
        return;
      }

      if (wantsNewLine) {
        event.preventDefault();

        const canExpandOnEnter =
          pending && (explicitChoice || (pending.exact && tokenStartsLine(textarea.value, pending.tokenStart)));
        if (canExpandOnEnter) {
          popup.accept();
          return;
        }

        // Not a finished shortcut: behave like a normal editor.
        pending = null;
        explicitChoice = false;
        popup.hide();
        insertText(indentAfterEnter(textarea.value, textarea.selectionStart));
        return;
      }

      return;
    }

    if (wantsNewLine) {
      const insertion = indentAfterEnter(textarea.value, textarea.selectionStart);
      if (insertion.length > 1) {
        event.preventDefault();
        insertText(insertion);
      }
    }
  };

  const handleSelectionChange = (): void => {
    if (document.activeElement !== textarea) {
      return;
    }
    paintLearnCurrent();
    updateSuggestions();
  };

  const handleVisibility = (): void => {
    if (document.visibilityState === 'hidden') {
      void autosave.flush().catch(() => undefined);
    }
  };

  // Closing the tab can skip visibilitychange on some mobile browsers; without
  // this, the last keystrokes inside the debounce window would be lost.
  const handlePageHide = (): void => {
    void autosave.flush().catch(() => undefined);
  };

  function syncWrap(wordWrap: boolean): void {
    textarea.wrap = wordWrap ? 'soft' : 'off';
    textarea.dataset.wrap = wordWrap ? 'on' : 'off';
    // Wrapped lines have no single number, so the gutter would only mislead.
    if (lineGutter) {
      lineGutter.style.display = wordWrap ? 'none' : '';
    }
  }

  syncWrap(getSettings().wordWrap);
  const unsubscribeSettings = subscribeSettings((settings) => syncWrap(settings.wordWrap));

  textarea.addEventListener('input', handleInput);
  textarea.addEventListener('keydown', handleKeydown);
  textarea.addEventListener('scroll', handleTextareaScroll);
  for (const button of keybarButtons) {
    button.addEventListener('pointerdown', handleKeybar);
  }
  readonlyButton?.addEventListener('click', handleReadonlyToggle);
  learnAskForm?.addEventListener('submit', handleLearnAsk);
  learnChips?.addEventListener('click', handleLearnChip);
  document.addEventListener('selectionchange', handleSelectionChange);
  document.addEventListener('visibilitychange', handleVisibility);
  window.addEventListener('pagehide', handlePageHide);

  paintStatus();
  paintCount();
  paintLearn();

  const unsubscribe = store.subscribe((state) => {
    const file = state.project?.files.find((item) => item.id === state.selectedFileId) ?? null;

    if (!file) {
      activeFileId = null;
      activeLanguage = null;
      pending = null;
      explicitChoice = false;
      popup.hide();
      autosave.cancel();
      textarea.value = '';
      textarea.disabled = true;
      paintCount();
      paintLearn();
      paintPath(null, null);
      return;
    }

    textarea.disabled = false;

    if (file.id !== activeFileId) {
      const previousId = activeFileId;
      activeFileId = file.id;
      activeLanguage = languageForPath(file.path);
      pending = null;
      explicitChoice = false;
      popup.hide();

      if (previousId !== null && autosave.hasPending) {
        // Land the edits for the file we are leaving before switching away.
        void autosave.flush().catch(() => undefined);
      } else {
        autosave.cancel();
      }

      textarea.value = file.content;
      // A freshly opened file starts at the top: the caret (and therefore the
      // Belajar explanation) should point at line 1, not wherever the browser
      // leaves it after a value assignment.
      textarea.setSelectionRange(0, 0);
      if (!section.hidden && !textarea.disabled) {
        textarea.focus();
      }
      textarea.dataset.lang = getFileExtension(file.path).slice(1) || 'text';
      paintCount();
      paintLearn();
      paintPath(file.path, activeLanguage);
      return;
    }

    // Never overwrite what the user is typing; only adopt external changes
    // such as an undo, a redo, or a restore from storage.
    if (!autosave.isBusy && textarea.value !== file.content) {
      textarea.value = file.content;
      paintCount();
      paintLearn();
    }
  });

  return {
    focus(): void {
      if (!textarea.disabled) {
        textarea.focus();
      }
    },
    async flush(): Promise<void> {
      await autosave.flush();
    },
    destroy(): void {
      unsubscribe();
      unsubscribeSettings();
      autosave.dispose();
      popup.destroy();
      textarea.removeEventListener('input', handleInput);
      textarea.removeEventListener('keydown', handleKeydown);
      textarea.removeEventListener('scroll', handleTextareaScroll);
      for (const button of keybarButtons) {
        button.removeEventListener('pointerdown', handleKeybar);
      }
      readonlyButton?.removeEventListener('click', handleReadonlyToggle);
      learnAskForm?.removeEventListener('submit', handleLearnAsk);
      learnChips?.removeEventListener('click', handleLearnChip);
      document.removeEventListener('selectionchange', handleSelectionChange);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('pagehide', handlePageHide);
    },
  };
}
