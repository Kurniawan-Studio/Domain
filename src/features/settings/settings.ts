import { listSnippets, type SnippetLanguage } from '../editor/snippets';
import { requireElement } from '../../ui/dom';

export type ThemeChoice = 'light' | 'dark' | 'system';

export interface EditorSettings {
  /** Light, dark (night mode), or follow the device. */
  readonly theme: ThemeChoice;
  /** Editor font size in pixels. */
  readonly fontSize: number;
  /** Visually wrap long lines inside the editor. */
  readonly wordWrap: boolean;
}

export interface SettingsController {
  destroy(): void;
}

const STORAGE_KEY = 'ai-code-editor:settings:v1';

const FONT_SIZES = [12, 13, 14, 15, 16] as const;

export const DEFAULT_SETTINGS: EditorSettings = {
  theme: 'system',
  fontSize: 13,
  wordWrap: false,
};

type SettingsListener = (settings: EditorSettings) => void;

const listeners = new Set<SettingsListener>();

let current: EditorSettings = readStoredSettings();
let stopWatchingSystemTheme: (() => void) | null = null;

/** Current settings, loaded from this device on first use. */
export function getSettings(): EditorSettings {
  return current;
}

/** Subscribe to changes; returns the unsubscribe function. */
export function subscribeSettings(listener: SettingsListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Merge a patch, persist it, apply it and tell every subscriber. */
export function updateSettings(patch: Partial<EditorSettings>): EditorSettings {
  const next = normalize({ ...current, ...patch });
  if (
    next.theme === current.theme &&
    next.fontSize === current.fontSize &&
    next.wordWrap === current.wordWrap
  ) {
    return current;
  }

  applySettings(next);
  writeStoredSettings(next);

  for (const listener of [...listeners]) {
    listener(current);
  }

  return current;
}

/** Writes the settings onto the document (theme flag and editor sizing). */
export function applySettings(settings: EditorSettings): void {
  current = normalize(settings);

  const root = document.documentElement;
  root.dataset.theme = resolveTheme(current.theme);
  root.style.setProperty('--editor-font-size', `${current.fontSize}px`);

  watchSystemTheme(current.theme);
}

/** Which theme is actually on screen right now. */
export function resolveTheme(choice: ThemeChoice): 'light' | 'dark' {
  if (choice === 'light' || choice === 'dark') {
    return choice;
  }

  if (typeof matchMedia === 'function') {
    return matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }

  return 'light';
}

function watchSystemTheme(choice: ThemeChoice): void {
  if (typeof matchMedia !== 'function') {
    return;
  }

  if (choice !== 'system') {
    stopWatchingSystemTheme?.();
    stopWatchingSystemTheme = null;
    return;
  }

  if (stopWatchingSystemTheme) {
    return;
  }

  const query = matchMedia('(prefers-color-scheme: dark)');
  const handleChange = (): void => {
    if (current.theme === 'system') {
      applySettings(current);
    }
  };

  query.addEventListener('change', handleChange);
  stopWatchingSystemTheme = () => query.removeEventListener('change', handleChange);
}

function normalize(settings: EditorSettings): EditorSettings {
  const theme: ThemeChoice =
    settings.theme === 'light' || settings.theme === 'dark' || settings.theme === 'system'
      ? settings.theme
      : DEFAULT_SETTINGS.theme;

  const size = Number(settings.fontSize);
  const fontSize = FONT_SIZES.includes(size as (typeof FONT_SIZES)[number])
    ? size
    : DEFAULT_SETTINGS.fontSize;

  return { theme, fontSize, wordWrap: settings.wordWrap === true };
}

function readStoredSettings(): EditorSettings {
  try {
    const raw = globalThis.localStorage?.getItem(STORAGE_KEY);
    if (!raw) {
      return DEFAULT_SETTINGS;
    }

    const parsed = JSON.parse(raw) as Partial<EditorSettings>;
    return normalize({ ...DEFAULT_SETTINGS, ...parsed });
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function writeStoredSettings(settings: EditorSettings): void {
  try {
    globalThis.localStorage?.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Private browsing or a full quota: the session still works, it just
    // will not remember the choice.
  }
}

function openDialog(dialog: HTMLDialogElement): void {
  if (typeof dialog.showModal === 'function') {
    dialog.showModal();
  } else {
    dialog.setAttribute('open', '');
  }
}

function firstLine(body: string): string {
  return body.replace(/\n/g, ' ⏎ ');
}

/**
 * The gear button and everything behind it: theme, editor size, wrapping and
 * the full shortcut list for each language.
 */
export function mountSettings({ root }: { root: HTMLElement }): SettingsController {
  const button = requireElement<HTMLButtonElement>(root, '[data-settings]');
  const dialog = requireElement<HTMLDialogElement>(root, '[data-settings-dialog]');
  const themeGroup = requireElement<HTMLElement>(root, '[data-theme-group]');
  const sizeGroup = requireElement<HTMLElement>(root, '[data-size-group]');
  const wrapToggle = requireElement<HTMLInputElement>(root, '[data-word-wrap]');
  const languageGroup = requireElement<HTMLElement>(root, '[data-language-group]');
  const shortcutList = requireElement<HTMLElement>(root, '[data-shortcut-list]');

  let language: SnippetLanguage = 'html';

  function paint(): void {
    const settings = getSettings();

    for (const choice of themeGroup.querySelectorAll<HTMLButtonElement>('[data-theme-choice]')) {
      choice.dataset.active = String(choice.dataset.themeChoice === settings.theme);
      choice.setAttribute('aria-pressed', String(choice.dataset.themeChoice === settings.theme));
    }

    for (const choice of sizeGroup.querySelectorAll<HTMLButtonElement>('[data-size]')) {
      choice.dataset.active = String(Number(choice.dataset.size) === settings.fontSize);
      choice.setAttribute('aria-pressed', String(Number(choice.dataset.size) === settings.fontSize));
    }

    wrapToggle.checked = settings.wordWrap;

    for (const choice of languageGroup.querySelectorAll<HTMLButtonElement>('[data-language]')) {
      choice.dataset.active = String(choice.dataset.language === language);
      choice.setAttribute('aria-pressed', String(choice.dataset.language === language));
    }
  }

  function paintShortcuts(): void {
    shortcutList.replaceChildren();

    const note = document.createElement('p');
    note.className = 'shortcut-note';
    note.textContent =
      language === 'html'
        ? 'Bonus HTML: ketik nama tag apa saja (figure, dialog, video), atau div.box dan nav>ul>li — langsung jadi tag.'
        : language === 'css'
          ? 'Ketik awal nama properti, misalnya bo → border, fl → flex.'
          : language === 'svg'
            ? 'Untuk gambar vektor: ketik nama elemennya, misalnya ci → circle, pa → path.'
            : 'Ketik awal nama fitur, misalnya lo → log, fe → fetch.';
    shortcutList.append(note);

    for (const snippet of listSnippets(language)) {
      const row = document.createElement('div');
      row.className = 'shortcut-row';

      const trigger = document.createElement('code');
      trigger.className = 'shortcut-trigger';
      trigger.textContent = snippet.trigger;

      const body = document.createElement('span');
      body.className = 'shortcut-body';
      body.textContent = firstLine(snippet.body);
      body.title = `${snippet.label} — ${snippet.detail}`;

      row.append(trigger, body);
      shortcutList.append(row);
    }
  }

  const handleTheme = (event: Event): void => {
    const target = (event.target as HTMLElement | null)?.closest<HTMLButtonElement>('[data-theme-choice]');
    if (!target?.dataset.themeChoice) {
      return;
    }
    updateSettings({ theme: target.dataset.themeChoice as ThemeChoice });
  };

  const handleSize = (event: Event): void => {
    const target = (event.target as HTMLElement | null)?.closest<HTMLButtonElement>('[data-size]');
    if (!target?.dataset.size) {
      return;
    }
    updateSettings({ fontSize: Number(target.dataset.size) });
  };

  const handleLanguage = (event: Event): void => {
    const target = (event.target as HTMLElement | null)?.closest<HTMLButtonElement>('[data-language]');
    if (!target?.dataset.language) {
      return;
    }
    language = target.dataset.language as SnippetLanguage;
    paint();
    paintShortcuts();
  };

  const handleWrap = (): void => {
    updateSettings({ wordWrap: wrapToggle.checked });
  };

  const handleReset = (): void => {
    updateSettings(DEFAULT_SETTINGS);
  };

  const handleOpen = (): void => {
    paint();
    paintShortcuts();
    openDialog(dialog);
  };

  button.addEventListener('click', handleOpen);
  themeGroup.addEventListener('click', handleTheme);
  sizeGroup.addEventListener('click', handleSize);
  languageGroup.addEventListener('click', handleLanguage);
  wrapToggle.addEventListener('change', handleWrap);

  const resetButton = dialog.querySelector<HTMLButtonElement>('[data-reset-settings]');
  resetButton?.addEventListener('click', handleReset);

  const unsubscribe = subscribeSettings(paint);

  paint();

  return {
    destroy(): void {
      unsubscribe();
      button.removeEventListener('click', handleOpen);
      themeGroup.removeEventListener('click', handleTheme);
      sizeGroup.removeEventListener('click', handleSize);
      languageGroup.removeEventListener('click', handleLanguage);
      wrapToggle.removeEventListener('change', handleWrap);
      resetButton?.removeEventListener('click', handleReset);
    },
  };
}
