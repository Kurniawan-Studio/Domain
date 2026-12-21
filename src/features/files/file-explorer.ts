import type { ProjectRepositoryKind } from '../../data/project-repository';
import type { ProjectState, ProjectStore } from '../../core/project-store';
import { compareProjectPaths, getFileExtension } from '../../core/path-utils';
import type { BackendStatus } from '../../services/backend-client';
import { mountCodeEditor } from '../editor/code-editor';
import { mountPreview } from '../preview/preview-controller';
import { mountSettings } from '../settings/settings';

interface FileExplorerOptions {
  root: HTMLElement;
  store: ProjectStore;
  getStorageKind: () => ProjectRepositoryKind;
}

export interface FileExplorerController {
  setBackendStatus(status: BackendStatus): void;
  destroy(): void;
}

type WorkspaceView = 'home' | 'code' | 'preview' | 'learn';

interface ExplorerElements {
  statusBadge: HTMLElement;
  backendStatus: HTMLElement;
  saveState: HTMLElement;
  errorBanner: HTMLElement;
  errorMessage: HTMLElement;
  dismissErrorButton: HTMLButtonElement;
  projectName: HTMLInputElement;
  fileCount: HTMLElement;
  fileList: HTMLElement;
  storageLabel: HTMLElement;
  newFileButton: HTMLButtonElement;
  renameButton: HTMLButtonElement;
  deleteButton: HTMLButtonElement;
  undoButton: HTMLButtonElement;
  redoButton: HTMLButtonElement;
  openCodeButton: HTMLButtonElement;
  openLearnButton: HTMLButtonElement;
  openPreviewButton: HTMLButtonElement;
  homeMain: HTMLElement;
  filesDrawer: HTMLElement;
  toggleFilesButton: HTMLButtonElement;
  fileTabName: HTMLElement;
  fileTabIcon: HTMLElement;
  selectedFileTitle: HTMLElement;
  selectedFilePath: HTMLElement;
  selectedFileType: HTMLElement;
  emptySelection: HTMLElement;
  codePanel: HTMLElement;
  previewPanel: HTMLElement;
  learnPanel: HTMLElement;
  newFileDialog: HTMLDialogElement;
  newFileForm: HTMLFormElement;
  newFilePath: HTMLInputElement;
  newFileError: HTMLElement;
  newFileSubmit: HTMLButtonElement;
  renameDialog: HTMLDialogElement;
  renameForm: HTMLFormElement;
  renamePath: HTMLInputElement;
  renameError: HTMLElement;
  renameSubmit: HTMLButtonElement;
  deleteDialog: HTMLDialogElement;
  deletePath: HTMLElement;
  deleteSubmit: HTMLButtonElement;
}

/**
 * The only mounted feature. It owns the shell, the dialogs and the simple
 * choices a person actually makes; every heavier concern is delegated to the
 * editor, the preview sandbox, or the engine.
 */
