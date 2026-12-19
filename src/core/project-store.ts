import type { ProjectRepository } from '../data/project-repository';
import { Engine, createEngine } from './engine';
import {
  cloneProject,
  createFileId,
  type Project,
  type ProjectFile,
} from './project-model';
import { assertSupportedFilePath } from './path-utils';
import { toErrorMessage } from './engine/errors';

export { toErrorMessage };

export type ProjectStatus = 'loading' | 'ready' | 'error';

export interface ProjectState {
  status: ProjectStatus;
  project: Project | null;
  selectedFileId: string | null;
  isSaving: boolean;
  error: string | null;
  /** Increments on every successful persisted change. Drives derived views. */
  revision: number;
  canUndo: boolean;
  canRedo: boolean;
}

type ProjectStateListener = (state: ProjectState) => void;
type ProjectFactory = () => Project;

const INITIAL_STATE: ProjectState = {
  status: 'loading',
  project: null,
  selectedFileId: null,
  isSaving: false,
  error: null,
  revision: 0,
  canUndo: false,
  canRedo: false,
};

/**
 * Single source of truth for the project.
 *
 * Every mutation is serialised through one queue, validated by the engine's
 * pipelines, recorded in the audit trail, and only then written. The pre-change
 * snapshot is pushed onto the history stack *after* a successful write, so a
 * failed save can never leave a phantom undo step behind.
 */
export class ProjectStore {
  private state: ProjectState = INITIAL_STATE;

  private readonly listeners = new Set<ProjectStateListener>();
  private operationQueue: Promise<void> = Promise.resolve();

  /** Hidden subsystems: validation order, history, audit, events, telemetry. */
  readonly engine: Engine;

  constructor(
    private readonly repository: ProjectRepository,
    private readonly createProject: ProjectFactory,
    engine: Engine = createEngine(),
  ) {
    this.engine = engine;
  }

  getState(): ProjectState {
    return this.state;
  }

  subscribe(listener: ProjectStateListener): () => void {
    this.listeners.add(listener);
    listener(this.state);

    return () => {
      this.listeners.delete(listener);
    };
  }

  async initialize(): Promise<void> {
    this.engine.history.clear();
    this.engine.audit.clear();
    this.publish({ status: 'loading', error: null });

    try {
      const storedProject = await this.repository.load();
      const project = storedProject ?? this.createProject();

      if (!storedProject) {
        await this.repository.save(project);
        this.engine.audit.record('project:created', project.name, 'applied');
      } else {
        this.engine.audit.record('project:loaded', project.name, 'applied');
      }

      this.publish({
        status: 'ready',
        project,
        selectedFileId: project.files[0]?.id ?? null,
        isSaving: false,
        error: null,
        revision: 0,
      });

      this.engine.events.emit('project:initialized', { fileCount: project.files.length });
      this.engine.telemetry.increment('project.initialized');
    } catch (error) {
      this.publish({
        status: 'error',
        project: null,
        selectedFileId: null,
        isSaving: false,
        error: toErrorMessage(error),
      });
      this.engine.audit.record('project:load', '-', 'failed', toErrorMessage(error));
      this.engine.events.emit('storage:failed', { message: toErrorMessage(error) });
    }
  }

  selectFile(fileId: string | null): void {
    const project = this.state.project;
    const selectedFileId =
      fileId && project?.files.some((file) => file.id === fileId) ? fileId : null;

    this.publish({ selectedFileId });
  }

  clearError(): void {
    this.publish({ error: null });
  }

  createFile(path: string, content = ''): Promise<ProjectFile> {
    return this.enqueue(async () => {
      const project = this.requireProject();

      let normalizedPath: string;
      try {
        normalizedPath = assertSupportedFilePath(path);
        this.engine.contentValidation.run(content, { source: 'create-file' });
      } catch (error) {
        return this.reject('file:create', path, error);
      }

      if (project.files.some((file) => file.path === normalizedPath)) {
        return this.reject(
          'file:create',
          normalizedPath,
          new Error(`A file named "${normalizedPath}" already exists.`),
        );
      }

      const before = cloneProject(project);
      const now = Date.now();
      const file: ProjectFile = {
        id: createFileId(),
        path: normalizedPath,
        content,
        createdAt: now,
        updatedAt: now,
      };

      const nextProject = cloneProject(project);
      nextProject.files.push(file);
      nextProject.updatedAt = now;

      try {
        this.engine.projectValidation.run(nextProject, { source: 'create-file' });
      } catch (error) {
        return this.reject('file:create', normalizedPath, error);
      }

      await this.persist(nextProject, file.id);
      this.engine.history.record('Create file', before);
      this.engine.audit.record('file:create', normalizedPath, 'applied');
      this.engine.telemetry.increment('file.created');
      this.engine.events.emit('file:created', { path: normalizedPath });
      this.emitChange('file:created', nextProject);

      return file;
    });
  }

