import type { Project } from '../core/project-model';

const DATABASE_NAME = 'ai-code-editor';
const DATABASE_VERSION = 1;
const PROJECT_STORE = 'projects';
const CURRENT_PROJECT_KEY = 'current';

export type ProjectRepositoryKind = 'indexeddb' | 'localstorage' | 'memory';

export interface ProjectRepository {
  readonly kind: ProjectRepositoryKind;
  load(): Promise<Project | null>;
  save(project: Project): Promise<void>;
}

function isProject(value: unknown): value is Project {
  if (!value || typeof value !== 'object') {
    return false;
  }

  const candidate = value as Partial<Project>;
  return (
    typeof candidate.id === 'string' &&
    typeof candidate.name === 'string' &&
    typeof candidate.createdAt === 'number' &&
    typeof candidate.updatedAt === 'number' &&
    Array.isArray(candidate.files) &&
    candidate.files.every(
      (file) =>
        file !== null &&
        typeof file === 'object' &&
        typeof file.id === 'string' &&
        typeof file.path === 'string' &&
        typeof file.content === 'string' &&
        typeof file.createdAt === 'number' &&
        typeof file.updatedAt === 'number',
    )
  );
}

export class IndexedDbProjectRepository implements ProjectRepository {
  readonly kind = 'indexeddb' as const;

  private databasePromise: Promise<IDBDatabase> | null = null;

  private openDatabase(): Promise<IDBDatabase> {
    if (this.databasePromise) {
      return this.databasePromise;
    }

    this.databasePromise = new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION);

      request.onupgradeneeded = () => {
        const database = request.result;
        if (!database.objectStoreNames.contains(PROJECT_STORE)) {
          database.createObjectStore(PROJECT_STORE);
        }
      };

      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error ?? new Error('Unable to open IndexedDB.'));
      request.onblocked = () => reject(new Error('IndexedDB upgrade was blocked by another tab.'));
    });

    return this.databasePromise;
  }

  async load(): Promise<Project | null> {
    const database = await this.openDatabase();

    return new Promise<Project | null>((resolve, reject) => {
      const transaction = database.transaction(PROJECT_STORE, 'readonly');
      const request = transaction.objectStore(PROJECT_STORE).get(CURRENT_PROJECT_KEY);

      request.onsuccess = () => {
        const value: unknown = request.result;
        resolve(isProject(value) ? value : null);
      };
      request.onerror = () => reject(request.error ?? new Error('Unable to load the project.'));
      transaction.onabort = () =>
        reject(transaction.error ?? new Error('Unable to load the project.'));
    });
  }

  async save(project: Project): Promise<void> {
    const database = await this.openDatabase();

    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(PROJECT_STORE, 'readwrite');
      transaction.objectStore(PROJECT_STORE).put(structuredClone(project), CURRENT_PROJECT_KEY);

      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error ?? new Error('Unable to save the project.'));
      transaction.onabort = () => reject(transaction.error ?? new Error('Unable to save the project.'));
    });
  }
}

export class LocalStorageProjectRepository implements ProjectRepository {
  readonly kind = 'localstorage' as const;

  constructor(private readonly storageKey = `${DATABASE_NAME}:${CURRENT_PROJECT_KEY}`) {}

  async load(): Promise<Project | null> {
    const serialized = localStorage.getItem(this.storageKey);
    if (!serialized) {
      return null;
    }

    const value: unknown = JSON.parse(serialized);
    return isProject(value) ? value : null;
  }

  async save(project: Project): Promise<void> {
    localStorage.setItem(this.storageKey, JSON.stringify(project));
  }
}

export class ResilientProjectRepository implements ProjectRepository {
  private usePrimary = true;

  constructor(
    private readonly primary: ProjectRepository,
    private readonly fallback: ProjectRepository,
  ) {}

  get kind(): ProjectRepositoryKind {
    return this.usePrimary ? this.primary.kind : this.fallback.kind;
  }

  async load(): Promise<Project | null> {
    try {
      return await this.primary.load();
    } catch {
      this.usePrimary = false;
      return this.fallback.load();
    }
  }

  async save(project: Project): Promise<void> {
    if (!this.usePrimary) {
      await this.fallback.save(project);
      return;
    }

    try {
      await this.primary.save(project);
    } catch {
      this.usePrimary = false;
      await this.fallback.save(project);
    }
  }
}

export class MemoryProjectRepository implements ProjectRepository {
  readonly kind = 'memory' as const;

  constructor(private storedProject: Project | null = null) {}

  async load(): Promise<Project | null> {
    return this.storedProject;
  }

  async save(project: Project): Promise<void> {
    this.storedProject = structuredClone(project);
  }
}

export function createDefaultProjectRepository(): ProjectRepository {
  const fallback = new LocalStorageProjectRepository();

  if (typeof indexedDB === 'undefined') {
    return fallback;
  }

  return new ResilientProjectRepository(new IndexedDbProjectRepository(), fallback);
}