export function mountFileExplorer({
  root,
  store,
  getStorageKind,
}: FileExplorerOptions): FileExplorerController {
  root.innerHTML = createShellMarkup();

  const elements = getElements(root);
  elements.storageLabel.textContent = formatStorageKind(getStorageKind());

  let activeView: WorkspaceView = 'home';
  let listSignature = '';

  const editor = mountCodeEditor({ section: elements.codePanel, learnSection: elements.learnPanel, store });
  const preview = mountPreview({ section: elements.previewPanel, store });
  const settings = mountSettings({ root });

  const sync = (): void => {
    render(store.getState(), elements, getStorageKind, activeView, listSignature, (next) => {
      listSignature = next;
    });
  };

  const unsubscribe = store.subscribe(sync);

  elements.newFileButton.addEventListener('click', () => {
    elements.newFilePath.value = '';
    elements.newFileError.textContent = '';
    openDialog(elements.newFileDialog);
    elements.newFilePath.focus();
  });

  elements.newFileForm.addEventListener('submit', (event) => {
    event.preventDefault();
    void handleCreateFile(elements, store);
  });

  elements.renameButton.addEventListener('click', () => {
    const selectedFile = getSelectedFile(store.getState());
    if (!selectedFile) {
      return;
    }

    elements.renamePath.value = selectedFile.path;
    elements.renameError.textContent = '';
    openDialog(elements.renameDialog);
    elements.renamePath.focus();
    elements.renamePath.select();
  });

  elements.renameForm.addEventListener('submit', (event) => {
    event.preventDefault();
    void handleRenameFile(elements, store);
  });

  const openDeleteDialog = (): void => {
    const selectedFile = getSelectedFile(store.getState());
    if (!selectedFile) {
      return;
    }

    elements.deletePath.textContent = selectedFile.path;
    openDialog(elements.deleteDialog);
  };

  elements.deleteButton.addEventListener('click', openDeleteDialog);
  root.querySelector<HTMLButtonElement>('[data-delete-tab]')
    ?.addEventListener('click', openDeleteDialog);

  elements.deleteSubmit.addEventListener('click', () => {
    void handleDeleteFile(elements, store).then(() => {
      // Deleting the last file from the Code page would strand the user on a
      // blank screen (every page hidden); send them back Home instead.
      if (!store.getState().selectedFileId) {
        setView('home');
      }
    });
  });

  elements.fileList.addEventListener('click', (event) => {
    const target = event.target;
    if (!(target instanceof Element)) {
      return;
    }

    const fileButton = target.closest<HTMLButtonElement>('button[data-file-id]');
    if (fileButton?.dataset.fileId) {
      store.selectFile(fileButton.dataset.fileId);
    }
  });

  elements.projectName.addEventListener('change', () => {
    void handleProjectNameChange(elements, store);
  });

  elements.undoButton.addEventListener('click', () => {
    void store.undo().catch(() => undefined);
  });

  elements.redoButton.addEventListener('click', () => {
    void store.redo().catch(() => undefined);
  });

  elements.openCodeButton.addEventListener('click', () => setView('code'));
  elements.openLearnButton.addEventListener('click', () => setView('learn'));
  elements.openPreviewButton.addEventListener('click', () => setView('preview'));
  for (const back of root.querySelectorAll<HTMLButtonElement>('[data-back-home]')) {
    back.addEventListener('click', () => setView('home'));
  }
  root.querySelector<HTMLButtonElement>('[data-back-code]')
    ?.addEventListener('click', () => setView('code'));

  elements.dismissErrorButton.addEventListener('click', () => {
    store.clearError();
  });

  // The file drawer lives on the Code page: picking a file closes it.
  elements.toggleFilesButton.addEventListener('click', () => {
    elements.filesDrawer.hidden = !elements.filesDrawer.hidden;
  });
  elements.fileList.addEventListener('click', (event) => {
    if ((event.target as HTMLElement).closest('button[data-file-id]')) {
      elements.filesDrawer.hidden = true;
    }
  });

  const handleDialogClose = (event: Event): void => {
    const target = event.target;
    if (!(target instanceof Element)) {
      return;
    }

    const closeButton = target.closest<HTMLElement>('[data-close-dialog]');
    const dialog = closeButton?.closest<HTMLDialogElement>('dialog');
    if (dialog) {
      closeDialog(dialog);
    }
  };

  root.addEventListener('click', handleDialogClose);

  function setView(view: WorkspaceView): void {
    activeView = view;
    // Each feature is its own full-screen page; only one shows at a time.
    elements.homeMain.hidden = view !== 'home';
    elements.codePanel.hidden = view !== 'code';
    elements.previewPanel.hidden = view !== 'preview';
    elements.learnPanel.hidden = view !== 'learn';

    if (view === 'preview') {
      // Land the keystroke still waiting on the autosave timer, then rebuild
      // immediately, so the frame shows what was just typed rather than the
      // revision from before the switch.
      void editor.flush().then(() => preview.refresh());
    }

    sync();
    if (view === 'code') {
      editor.focus();
    }
  }

  setView(activeView);

  return {
    setBackendStatus(status: BackendStatus): void {
      elements.backendStatus.dataset.state = status;
      elements.backendStatus.textContent =
        status === 'checking'
          ? 'Checking'
          : status === 'online'
            ? 'Connected'
            : 'Offline';
    },
    destroy(): void {
      unsubscribe();
      editor.destroy();
      preview.destroy();
      settings.destroy();
      root.removeEventListener('click', handleDialogClose);
    },
  };
}