  updateFile(fileId: string, content: string): Promise<ProjectFile> {
    return this.enqueue(async () => {
      const project = this.requireProject();
      const existingFile = project.files.find((file) => file.id === fileId);

      if (!existingFile) {
        return this.reject('file:update', fileId, new Error('The selected file no longer exists.'));
      }

      try {
        this.engine.contentValidation.run(content, { source: 'update-file' });
      } catch (error) {
        return this.reject('file:update', existingFile.path, error);
      }

      const before = cloneProject(project);
      const nextProject = cloneProject(project);
      const nextFile = nextProject.files.find((file) => file.id === fileId);
      if (!nextFile) {
        return this.reject('file:update', existingFile.path, new Error('The selected file no longer exists.'));
      }

      const now = Date.now();
      nextFile.content = content;
      nextFile.updatedAt = now;
      nextProject.updatedAt = now;

      try {
        this.engine.projectValidation.run(nextProject, { source: 'update-file' });
      } catch (error) {
        return this.reject('file:update', existingFile.path, error);
      }

      // Selection is preserved: an autosave for a file the user has already
      // left must not drag their focus back to it.
      await this.persist(nextProject, this.state.selectedFileId ?? fileId);
      // Typing bursts coalesce: one undo step per pause, not per keystroke.
      this.engine.history.record('Edit file', before, `content:${fileId}`);
      this.engine.audit.record('file:update', nextFile.path, 'applied');
      this.engine.telemetry.increment('file.updated');
      this.engine.events.emit('file:updated', { path: nextFile.path });
      this.emitChange('file:updated', nextProject);

      return nextFile;
    });
  }

  renameFile(fileId: string, nextPath: string): Promise<ProjectFile> {
    return this.enqueue(async () => {
      const project = this.requireProject();
      const existingFile = project.files.find((file) => file.id === fileId);

      if (!existingFile) {
        return this.reject('file:rename', fileId, new Error('The selected file no longer exists.'));
      }

      let normalizedPath: string;
      try {
        normalizedPath = assertSupportedFilePath(nextPath);
      } catch (error) {
        return this.reject('file:rename', existingFile.path, error);
      }

      if (
        project.files.some((file) => file.id !== fileId && file.path === normalizedPath)
      ) {
        return this.reject(
          'file:rename',
          normalizedPath,
          new Error(`A file named "${normalizedPath}" already exists.`),
        );
      }

      const before = cloneProject(project);
      const nextProject = cloneProject(project);
      const nextFile = nextProject.files.find((file) => file.id === fileId);
      if (!nextFile) {
        return this.reject('file:rename', existingFile.path, new Error('The selected file no longer exists.'));
      }

      const now = Date.now();
      nextFile.path = normalizedPath;
      nextFile.updatedAt = now;
      nextProject.updatedAt = now;

      try {
        this.engine.projectValidation.run(nextProject, { source: 'rename-file' });
      } catch (error) {
        return this.reject('file:rename', normalizedPath, error);
      }

      await this.persist(nextProject, fileId);
      this.engine.history.record('Rename file', before);
      this.engine.audit.record('file:rename', normalizedPath, 'applied');
      this.engine.telemetry.increment('file.renamed');
      this.engine.events.emit('file:renamed', { path: normalizedPath });
      this.emitChange('file:renamed', nextProject);

      return nextFile;
    });
  }

  deleteFile(fileId: string): Promise<void> {
    return this.enqueue(async () => {
      const project = this.requireProject();
      const existingFile = project.files.find((file) => file.id === fileId);

      if (!existingFile) {
        return this.reject('file:delete', fileId, new Error('The selected file no longer exists.'));
      }

      const before = cloneProject(project);
      const nextProject = cloneProject(project);
      nextProject.files = nextProject.files.filter((file) => file.id !== fileId);
      nextProject.updatedAt = Date.now();

      const nextSelectedId =
        this.state.selectedFileId === fileId
          ? (nextProject.files[0]?.id ?? null)
          : this.state.selectedFileId;

      await this.persist(nextProject, nextSelectedId);
      this.engine.history.record('Delete file', before);
      this.engine.audit.record('file:delete', existingFile.path, 'applied');
      this.engine.telemetry.increment('file.deleted');
      this.engine.events.emit('file:deleted', { path: existingFile.path });
      this.emitChange('file:deleted', nextProject);
    });
  }

