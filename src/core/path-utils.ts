import { SUPPORTED_FILE_EXTENSIONS } from './project-model';

const CONTROL_CHARACTER_PATTERN = /[\u0000-\u001f]/;

export class InvalidProjectPathError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InvalidProjectPathError';
  }
}

export function normalizeProjectPath(input: string): string {
  const trimmed = input.trim().replaceAll('\\', '/');
  const withoutPrefix = trimmed.replace(/^(?:\.\/)+/, '');
  const normalized = withoutPrefix.replace(/\/{2,}/g, '/').replace(/\/+$/, '');

  if (!normalized) {
    throw new InvalidProjectPathError('File path cannot be empty.');
  }

  if (normalized.startsWith('/')) {
    throw new InvalidProjectPathError('File path must be relative to the project.');
  }

  const segments = normalized.split('/');
  for (const segment of segments) {
    if (!segment) {
      throw new InvalidProjectPathError('File path contains an empty segment.');
    }

    if (segment === '.' || segment === '..') {
      throw new InvalidProjectPathError('File path cannot contain "." or ".." segments.');
    }

    if (CONTROL_CHARACTER_PATTERN.test(segment)) {
      throw new InvalidProjectPathError('File path contains unsupported characters.');
    }
  }

  return segments.join('/');
}

export function getFileExtension(path: string): string {
  const fileName = getFileName(path);
  const dotIndex = fileName.lastIndexOf('.');
  return dotIndex > 0 ? fileName.slice(dotIndex).toLowerCase() : '';
}

export function isSupportedFilePath(path: string): boolean {
  const extension = getFileExtension(path);
  return (SUPPORTED_FILE_EXTENSIONS as readonly string[]).includes(extension);
}

export function assertSupportedFilePath(path: string): string {
  const normalized = normalizeProjectPath(path);

  if (!isSupportedFilePath(normalized)) {
    throw new InvalidProjectPathError(
      `Unsupported file type. Use ${SUPPORTED_FILE_EXTENSIONS.join(', ')}.`,
    );
  }

  return normalized;
}

export function getFileName(path: string): string {
  const normalized = normalizeProjectPath(path);
  return normalized.slice(normalized.lastIndexOf('/') + 1);
}

export function getParentPath(path: string): string {
  const normalized = normalizeProjectPath(path);
  const slashIndex = normalized.lastIndexOf('/');
  return slashIndex === -1 ? '' : normalized.slice(0, slashIndex);
}

export function compareProjectPaths(left: string, right: string): number {
  const leftDirectory = getParentPath(left);
  const rightDirectory = getParentPath(right);

  if (leftDirectory !== rightDirectory) {
    return leftDirectory.localeCompare(rightDirectory);
  }

  return getFileName(left).localeCompare(getFileName(right), undefined, {
    numeric: true,
    sensitivity: 'base',
  });
}
