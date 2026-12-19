import { describe, expect, it } from 'vitest';
import { ProjectStore } from '../src/core/project-store';
import { createStarterProject } from '../src/core/starter-project';
import {
  MemoryProjectRepository,
  type ProjectRepository,
} from '../src/data/project-repository';
import type { Project } from '../src/core/project-model';
import { PROJECT_LIMITS } from '../src/core/engine';

class ToggleFailureRepository implements ProjectRepository {
  readonly kind = 'memory' as const;
  shouldFail = false;
  private storedProject: Project | null = null;

  async load(): Promise<Project | null> {
    return this.storedProject;
  }

  async save(project: Project): Promise<void> {
    if (this.shouldFail) {
      throw new Error('Storage quota exceeded.');
    }
    this.storedProject = structuredClone(project);
  }
}

async function createReadyStore(repository: ProjectRepository): Promise<ProjectStore> {
  const store = new ProjectStore(repository, createStarterProject);
  await store.initialize();
  return store;
}

describe('project store', () => {
  it('creates and persists the starter project', async () => {
    const repository = new MemoryProjectRepository();
    const store = await createReadyStore(repository);

    expect(store.getState().status).toBe('ready');
    expect(store.getState().project?.files.map((file) => file.path)).toEqual([
      'index.html',
      'styles.css',
      'script.js',
    ]);
    expect(store.getState().selectedFileId).toBe('file-index-html');
  });

  it('creates a file and selects it', async () => {
    const repository = new MemoryProjectRepository();
    const store = await createReadyStore(repository);

    const file = await store.createFile('components/card.js', 'export const card = true;\n');

    expect(file.path).toBe('components/card.js');
    expect(store.getState().project?.files).toHaveLength(4);
    expect(store.getState().selectedFileId).toBe(file.id);

    const reloadedStore = await createReadyStore(repository);
    expect(reloadedStore.getState().project?.files).toHaveLength(4);
  });

  it('rejects duplicate and unsupported file paths', async () => {
    const store = await createReadyStore(new MemoryProjectRepository());

    await expect(store.createFile('index.html')).rejects.toThrow('already exists');
    await expect(store.createFile('notes.txt')).rejects.toThrow('Unsupported file type');
    expect(store.getState().project?.files).toHaveLength(3);
  });

  it('updates file content', async () => {
    const store = await createReadyStore(new MemoryProjectRepository());
    const file = store.getState().project?.files[0];

    expect(file).toBeDefined();
    const updated = await store.updateFile(file!.id, '<h1>Updated</h1>');

    expect(updated.content).toBe('<h1>Updated</h1>');
    expect(store.getState().project?.files[0].content).toBe('<h1>Updated</h1>');
  });

  it('renames a file without changing its content', async () => {
    const store = await createReadyStore(new MemoryProjectRepository());
    const file = store.getState().project?.files.find((item) => item.path === 'script.js');

    expect(file).toBeDefined();
    const renamed = await store.renameFile(file!.id, 'scripts/main.js');

    expect(renamed.path).toBe('scripts/main.js');
    expect(renamed.content).toBe(file!.content);
    expect(store.getState().selectedFileId).toBe(file!.id);
  });

  it('deletes a file and selects a remaining file', async () => {
    const store = await createReadyStore(new MemoryProjectRepository());
    const file = store.getState().project?.files[0];

    expect(file).toBeDefined();
    store.selectFile(file!.id);
    await store.deleteFile(file!.id);

    expect(store.getState().project?.files).toHaveLength(2);
    expect(store.getState().selectedFileId).not.toBe(file!.id);
  });

  it('preserves the last stable state when persistence fails', async () => {
    const repository = new ToggleFailureRepository();
    const store = await createReadyStore(repository);
    const stableProject = store.getState().project;

    repository.shouldFail = true;
    await expect(store.createFile('new-file.js')).rejects.toThrow('Storage quota exceeded.');

    expect(store.getState().project).toEqual(stableProject);
    expect(store.getState().project?.files).toHaveLength(3);
    expect(store.getState().error).toContain('Changes were not saved');
  });

  it('rewinds and replays changes through undo and redo', async () => {
    const store = await createReadyStore(new MemoryProjectRepository());
    const paths = () => store.getState().project?.files.map((item) => item.path) ?? [];

    await store.createFile('one.js');
    await store.createFile('two.js');
    expect(paths()).toHaveLength(5);
    expect(store.getState().canUndo).toBe(true);

    await store.undo();
    expect(paths()).toContain('one.js');
    expect(paths()).not.toContain('two.js');
    expect(store.getState().canRedo).toBe(true);

    await store.undo();
    expect(paths()).toHaveLength(3);
    expect(paths()).not.toContain('one.js');
    expect(store.getState().canUndo).toBe(false);

    await store.redo();
    await store.redo();
    expect(paths()).toHaveLength(5);
    expect(store.getState().canRedo).toBe(false);
    expect(paths()).toEqual(['index.html', 'styles.css', 'script.js', 'one.js', 'two.js']);
  });

  it('collapses a burst of edits into a single undo step', async () => {
    const store = await createReadyStore(new MemoryProjectRepository());
    const file = store.getState().project?.files[0];
    const original = file!.content;

    await store.updateFile(file!.id, `${original}// one`);
    await store.updateFile(file!.id, `${original}// two`);
    await store.updateFile(file!.id, `${original}// three`);

    expect(store.engine.history.undoDepth).toBe(1);

    await store.undo();
    expect(store.getState().project?.files[0].content).toBe(original);
  });

  it('keeps the current selection when saving another file', async () => {
    const store = await createReadyStore(new MemoryProjectRepository());
    const files = store.getState().project?.files ?? [];
    const first = files[0];
    const second = files[1];

    store.selectFile(second.id);
    await store.updateFile(first.id, 'edited elsewhere');

    expect(store.getState().selectedFileId).toBe(second.id);
    expect(store.getState().project?.files[0].content).toBe('edited elsewhere');
  });

  it('does not push a history entry when a write fails', async () => {
    const repository = new ToggleFailureRepository();
    const store = await createReadyStore(repository);

    repository.shouldFail = true;
    await expect(store.createFile('new-file.js')).rejects.toThrow();

    expect(store.getState().canUndo).toBe(false);
    expect(store.engine.history.undoDepth).toBe(0);
    expect(store.engine.audit.count('failed')).toBe(1);
  });

  it('audits rejected mutations without touching state', async () => {
    const store = await createReadyStore(new MemoryProjectRepository());

    await expect(store.createFile('notes.txt')).rejects.toThrow('Unsupported file type');
    await expect(store.setProjectName('   ')).rejects.toThrow('Name cannot be empty');

    expect(store.engine.audit.count('rejected')).toBe(2);
    expect(store.getState().project?.name).toBe('My Web Project');
    expect(store.getState().project?.files).toHaveLength(3);
  });

  it('refuses file content beyond the configured ceiling', async () => {
    const store = await createReadyStore(new MemoryProjectRepository());
    const file = store.getState().project?.files[0];
    const oversized = 'x'.repeat(PROJECT_LIMITS.maxFileUnits + 1);

    await expect(store.updateFile(file!.id, oversized)).rejects.toThrow('too large');
    expect(store.getState().project?.files[0].content).not.toBe(oversized);
    expect(store.engine.audit.latest()?.outcome).toBe('rejected');
  });

  it('keeps history bounded to the configured depth', async () => {
    const store = await createReadyStore(new MemoryProjectRepository());
    const file = store.getState().project?.files[0];

    // Renames never coalesce, so this really does fill the stack.
    for (let index = 0; index < PROJECT_LIMITS.historyDepth + 25; index += 1) {
      await store.renameFile(file!.id, index % 2 === 0 ? 'alpha.js' : 'beta.js');
    }

    const lastIndex = PROJECT_LIMITS.historyDepth + 24;

    expect(store.engine.history.undoDepth).toBe(PROJECT_LIMITS.historyDepth);
    expect(store.engine.audit.count()).toBeLessThanOrEqual(PROJECT_LIMITS.auditDepth);
    expect(store.getState().project?.files[0].path).toBe(
      lastIndex % 2 === 0 ? 'alpha.js' : 'beta.js',
    );
  });
});