  setProjectName(name: string): Promise<Project> {
    return this.enqueue(async () => {
      const project = this.requireProject();

      try {
        this.engine.nameValidation.run(name, { source: 'project-name' });
      } catch (error) {
        return this.reject('project:rename', name, error);
      }

      const trimmedName = name.trim();
      const before = cloneProject(project);
      const nextProject = cloneProject(project);
      nextProject.name = trimmedName;
      nextProject.updatedAt = Date.now();

      await this.persist(nextProject, this.state.selectedFileId);
      this.engine.history.record('Rename project', before, 'project-name');
      this.engine.audit.record('project:rename', trimmedName, 'applied');
      this.engine.telemetry.increment('project.renamed');
      this.engine.events.emit('project:renamed', { name: trimmedName });
      this.emitChange('project:renamed', nextProject);

      return nextProject;
    });
  }

  /** Rewind one step. Persists the restored snapshot like any other change. */
  undo(): Promise<void> {
    return this.enqueue(async () => {
      const current = this.requireProject();
      const entry = this.engine.history.takeUndo(current);

      if (!entry) {
        return this.reject('history:undo', '-', new Error('Nothing to undo.'));
      }

      try {
        await this.persist(entry.snapshot, this.state.selectedFileId);
      } catch (error) {
        this.engine.history.restoreUndo(entry);
        this.engine.history.popRedo();
        this.engine.audit.record('history:undo', entry.label, 'failed', toErrorMessage(error));
        throw error;
      }

      this.engine.audit.record('history:undo', entry.label, 'applied');
      this.engine.telemetry.increment('history.undo');
      this.emitChange('history:undo', entry.snapshot);
    });
  }

  /** Re-apply the most recently undone change. */
  redo(): Promise<void> {
    return this.enqueue(async () => {
      const current = this.requireProject();
      const entry = this.engine.history.takeRedo(current);

      if (!entry) {
        return this.reject('history:redo', '-', new Error('Nothing to redo.'));
      }

      try {
        await this.persist(entry.snapshot, this.state.selectedFileId);
      } catch (error) {
        this.engine.history.restoreUndo(entry);
        this.engine.history.popRedo();
        this.engine.audit.record('history:redo', entry.label, 'failed', toErrorMessage(error));
        throw error;
      }

      this.engine.audit.record('history:redo', entry.label, 'applied');
      this.engine.telemetry.increment('history.redo');
      this.emitChange('history:redo', entry.snapshot);
    });
  }

  private requireProject(): Project {
    const project = this.state.project;
    if (!project) {
      throw new Error('The project is not ready yet.');
    }

    return project;
  }

  /**
   * Records a rejected mutation without touching state, then rethrows so the
   * caller's form-level error handling still runs.
   */
  private reject(action: string, target: string, error: unknown): never {
    const message = toErrorMessage(error);
    this.engine.audit.record(action, target, 'rejected', message);
    this.engine.telemetry.increment('validation.rejected');
    this.engine.events.emit('engine:rejected', { action, message });
    throw error;
  }

  private async persist(project: Project, selectedFileId: string | null): Promise<void> {
    this.publish({ isSaving: true, error: null });

    try {
      await this.repository.save(project);
    } catch (error) {
      const message = toErrorMessage(error);
      this.publish({
        isSaving: false,
        error: `Changes were not saved: ${message}`,
      });
      this.engine.audit.record('storage:save', project.name, 'failed', message);
      this.engine.events.emit('storage:failed', { message });
      throw error;
    }

    // A restored snapshot may not contain the file that was selected, so the
    // selection is re-validated rather than trusted.
    const safeSelection =
      selectedFileId && project.files.some((file) => file.id === selectedFileId)
        ? selectedFileId
        : (project.files[0]?.id ?? null);

    this.publish({
      status: 'ready',
      project,
      selectedFileId: safeSelection,
      isSaving: false,
      error: null,
      revision: this.state.revision + 1,
    });
  }

  private emitChange(reason: string, project: Project): void {
    this.engine.events.emit('project:changed', {
      reason,
      fileCount: project.files.length,
      revision: this.state.revision,
    });
    this.engine.events.emit('history:changed', {
      canUndo: this.engine.history.canUndo,
      canRedo: this.engine.history.canRedo,
    });
  }

  private enqueue<T>(operation: () => Promise<T>): Promise<T> {
    const result = this.operationQueue.then(operation, operation);
    this.operationQueue = result.then(
      () => undefined,
      () => undefined,
    );
    return result;
  }

  private publish(patch: Partial<ProjectState>): void {
    this.state = {
      ...this.state,
      ...patch,
      canUndo: this.engine.history.canUndo,
      canRedo: this.engine.history.canRedo,
    };

    for (const listener of [...this.listeners]) {
      try {
        listener(this.state);
      } catch {
        // A broken subscriber must never break the store.
      }
    }
  }
}