function render(
  state: ProjectState,
  elements: ExplorerElements,
  getStorageKind: () => ProjectRepositoryKind,
  activeView: WorkspaceView,
  listSignature: string,
  onListSignature: (signature: string) => void,
): void {
  const project = state.project;
  const files = [...(project?.files ?? [])].sort((left, right) =>
    compareProjectPaths(left.path, right.path),
  );
  const selectedFile = getSelectedFile(state);
  const hasProject = Boolean(project);

  // Never fight the user for focus while they are typing a name.
  if (document.activeElement !== elements.projectName) {
    elements.projectName.value = project?.name ?? '';
  }
  elements.projectName.disabled = !hasProject || state.isSaving;
  elements.fileCount.textContent = `${files.length} ${files.length === 1 ? 'file' : 'files'}`;
  elements.storageLabel.textContent = formatStorageKind(getStorageKind());

  elements.statusBadge.dataset.state = state.status;
  elements.statusBadge.textContent =
    state.status === 'loading' ? 'Loading' : state.status === 'error' ? 'Unavailable' : 'Ready';

  elements.saveState.textContent = state.isSaving
    ? 'Saving…'
    : state.error
      ? 'Not saved'
      : state.status === 'ready'
        ? 'Saved'
        : '';

  elements.saveState.dataset.state = state.isSaving ? 'saving' : state.error ? 'error' : 'saved';

  elements.errorBanner.hidden = !state.error;
  elements.errorMessage.textContent = state.error ?? '';

  elements.newFileButton.disabled = !hasProject || state.isSaving;
  elements.renameButton.disabled = !selectedFile || state.isSaving;
  elements.deleteButton.disabled = !selectedFile || state.isSaving;
  elements.undoButton.disabled = !state.canUndo || state.isSaving;
  elements.redoButton.disabled = !state.canRedo || state.isSaving;

  const signature = files.map((file) => `${file.id}:${file.path}`).join('|');
  if (signature !== listSignature) {
    onListSignature(signature);
    renderFileList(files, selectedFile?.id ?? null, elements.fileList);
  } else {
    highlightSelection(selectedFile?.id ?? null, elements.fileList);
  }

  const nothingSelected = !selectedFile;
  elements.homeMain.hidden = activeView !== 'home';
  elements.emptySelection.hidden = !nothingSelected || activeView !== 'home';
  elements.codePanel.hidden = nothingSelected || activeView !== 'code';
  elements.previewPanel.hidden = nothingSelected || activeView !== 'preview';
  elements.learnPanel.hidden = nothingSelected || activeView !== 'learn';
  elements.openCodeButton.disabled = nothingSelected;
  elements.openLearnButton.disabled = nothingSelected;

  elements.selectedFileTitle.textContent = selectedFile?.path ?? 'No file selected';
  elements.selectedFilePath.textContent = selectedFile?.path ?? '';
  elements.selectedFileType.textContent = selectedFile
    ? getFileExtension(selectedFile.path).replace('.', '').toUpperCase()
    : '';
  elements.fileTabName.textContent = selectedFile
    ? (selectedFile.path.split('/').pop() ?? selectedFile.path)
    : '—';
  elements.fileTabIcon.textContent = selectedFile
    ? getFileExtension(selectedFile.path).replace('.', '').slice(0, 2).toUpperCase()
    : '';
}

