import type { ProjectRepository } from '../data/project-repository';
import {
  cloneProject,
  createFileId,
  type Project,
  type ProjectFile,
} from './project-model';
import { assertSupportedFilePath } from './path-utils';

export type ProjectStatus = 'loading' | 'ready' | 'error';

export interface ProjectState {
  status: ProjectStatus;
  project: Project | null;
  selectedFileId: string | null;
  isSaving: boolean;
  error: string | null;
}

type ProjectStateListener = (state: ProjectState) => void;
type ProjectFactory = () => Project;

export class ProjectStore {
  private state: ProjectState = {
    status: 'loading',
    project: null,
    selectedFileId: null,
    isSaving: false,
    error: null,
  };

  private readonly listeners = new Set<ProjectStateListener>();
  private operationQueue: Promise<void> = Promise.resolve();

  constructor(
    private readonly repository: ProjectRepository,
    private readonly createProject: ProjectFactory,
  ) {}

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
    this.publish({ ...this.state, status: 'loading', error: null });

    try {
      const storedProject = await this.repository.load();
      const project = storedProject ?? this.createProject();

      if (!storedProject) {
        await this.repository.save(project);
      }

      this.publish({
        status: 'ready',
        project,
        selectedFileId: project.files[0]?.id ?? null,
        isSaving: false,
        error: null,
      });
    } catch (error) {
      this.publish({
        status: 'error',
        project: null,
        selectedFileId: null,
        isSaving: false,
        error: toErrorMessage(error),
      });
    }
  }

  selectFile(fileId: string | null): void {
    const project = this.state.project;
    const selectedFileId =
      fileId && project?.files.some((file) => file.id === fileId) ? fileId : null;

    this.publish({ ...this.state, selectedFileId });
  }

  clearError(): void {
    this.publish({ ...this.state, error: null });
  }

  createFile(path: string, content = ''): Promise<ProjectFile> {
    return this.enqueue(async () => {
      const project = this.requireProject();
      const normalizedPath = assertSupportedFilePath(path);

      if (project.files.some((file) => file.path === normalizedPath)) {
        throw new Error(`A file named "${normalizedPath}" already exists.`);
      }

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

      await this.persist(nextProject, file.id);
      return file;
    });
  }

  updateFile(fileId: string, content: string): Promise<ProjectFile> {
    return this.enqueue(async () => {
      const project = this.requireProject();
      const existingFile = project.files.find((file) => file.id === fileId);

      if (!existingFile) {
        throw new Error('The selected file no longer exists.');
      }

      const nextProject = cloneProject(project);
      const nextFile = nextProject.files.find((file) => file.id === fileId);
      if (!nextFile) {
        throw new Error('The selected file no longer exists.');
      }

      const now = Date.now();
      nextFile.content = content;
      nextFile.updatedAt = now;
      nextProject.updatedAt = now;

      await this.persist(nextProject, fileId);
      return nextFile;
    });
  }

  renameFile(fileId: string, nextPath: string): Promise<ProjectFile> {
    return this.enqueue(async () => {
      const project = this.requireProject();
      const existingFile = project.files.find((file) => file.id === fileId);

      if (!existingFile) {
        throw new Error('The selected file no longer exists.');
      }

      const normalizedPath = assertSupportedFilePath(nextPath);
      if (
        project.files.some(
          (file) => file.id !== fileId && file.path === normalizedPath,
        )
      ) {
        throw new Error(`A file named "${normalizedPath}" already exists.`);
      }

      const nextProject = cloneProject(project);
      const nextFile = nextProject.files.find((file) => file.id === fileId);
      if (!nextFile) {
        throw new Error('The selected file no longer exists.');
      }

      const now = Date.now();
      nextFile.path = normalizedPath;
      nextFile.updatedAt = now;
      nextProject.updatedAt = now;

      await this.persist(nextProject, fileId);
      return nextFile;
    });
  }

  deleteFile(fileId: string): Promise<void> {
    return this.enqueue(async () => {
      const project = this.requireProject();
      const existingFile = project.files.find((file) => file.id === fileId);

      if (!existingFile) {
        throw new Error('The selected file no longer exists.');
      }

      const nextProject = cloneProject(project);
      nextProject.files = nextProject.files.filter((file) => file.id !== fileId);
      nextProject.updatedAt = Date.now();

      const nextSelectedId =
        this.state.selectedFileId === fileId
          ? (nextProject.files[0]?.id ?? null)
          : this.state.selectedFileId;

      await this.persist(nextProject, nextSelectedId);
    });
  }

  setProjectName(name: string): Promise<Project> {
    return this.enqueue(async () => {
      const project = this.requireProject();
      const trimmedName = name.trim();

      if (!trimmedName) {
        throw new Error('Project name cannot be empty.');
      }

      const nextProject = cloneProject(project);
      nextProject.name = trimmedName;
      nextProject.updatedAt = Date.now();

      await this.persist(nextProject, this.state.selectedFileId);
      return nextProject;
    });
  }

  private requireProject(): Project {
    const project = this.state.project;
    if (!project) {
      throw new Error('The project is not ready yet.');
    }

    return project;
  }

  private async persist(project: Project, selectedFileId: string | null): Promise<void> {
    this.publish({ ...this.state, isSaving: true, error: null });

    try {
      await this.repository.save(project);
    } catch (error) {
      this.publish({
        ...this.state,
        isSaving: false,
        error: `Changes were not saved: ${toErrorMessage(error)}`,
      });
      throw error;
    }

    this.publish({
      status: 'ready',
      project,
      selectedFileId,
      isSaving: false,
      error: null,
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

  private publish(nextState: ProjectState): void {
    this.state = nextState;
    for (const listener of this.listeners) {
      listener(nextState);
    }
  }
}

function toErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'An unexpected error occurred.';
}
