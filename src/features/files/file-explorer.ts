import type { ProjectRepositoryKind } from '../../data/project-repository';
import type { ProjectState, ProjectStore } from '../../core/project-store';
import { compareProjectPaths, getFileExtension } from '../../core/path-utils';
import type { BackendStatus } from '../../services/backend-client';

interface FileExplorerOptions {
  root: HTMLElement;
  store: ProjectStore;
  getStorageKind: () => ProjectRepositoryKind;
}

export interface FileExplorerController {
  setBackendStatus(status: BackendStatus): void;
  destroy(): void;
}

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
  selectedFileTitle: HTMLElement;
  selectedFilePath: HTMLElement;
  selectedFileType: HTMLElement;
  selectedFileContent: HTMLElement;
  emptySelection: HTMLElement;
  filePreview: HTMLElement;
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

export function mountFileExplorer({
  root,
  store,
  getStorageKind,
}: FileExplorerOptions): FileExplorerController {
  root.innerHTML = createShellMarkup();

  const elements = getElements(root);
  elements.storageLabel.textContent = formatStorageKind(getStorageKind());

  const unsubscribe = store.subscribe((state) => render(state, elements, getStorageKind));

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
    const state = store.getState();
    const selectedFile = getSelectedFile(state);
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

  elements.deleteButton.addEventListener('click', () => {
    const state = store.getState();
    const selectedFile = getSelectedFile(state);
    if (!selectedFile) {
      return;
    }

    elements.deletePath.textContent = selectedFile.path;
    openDialog(elements.deleteDialog);
  });

  elements.deleteSubmit.addEventListener('click', () => {
    void handleDeleteFile(elements, store);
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

  elements.dismissErrorButton.addEventListener('click', () => {
    store.clearError();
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

  return {
    setBackendStatus(status: BackendStatus): void {
      elements.backendStatus.dataset.state = status;
      elements.backendStatus.textContent =
        status === 'checking'
          ? 'API checking'
          : status === 'online'
            ? 'API online'
            : 'API offline';
    },
    destroy(): void {
      unsubscribe();
      root.removeEventListener('click', handleDialogClose);
    },
  };
}

function render(
  state: ProjectState,
  elements: ExplorerElements,
  getStorageKind: () => ProjectRepositoryKind,
): void {
  const project = state.project;
  const files = [...(project?.files ?? [])].sort((left, right) =>
    compareProjectPaths(left.path, right.path),
  );
  const selectedFile = getSelectedFile(state);

  elements.projectName.value = project?.name ?? '';
  elements.projectName.disabled = !project || state.isSaving;
  elements.fileCount.textContent = `${files.length} ${files.length === 1 ? 'file' : 'files'}`;
  elements.storageLabel.textContent = formatStorageKind(getStorageKind());

  elements.statusBadge.dataset.state = state.status;
  elements.statusBadge.textContent =
    state.status === 'loading'
      ? 'Loading'
      : state.status === 'error'
        ? 'Unavailable'
        : 'Ready';

  elements.saveState.textContent = state.isSaving
    ? 'Saving locally…'
    : state.status === 'ready'
      ? 'All changes saved'
      : '';

  elements.errorBanner.hidden = !state.error;
  elements.errorMessage.textContent = state.error ?? '';

  elements.newFileButton.disabled = !project || state.isSaving;
  elements.renameButton.disabled = !selectedFile || state.isSaving;
  elements.deleteButton.disabled = !selectedFile || state.isSaving;

  renderFileList(files, selectedFile?.id ?? null, elements.fileList);

  elements.emptySelection.hidden = Boolean(selectedFile);
  elements.filePreview.hidden = !selectedFile;
  elements.selectedFileTitle.textContent = selectedFile?.path ?? 'No file selected';
  elements.selectedFilePath.textContent = selectedFile?.path ?? '';
  elements.selectedFileType.textContent = selectedFile
    ? getFileExtension(selectedFile.path).replace('.', '').toUpperCase()
    : '';
  elements.selectedFileContent.textContent = selectedFile?.content ?? '';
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
    emptyState.textContent = 'No files yet. Create one to begin.';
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
    button.classList.toggle('is-selected', file.id === selectedFileId);
    if (file.id === selectedFileId) {
      button.setAttribute('aria-current', 'true');
    }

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
  const state = store.getState();
  const selectedFile = getSelectedFile(state);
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
  const state = store.getState();
  const selectedFile = getSelectedFile(state);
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
    selectedFileTitle: getElement(root, '[data-selected-file-title]'),
    selectedFilePath: getElement(root, '[data-selected-file-path]'),
    selectedFileType: getElement(root, '[data-selected-file-type]'),
    selectedFileContent: getElement(root, '[data-selected-file-content]'),
    emptySelection: getElement(root, '[data-empty-selection]'),
    filePreview: getElement(root, '[data-file-preview]'),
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
          <span class="brand-mark" aria-hidden="true">A</span>
          <div>
            <strong>AI Code Editor</strong>
            <span>Project workspace</span>
          </div>
        </div>
        <div class="header-status">
          <span class="backend-status" data-backend-status data-state="checking">API checking</span>
          <span class="status-badge" data-status-badge data-state="loading">Loading</span>
          <span class="save-state" data-save-state></span>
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

          <div class="file-toolbar">
            <button class="button button--primary" type="button" data-new-file>
              <span aria-hidden="true">＋</span> New file
            </button>
            <button class="button button--quiet" type="button" data-rename-file disabled>
              Rename
            </button>
            <button class="button button--danger-quiet" type="button" data-delete-file disabled>
              Delete
            </button>
          </div>

          <div class="file-list" data-file-list></div>

          <div class="phase-note">
            <strong>Phase 1</strong>
            <span>Project files and local persistence are ready. The code editor follows next.</span>
          </div>
        </aside>

        <main class="workspace" aria-label="Selected file">
          <div class="workspace-header">
            <div class="selected-heading">
              <div class="file-type-badge" data-selected-file-type">HTML</div>
              <div>
                <h1 data-selected-file-title>No file selected</h1>
                <p data-selected-file-path></p>
              </div>
            </div>
          </div>

          <section class="empty-state" data-empty-selection>
            <span class="empty-state-icon" aria-hidden="true">{ }</span>
            <h2>Select a project file</h2>
            <p>File contents will appear here. Syntax editing is intentionally deferred to Phase 2.</p>
          </section>

          <section class="preview-panel" data-file-preview hidden>
            <div class="preview-toolbar">
              <span>Read-only preview</span>
              <span>Manual editing arrives in Phase 2</span>
            </div>
            <pre><code data-selected-file-content></code></pre>
          </section>
        </main>
      </div>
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
        <p class="field-hint">Supported extensions: .html, .css, and .js</p>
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
  `;
}