function renderFileList(
  files: Array<{ id: string; path: string }>,
  selectedFileId: string | null,
  fileList: HTMLElement,
): void {
  fileList.replaceChildren();

  if (files.length === 0) {
    const emptyState = document.createElement('p');
    emptyState.className = 'file-list-empty';
    emptyState.textContent = 'No files yet. Tap “New file” to begin.';
    fileList.append(emptyState);
    return;
  }

  const list = document.createElement('ul');
  list.className = 'file-tree';

  for (const file of files) {
    const item = document.createElement('li');
    const button = document.createElement('button');
    const icon = document.createElement('span');
    const label = document.createElement('span');

    button.type = 'button';
    button.className = 'file-item';
    button.dataset.fileId = file.id;
    applySelection(button, file.id === selectedFileId);

    icon.className = `file-type-icon file-type-icon--${getFileExtension(file.path).slice(1)}`;
    icon.setAttribute('aria-hidden', 'true');
    icon.textContent = getFileExtension(file.path).slice(1).toUpperCase() || '•';

    label.className = 'file-label';
    label.textContent = file.path;

    button.append(icon, label);
    item.append(button);
    list.append(item);
  }

  fileList.append(list);
}

function highlightSelection(selectedFileId: string | null, fileList: HTMLElement): void {
  for (const button of fileList.querySelectorAll<HTMLButtonElement>('button[data-file-id]')) {
    applySelection(button, button.dataset.fileId === selectedFileId);
  }
}

function applySelection(button: HTMLButtonElement, selected: boolean): void {
  button.classList.toggle('is-selected', selected);
  if (selected) {
    button.setAttribute('aria-current', 'true');
  } else {
    button.removeAttribute('aria-current');
  }
}

async function handleCreateFile(
  elements: ExplorerElements,
  store: ProjectStore,
): Promise<void> {
  const path = elements.newFilePath.value.trim();
  if (!path) {
    elements.newFileError.textContent = 'Enter a file path.';
    return;
  }

  elements.newFileSubmit.disabled = true;
  elements.newFileError.textContent = '';

  try {
    await store.createFile(path, createDefaultContent(path));
    closeDialog(elements.newFileDialog);
  } catch (error) {
    elements.newFileError.textContent = toErrorMessage(error);
  } finally {
    elements.newFileSubmit.disabled = false;
  }
}

async function handleRenameFile(
  elements: ExplorerElements,
  store: ProjectStore,
): Promise<void> {
  const selectedFile = getSelectedFile(store.getState());
  const path = elements.renamePath.value.trim();

  if (!selectedFile) {
    return;
  }

  if (!path) {
    elements.renameError.textContent = 'Enter a file path.';
    return;
  }

  elements.renameSubmit.disabled = true;
  elements.renameError.textContent = '';

  try {
    await store.renameFile(selectedFile.id, path);
    closeDialog(elements.renameDialog);
  } catch (error) {
    elements.renameError.textContent = toErrorMessage(error);
  } finally {
    elements.renameSubmit.disabled = false;
  }
}

async function handleDeleteFile(
  elements: ExplorerElements,
  store: ProjectStore,
): Promise<void> {
  const selectedFile = getSelectedFile(store.getState());
  if (!selectedFile) {
    return;
  }

  elements.deleteSubmit.disabled = true;

  try {
    await store.deleteFile(selectedFile.id);
    closeDialog(elements.deleteDialog);
  } catch (error) {
    store.clearError();
    closeDialog(elements.deleteDialog);
    elements.errorMessage.textContent = toErrorMessage(error);
    elements.errorBanner.hidden = false;
  } finally {
    elements.deleteSubmit.disabled = false;
  }
}

async function handleProjectNameChange(
  elements: ExplorerElements,
  store: ProjectStore,
): Promise<void> {
  const name = elements.projectName.value.trim();
  if (!name) {
    elements.projectName.value = store.getState().project?.name ?? '';
    return;
  }

  try {
    await store.setProjectName(name);
  } catch {
    elements.projectName.value = store.getState().project?.name ?? '';
  }
}

function getSelectedFile(state: ProjectState) {
  if (!state.project || !state.selectedFileId) {
    return null;
  }

  return state.project.files.find((file) => file.id === state.selectedFileId) ?? null;
}

