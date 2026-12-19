import { describe, expect, it } from 'vitest';
import { ProjectStore } from '../src/core/project-store';
import { createStarterProject } from '../src/core/starter-project';
import {
  MemoryProjectRepository,
  type ProjectRepository,
} from '../src/data/project-repository';
import type { Project } from '../src/core/project-model';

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
});
