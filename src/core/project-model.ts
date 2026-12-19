export const SUPPORTED_FILE_EXTENSIONS = ['.html', '.css', '.js', '.svg'] as const;

export type SupportedFileExtension = (typeof SUPPORTED_FILE_EXTENSIONS)[number];

export interface ProjectFile {
  id: string;
  path: string;
  content: string;
  createdAt: number;
  updatedAt: number;
}

export interface Project {
  id: string;
  name: string;
  files: ProjectFile[];
  createdAt: number;
  updatedAt: number;
}

export function cloneProject(project: Project): Project {
  return structuredClone(project);
}

export function createFileId(): string {
  const randomPart =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}`;

  return `file-${randomPart}`;
}