function createDefaultContent(path: string): string {
  const extension = getFileExtension(path);

  if (extension === '.html') {
    return '<!doctype html>\n<html lang="en">\n  <head>\n    <meta charset="UTF-8" />\n    <meta name="viewport" content="width=device-width, initial-scale=1.0" />\n    <title>New page</title>\n  </head>\n  <body>\n    <h1>New page</h1>\n  </body>\n</html>\n';
  }

  if (extension === '.css') {
    return '/* Add styles here. */\n';
  }

  if (extension === '.svg') {
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">\n  \n</svg>\n';
  }

  return "'use strict';\n";
}

function openDialog(dialog: HTMLDialogElement): void {
  if (typeof dialog.showModal === 'function') {
    dialog.showModal();
  } else {
    dialog.setAttribute('open', '');
  }
}

function closeDialog(dialog: HTMLDialogElement): void {
  if (typeof dialog.close === 'function') {
    dialog.close();
  } else {
    dialog.removeAttribute('open');
  }
}

function toErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'An unexpected error occurred.';
}

function formatStorageKind(kind: ProjectRepositoryKind): string {
  switch (kind) {
    case 'indexeddb':
      return 'Saved on this device';
    case 'localstorage':
      return 'Saved locally (fallback)';
    case 'memory':
      return 'Temporary storage';
  }
}

function getElements(root: HTMLElement): ExplorerElements {
  return {
    statusBadge: getElement(root, '[data-status-badge]'),
    backendStatus: getElement(root, '[data-backend-status]'),
    saveState: getElement(root, '[data-save-state]'),
    errorBanner: getElement(root, '[data-error-banner]'),
    errorMessage: getElement(root, '[data-error-message]'),
    dismissErrorButton: getElement(root, '[data-dismiss-error]'),
    projectName: getElement(root, '[data-project-name]'),
    fileCount: getElement(root, '[data-file-count]'),
    fileList: getElement(root, '[data-file-list]'),
    storageLabel: getElement(root, '[data-storage-label]'),
    newFileButton: getElement(root, '[data-new-file]'),
    renameButton: getElement(root, '[data-rename-file]'),
    deleteButton: getElement(root, '[data-delete-file]'),
    undoButton: getElement(root, '[data-undo]'),
    redoButton: getElement(root, '[data-redo]'),
    openCodeButton: getElement(root, '[data-open-code]'),
    openLearnButton: getElement(root, '[data-open-learn]'),
    openPreviewButton: getElement(root, '[data-open-preview]'),
    homeMain: getElement(root, '[data-home-main]'),
    filesDrawer: getElement(root, '[data-files-drawer]'),
    toggleFilesButton: getElement(root, '[data-toggle-files]'),
    fileTabName: getElement(root, '[data-file-tab-name]'),
    fileTabIcon: getElement(root, '[data-file-tab-icon]'),
    selectedFileTitle: getElement(root, '[data-selected-file-title]'),
    selectedFilePath: getElement(root, '[data-selected-file-path]'),
    selectedFileType: getElement(root, '[data-selected-file-type]'),
    emptySelection: getElement(root, '[data-empty-selection]'),
    codePanel: getElement(root, '[data-code-panel]'),
    previewPanel: getElement(root, '[data-preview-panel]'),
    learnPanel: getElement(root, '[data-learn-panel]'),
    newFileDialog: getElement(root, '[data-new-file-dialog]'),
    newFileForm: getElement(root, '[data-new-file-form]'),
    newFilePath: getElement(root, '[data-new-file-path]'),
    newFileError: getElement(root, '[data-new-file-error]'),
    newFileSubmit: getElement(root, '[data-new-file-submit]'),
    renameDialog: getElement(root, '[data-rename-dialog]'),
    renameForm: getElement(root, '[data-rename-form]'),
    renamePath: getElement(root, '[data-rename-path]'),
    renameError: getElement(root, '[data-rename-error]'),
    renameSubmit: getElement(root, '[data-rename-submit]'),
    deleteDialog: getElement(root, '[data-delete-dialog]'),
    deletePath: getElement(root, '[data-delete-path]'),
    deleteSubmit: getElement(root, '[data-delete-submit]'),
  };
}

