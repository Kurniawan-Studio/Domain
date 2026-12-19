import { measureCaret, type CaretBox } from './caret';
import type { Snippet } from './snippets';

export interface SuggestBounds {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}

export interface SuggestAnchor {
  readonly left: number;
  readonly top: number;
  readonly lineHeight: number;
  /** The textarea's own box, used to keep the popup on screen. */
  readonly bounds: SuggestBounds;
}

interface SuggestionPopupOptions {
  /** The editor panel; the popup and its mirror are positioned inside it. */
  readonly host: HTMLElement;
  /** Called when a suggestion is picked by tap, Enter or Tab. */
  readonly onAccept: (snippet: Snippet) => void;
}

export interface SuggestionPopup {
  readonly isOpen: boolean;
  show(snippets: readonly Snippet[], anchor: SuggestAnchor): void;
  move(delta: number): void;
  hide(): void;
  /** Hands the highlighted suggestion to the editor. */
  accept(): void;
  /** Caret geometry for the given textarea, measured through the mirror. */
  measure(textarea: HTMLTextAreaElement, caret: number): CaretBox | null;
  destroy(): void;
}

/**
 * The list that appears above the caret while a shortcut is being typed.
 *
 * It is a plain absolutely-positioned list: no shadow DOM, no focus stealing,
 * and every row accepts on `pointerdown` so tapping it does not blur the
 * editor underneath.
 */
export function mountSuggestionPopup({ host, onAccept }: SuggestionPopupOptions): SuggestionPopup {
  const root = document.createElement('div');
  root.className = 'suggest';
  root.hidden = true;
  root.setAttribute('role', 'listbox');

  const list = document.createElement('ul');
  list.className = 'suggest-list';
  root.append(list);

  const mirror = document.createElement('div');
  mirror.className = 'caret-mirror';
  mirror.setAttribute('aria-hidden', 'true');

  host.append(root, mirror);

  let items: Snippet[] = [];
  let selected = 0;
  let isOpen = false;

  function paint(): void {
    list.replaceChildren();

    items.forEach((snippet, index) => {
      const row = document.createElement('li');
      row.className = 'suggest-item';
      row.setAttribute('role', 'option');
      row.setAttribute('aria-selected', String(index === selected));

      if (index === selected) {
        row.classList.add('is-active');
      }

      const trigger = document.createElement('span');
      trigger.className = 'suggest-trigger';
      trigger.textContent = snippet.label;

      const detail = document.createElement('span');
      detail.className = 'suggest-detail';
      detail.textContent = snippet.detail;

      row.append(trigger, detail);

      const pick = (event: Event): void => {
        // Keep focus in the textarea so the caret and selection survive.
        event.preventDefault();
        selected = index;
        onAccept(items[index]!);
      };

      row.addEventListener('pointerdown', pick);
      row.addEventListener('click', pick);

      list.append(row);
    });

    const active = list.children[selected];
    if (active && typeof active.scrollIntoView === 'function') {
      active.scrollIntoView({ block: 'nearest' });
    }
  }

  function close(): void {
    isOpen = false;
    items = [];
    selected = 0;
    root.hidden = true;
    list.replaceChildren();
  }

  function place(anchor: SuggestAnchor): void {
    const width = root.offsetWidth;
    const height = root.offsetHeight;

    if (width <= 0 || height <= 0) {
      root.style.left = `${Math.round(anchor.left)}px`;
      root.style.top = `${Math.round(anchor.top + anchor.lineHeight)}px`;
      return;
    }

    const { bounds } = anchor;

    let left = anchor.left;
    if (left + width > bounds.right - 8) {
      left = bounds.right - width - 8;
    }
    if (left < bounds.left + 8) {
      left = bounds.left + 8;
    }

    let top = anchor.top + anchor.lineHeight;
    if (top + height > bounds.bottom - 8) {
      top = anchor.top - height;
    }
    if (top < bounds.top + 8) {
      top = Math.min(bounds.top + 8, bounds.bottom - height - 8);
    }

    root.style.left = `${Math.round(left)}px`;
    root.style.top = `${Math.round(top)}px`;
  }

  return {
    get isOpen(): boolean {
      return isOpen;
    },

    show(snippets, anchor): void {
      items = [...snippets];
      selected = 0;

      if (items.length === 0) {
        close();
        return;
      }

      paint();
      root.hidden = false;
      isOpen = true;
      place(anchor);
    },

    move(delta): void {
      if (items.length === 0) {
        return;
      }
      selected = (selected + delta + items.length) % items.length;
      paint();
    },

    hide(): void {
      close();
    },

    accept(): void {
      const snippet = items[selected];
      if (!snippet) {
        return;
      }
      onAccept(snippet);
      close();
    },

    measure(textarea, caret): CaretBox | null {
      return measureCaret(textarea, mirror, caret);
    },

    destroy(): void {
      root.remove();
      mirror.remove();
      items = [];
      isOpen = false;
    },
  };
}
