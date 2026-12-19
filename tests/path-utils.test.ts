import { describe, expect, it } from 'vitest';
import {
  InvalidProjectPathError,
  assertSupportedFilePath,
  compareProjectPaths,
  getFileExtension,
  getFileName,
  getParentPath,
  normalizeProjectPath,
} from '../src/core/path-utils';

describe('project path utilities', () => {
  it('normalizes valid project-relative paths', () => {
    expect(normalizeProjectPath('  ./components//card.js  ')).toBe('components/card.js');
    expect(normalizeProjectPath('styles\\main.css')).toBe('styles/main.css');
    expect(normalizeProjectPath('index.html/')).toBe('index.html');
  });

  it('rejects paths that could escape the project', () => {
    expect(() => normalizeProjectPath('../secret.js')).toThrow(InvalidProjectPathError);
    expect(() => normalizeProjectPath('components/../../secret.js')).toThrow(
      InvalidProjectPathError,
    );
    expect(() => normalizeProjectPath('/absolute.js')).toThrow(InvalidProjectPathError);
    expect(() => normalizeProjectPath('   ')).toThrow(InvalidProjectPathError);
  });

  it('supports only HTML, CSS, and JavaScript files', () => {
    expect(assertSupportedFilePath('index.html')).toBe('index.html');
    expect(assertSupportedFilePath('styles/main.css')).toBe('styles/main.css');
    expect(assertSupportedFilePath('scripts/app.js')).toBe('scripts/app.js');
    expect(() => assertSupportedFilePath('notes.txt')).toThrow(InvalidProjectPathError);
    expect(() => assertSupportedFilePath('component.tsx')).toThrow(InvalidProjectPathError);
  });

  it('extracts file metadata', () => {
    expect(getFileExtension('scripts/app.js')).toBe('.js');
    expect(getFileName('scripts/app.js')).toBe('app.js');
    expect(getParentPath('scripts/app.js')).toBe('scripts');
    expect(getParentPath('index.html')).toBe('');
  });

  it('sorts paths by folder and file name', () => {
    const paths = ['scripts/app.js', 'index.html', 'scripts/api.js', 'styles/main.css'];
    expect([...paths].sort(compareProjectPaths)).toEqual([
      'index.html',
      'scripts/api.js',
      'scripts/app.js',
      'styles/main.css',
    ]);
  });
});