function getElement<T extends Element>(root: HTMLElement, selector: string): T {
  const element = root.querySelector<T>(selector);
  if (!element) {
    throw new Error(`Missing required interface element: ${selector}`);
  }
  return element;
}

function createShellMarkup(): string {
  return `
    <div class="app-shell">
      <header class="app-header">
        <div class="brand">
          <span class="brand-mark" aria-hidden="true">D</span>
          <div>
            <strong>Domain</strong>
            <span>Code editor</span>
          </div>
        </div>
        <div class="header-status">
          <span class="backend-status" data-backend-status data-state="checking">Checking</span>
          <span class="status-badge" data-status-badge data-state="loading">Loading</span>
          <span class="save-state" data-save-state data-state="saved"></span>
          <button
            class="icon-button"
            type="button"
            data-settings
            aria-label="Pengaturan"
            title="Pengaturan"
          >⚙</button>
        </div>
      </header>

      <div class="error-banner" data-error-banner role="alert" hidden>
        <span data-error-message></span>
        <button type="button" data-dismiss-error aria-label="Dismiss error">×</button>
      </div>

      <div class="workspace-grid">
        <aside class="file-panel" aria-label="Project files">
          <div class="project-summary">
            <label for="project-name">Project</label>
            <input
              id="project-name"
              data-project-name
              type="text"
              maxlength="80"
              autocomplete="off"
              spellcheck="false"
            />
            <div class="project-meta">
              <span data-file-count>0 files</span>
              <span data-storage-label></span>
            </div>
          </div>

          <div class="phase-note">
            <strong>Autosave</strong>
            <span>Everything you change is saved on this device automatically.</span>
          </div>
        </aside>

        <main class="workspace" data-home-main aria-label="Halaman utama">
          <div class="selected-heading home-heading" hidden>
            <div class="file-type-badge" data-selected-file-type>HTML</div>
            <div>
              <h1 data-selected-file-title>No file selected</h1>
              <p data-selected-file-path></p>
            </div>
          </div>

          <div class="home-menus">
            <button type="button" class="home-menu home-menu--primary" data-open-learn>
              <span class="home-menu-icon" aria-hidden="true">📖</span>
              <span class="home-menu-text">
                <strong>Belajar <span class="home-menu-badge">Fitur utama · v0.0.1</span></strong>
                <small>Penjelasan dalam tiap baris kodemu + tanya bebas</small>
              </span>
              <span class="home-menu-arrow" aria-hidden="true">›</span>
            </button>
            <button type="button" class="home-menu" data-open-code>
              <span class="home-menu-icon" aria-hidden="true">💻</span>
              <span class="home-menu-text">
                <strong>Code</strong>
                <small>Tulis & edit kode satu layar penuh</small>
              </span>
              <span class="home-menu-arrow" aria-hidden="true">›</span>
            </button>
          </div>

          <section class="empty-state" data-empty-selection>
            <span class="empty-state-icon" aria-hidden="true">{ }</span>
            <h2>Select a project file</h2>
            <p>Pick a file, or create a new one to get started.</p>
          </section>
        </main>
      </div>

      <section class="page code-panel" data-code-panel hidden aria-label="Code editor">

            <div class="page-bar">
              <button class="icon-button" type="button" data-back-home aria-label="Kembali ke halaman utama">←</button>
              <button class="icon-button" type="button" data-toggle-files aria-label="Daftar file" title="File">☰</button>
              <button class="icon-button" type="button" data-toggle-readonly aria-label="Mode lihat saja" title="Mode lihat saja" aria-pressed="false">✎</button>
              <div class="page-title-block">
                <span class="page-file-name" data-editor-path>—</span>
                <span class="page-file-sub" data-editor-sub></span>
              </div>
              <span class="page-spacer"></span>
              <button class="icon-button" type="button" data-undo aria-label="Undo" title="Undo" disabled>↶</button>
              <button class="icon-button" type="button" data-redo aria-label="Redo" title="Redo" disabled>↷</button>
              <button class="play-button" type="button" data-open-preview aria-label="Preview" title="Preview">▶</button>
            </div>
            <div class="file-tabs" aria-label="Tab file terbuka">
              <span class="file-tab is-active">
                <span class="file-tab-icon" data-file-tab-icon aria-hidden="true">HT</span>
                <span class="file-tab-name" data-file-tab-name>index.html</span>
                <button type="button" class="file-tab-delete" data-delete-tab aria-label="Hapus file ini" title="Hapus file ini">🗑</button>
                <button type="button" class="file-tab-close" data-back-home aria-label="Tutup file, kembali ke halaman utama">×</button>
              </span>
            </div>
            <div class="files-drawer" data-files-drawer hidden>
              <div class="file-toolbar">
                <button class="button button--primary" type="button" data-new-file>
                  <span aria-hidden="true">＋</span> New file
                </button>
                <button class="button button--quiet" type="button" data-rename-file disabled>
                  Rename
                </button>
                <button class="button button--danger-quiet" type="button" data-delete-file disabled>
                  🗑 Hapus
                </button>
              </div>
              <div class="file-list" data-file-list></div>
            </div>
            <div class="editor-body">
              <div class="line-gutter" data-line-gutter aria-hidden="true"></div>
              <textarea
                data-code-input
                aria-label="File contents"
                spellcheck="false"
                autocapitalize="off"
                autocomplete="off"
                autocorrect="off"
                wrap="off"
              ></textarea>
            </div>
            <div class="keybar" aria-label="Tombol pintas editor">
              <button type="button" data-key-action="tab" title="Tab">↹</button>
              <button type="button" data-key-action="left" title="Kursor kiri">←</button>
              <button type="button" data-key-action="up" title="Kursor atas">↑</button>
              <button type="button" data-key-action="down" title="Kursor bawah">↓</button>
              <button type="button" data-key-action="right" title="Kursor kanan">→</button>
              <span class="keybar-spacer"></span>
              <button type="button" data-key-action="save" title="Simpan sekarang">💾</button>
            </div>
            <div class="editor-status">
              <span data-editor-status></span>
              <span data-char-count></span>
            </div>
          </section>

      <section class="page preview-panel" data-preview-panel hidden aria-label="Preview">
        <div class="page-bar">
          <button class="icon-button" type="button" data-back-code aria-label="Kembali ke Code">←</button>
          <span class="page-title">Preview</span>
        </div>
        <div class="preview-body">
            <iframe
              data-preview-frame
              title="Project preview"
              sandbox="allow-scripts"
              referrerpolicy="no-referrer"
            ></iframe>
            <div class="preview-loading" data-preview-loading hidden>
              <span class="preview-spinner" aria-hidden="true"></span>
              <span>Memuat preview…</span>
            </div>
        </div>
          </section>

      <section class="page learn-page" data-learn-panel hidden aria-label="Penjelasan untuk belajar">
        <div class="page-bar">
          <button class="icon-button" type="button" data-back-home aria-label="Kembali ke halaman utama">←</button>
          <span class="page-title">Belajar</span>
        </div>
            <details class="learn-panel" open>
              <summary>💡 Penjelasan untuk Belajar</summary>
              <div class="learn-current" data-learn-current></div>
              <p class="learn-count" data-learn-count></p>
              <div class="learn-chips" data-learn-chips aria-label="Pertanyaan cepat dari file ini"></div>
              <form class="learn-ask" data-learn-ask-form>
                <input
                  type="text"
                  data-learn-question
                  placeholder="Tanya soal kode ini… mis. apa itu flex?"
                  aria-label="Tanya soal kode ini"
                  autocomplete="off"
                />
                <button type="submit" class="button button--primary learn-ask-button">Tanya</button>
              </form>
              <div class="learn-answer" data-learn-answer></div>
              <ul class="learn-list" data-learn-list></ul>
            </details>
            <p class="learn-hint">Baris yang dijelaskan mengikuti posisi kursor terakhirmu di halaman Code.</p>
      </section>
    </div>

    <dialog data-new-file-dialog>
      <form data-new-file-form>
        <div class="dialog-heading">
          <h2>Create file</h2>
          <button class="dialog-close" type="button" data-close-dialog aria-label="Close">×</button>
        </div>
        <label for="new-file-path">Project-relative path</label>
        <input
          id="new-file-path"
          data-new-file-path
          type="text"
          placeholder="components/card.js"
          autocomplete="off"
          spellcheck="false"
        />
        <p class="field-hint">Supported extensions: .html, .css, .js, and .svg</p>
        <p class="form-error" data-new-file-error role="alert"></p>
        <div class="dialog-actions">
          <button class="button button--quiet" type="button" data-close-dialog>Cancel</button>
          <button class="button button--primary" type="submit" data-new-file-submit>Create file</button>
        </div>
      </form>
    </dialog>

    <dialog data-rename-dialog>
      <form data-rename-form>
        <div class="dialog-heading">
          <h2>Rename file</h2>
          <button class="dialog-close" type="button" data-close-dialog aria-label="Close">×</button>
        </div>
        <label for="rename-path">Project-relative path</label>
        <input
          id="rename-path"
          data-rename-path
          type="text"
          autocomplete="off"
          spellcheck="false"
        />
        <p class="form-error" data-rename-error role="alert"></p>
        <div class="dialog-actions">
          <button class="button button--quiet" type="button" data-close-dialog>Cancel</button>
          <button class="button button--primary" type="submit" data-rename-submit>Rename</button>
        </div>
      </form>
    </dialog>

    <dialog data-delete-dialog>
      <div class="dialog-heading">
        <h2>Delete file?</h2>
        <button class="dialog-close" type="button" data-close-dialog aria-label="Close">×</button>
      </div>
      <p class="delete-message">
        This removes <strong data-delete-path></strong> from the local project.
      </p>
      <div class="dialog-actions">
        <button class="button button--quiet" type="button" data-close-dialog>Cancel</button>
        <button class="button button--danger" type="button" data-delete-submit>Delete file</button>
      </div>
    </dialog>

    <dialog data-settings-dialog>
      <div class="dialog-heading">
        <h2>Pengaturan</h2>
        <button class="dialog-close" type="button" data-close-dialog aria-label="Tutup">×</button>
      </div>

      <div class="settings-body">
        <section class="settings-group">
          <h3>Tampilan</h3>
          <div class="segmented segmented--wide" role="group" aria-label="Tema" data-theme-group>
            <button type="button" data-theme-choice="light" data-active="false">Terang</button>
            <button type="button" data-theme-choice="dark" data-active="false">Gelap</button>
            <button type="button" data-theme-choice="system" data-active="true">Otomatis</button>
          </div>
          <p class="field-hint">Gelap = mode malam bergaya terminal.</p>
        </section>

        <section class="settings-group">
          <h3>Editor</h3>
          <span class="settings-label">Ukuran font</span>
          <div class="segmented segmented--wide" role="group" aria-label="Ukuran font" data-size-group>
            <button type="button" data-size="12" data-active="false">12</button>
            <button type="button" data-size="13" data-active="true">13</button>
            <button type="button" data-size="14" data-active="false">14</button>
            <button type="button" data-size="15" data-active="false">15</button>
            <button type="button" data-size="16" data-active="false">16</button>
          </div>
          <label class="settings-toggle">
            <input type="checkbox" data-word-wrap />
            <span>Bungkus baris panjang</span>
          </label>
        </section>

        <section class="settings-group">
          <h3>Daftar shortcut</h3>
          <div class="segmented segmented--wide" role="group" aria-label="Bahasa" data-language-group>
            <button type="button" data-language="html" data-active="true">HTML</button>
            <button type="button" data-language="css" data-active="false">CSS</button>
            <button type="button" data-language="js" data-active="false">JS</button>
            <button type="button" data-language="svg" data-active="false">SVG</button>
          </div>
          <div class="shortcut-list" data-shortcut-list></div>
        </section>
      </div>

      <div class="dialog-actions">
        <button class="button button--quiet" type="button" data-reset-settings>Reset</button>
        <button class="button button--primary" type="button" data-close-dialog>Tutup</button>
      </div>
    </dialog>
  `;
}
