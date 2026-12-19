import { normalizeProjectPath } from '../path-utils';
import type { ProjectFile } from '../project-model';
import { PROJECT_LIMITS } from './limits';
import { escapeForTagBody, isExternalReference } from './sanitizer';

export interface BundleResult {
  /** Fully assembled HTML document, ready for the sandbox. */
  readonly html: string;
  /** Project paths that were inlined, in the order they were pulled in. */
  readonly inlined: readonly string[];
  /** Non-fatal notes: missing targets, size caps, unresolvable references. */
  readonly warnings: readonly string[];
  readonly units: number;
}

export interface BundleOptions {
  readonly files: readonly ProjectFile[];
  readonly maxDepth?: number;
  readonly maxUnits?: number;
}

const LINK_TAG = /<link\b[^>]*\/?>/gi;
const SCRIPT_TAG = /<script\b([^>]*)>\s*<\/script>/gi;
const SCRIPT_SRC = /\bsrc\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/i;
const LINK_REL = /\brel\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/i;
const LINK_HREF = /\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/i;
const CSS_IMPORT = /@import\s+(?:url\(\s*)?(?:"([^"]*)"|'([^']*)'|([^"')\s]+))\s*\)?\s*;/gi;

/**
 * The hidden build step behind the preview.
 *
 * The preview runs in an opaque-origin iframe with a `default-src 'none'`
 * policy, so it cannot fetch anything: not the parent origin, not the network.
 * This module therefore flattens the project into a single self-contained
 * document by inlining every same-project `<link>`, `<script src>` and CSS
 * `@import`, with hard depth and size ceilings plus cycle detection.
 */
export function bundleProject(options: BundleOptions): BundleResult {
  const maxDepth = options.maxDepth ?? PROJECT_LIMITS.bundleDepth;
  const maxUnits = options.maxUnits ?? PROJECT_LIMITS.bundleMaxUnits;

  const byPath = new Map<string, ProjectFile>();
  for (const file of options.files) {
    byPath.set(file.path, file);
  }

  const entry = findEntryFile(options.files);
  const warnings: string[] = [];
  const inlined: string[] = [];

  if (!entry) {
    return {
      html: fallbackDocument('This project has no HTML file to preview.'),
      inlined,
      warnings: ['no-html-entry'],
      units: 0,
    };
  }

  const visited = new Set<string>([entry.path]);
  let budget = maxUnits;

  const html = assembleHtml(entry.content, entry.path, byPath, visited, inlined, warnings, {
    depth: 0,
    maxDepth,
    budget: () => budget,
    spend: (units: number) => {
      budget -= units;
    },
  });

  return {
    html,
    inlined,
    warnings,
    units: maxUnits - budget,
  };
}

function findEntryFile(files: readonly ProjectFile[]): ProjectFile | null {
  const htmlFiles = files.filter((file) => file.path.toLowerCase().endsWith('.html'));
  if (htmlFiles.length === 0) {
    return null;
  }

  const rootIndex = htmlFiles.find((file) => !file.path.includes('/'));
  return rootIndex ?? htmlFiles[0];
}

interface Budget {
  depth: number;
  maxDepth: number;
  budget(): number;
  spend(units: number): void;
}

function assembleHtml(
  source: string,
  currentPath: string,
  byPath: Map<string, ProjectFile>,
  visited: Set<string>,
  inlined: string[],
  warnings: string[],
  budget: Budget,
): string {
  let html = source.replace(LINK_TAG, (tag) => {
    const rel = matchAttribute(tag, LINK_REL)?.toLowerCase() ?? '';
    if (!rel.split(/\s+/).includes('stylesheet')) {
      return tag;
    }

    const href = matchAttribute(tag, LINK_HREF);
    const replacement = inlineStylesheet(href, currentPath, byPath, visited, inlined, warnings, budget);
    return replacement ?? tag;
  });

  html = html.replace(SCRIPT_TAG, (tag, attributes: string) => {
    const src = matchFromPattern(attributes, SCRIPT_SRC);
    const replacement = inlineScript(src, currentPath, byPath, visited, inlined, warnings, budget);
    return replacement ?? tag;
  });

  return html;
}

function inlineStylesheet(
  reference: string | null,
  currentPath: string,
  byPath: Map<string, ProjectFile>,
  visited: Set<string>,
  inlined: string[],
  warnings: string[],
  budget: Budget,
): string | null {
  const targetPath = resolveReference(reference, currentPath);
  if (!targetPath) {
    if (reference && !isExternalReference(reference)) {
      warnings.push(`unresolvable:${reference}`);
    }
    return null;
  }

  if (visited.has(targetPath)) {
    warnings.push(`cycle:${targetPath}`);
    return null;
  }

  const file = byPath.get(targetPath);
  if (!file) {
    warnings.push(`missing:${targetPath}`);
    return null;
  }

  if (budget.depth >= budget.maxDepth) {
    warnings.push(`depth:${targetPath}`);
    return null;
  }

  if (budget.budget() <= 0) {
    warnings.push('budget-exhausted');
    return null;
  }

  visited.add(targetPath);
  inlined.push(targetPath);
  budget.spend(file.content.length);

  const css = assembleCss(file.content, targetPath, byPath, visited, inlined, warnings, {
    ...budget,
    depth: budget.depth + 1,
  });

  visited.delete(targetPath);
  return `<style data-inlined="${escapeAttribute(targetPath)}">\n${css}\n</style>`;
}

function inlineScript(
  reference: string | null,
  currentPath: string,
  byPath: Map<string, ProjectFile>,
  visited: Set<string>,
  inlined: string[],
  warnings: string[],
  budget: Budget,
): string | null {
  const targetPath = resolveReference(reference, currentPath);
  if (!targetPath) {
    if (reference && !isExternalReference(reference)) {
      warnings.push(`unresolvable:${reference}`);
    }
    return null;
  }

  if (visited.has(targetPath)) {
    warnings.push(`cycle:${targetPath}`);
    return null;
  }

  const file = byPath.get(targetPath);
  if (!file) {
    warnings.push(`missing:${targetPath}`);
    return null;
  }

  if (budget.depth >= budget.maxDepth) {
    warnings.push(`depth:${targetPath}`);
    return null;
  }

  if (budget.budget() <= 0) {
    warnings.push('budget-exhausted');
    return null;
  }

  visited.add(targetPath);
  inlined.push(targetPath);
  budget.spend(file.content.length);
  visited.delete(targetPath);

  return `<script data-inlined="${escapeAttribute(targetPath)}">\n${escapeForTagBody(file.content)}\n</script>`;
}

function assembleCss(
  source: string,
  currentPath: string,
  byPath: Map<string, ProjectFile>,
  visited: Set<string>,
  inlined: string[],
  warnings: string[],
  budget: Budget,
): string {
  return source.replace(CSS_IMPORT, (statement, ...groups) => {
    const reference = (groups[0] ?? groups[1] ?? groups[2] ?? '') as string;
    const targetPath = resolveReference(reference, currentPath);

    if (!targetPath || visited.has(targetPath) || budget.depth >= budget.maxDepth) {
      return statement;
    }

    const file = byPath.get(targetPath);
    if (!file || budget.budget() <= 0) {
      if (!file) {
        warnings.push(`missing:${targetPath}`);
      }
      return statement;
    }

    visited.add(targetPath);
    inlined.push(targetPath);
    budget.spend(file.content.length);

    const nested = assembleCss(file.content, targetPath, byPath, visited, inlined, warnings, {
      ...budget,
      depth: budget.depth + 1,
    });

    visited.delete(targetPath);
    return `/* inlined: ${targetPath} */\n${nested}`;
  });
}

function resolveReference(reference: string | null, currentPath: string): string | null {
  if (!reference || isExternalReference(reference)) {
    return null;
  }

  const cleanReference = reference.split(/[?#]/)[0] ?? '';
  if (!cleanReference) {
    return null;
  }

  const currentDirectory = currentPath.includes('/')
    ? currentPath.slice(0, currentPath.lastIndexOf('/'))
    : '';

  const combined = currentDirectory ? `${currentDirectory}/${cleanReference}` : cleanReference;
  const resolved = resolveSegments(combined);

  // A reference that climbs above the project root is rejected outright
  // rather than normalised away.
  if (!resolved) {
    return null;
  }

  try {
    return normalizeProjectPath(resolved);
  } catch {
    return null;
  }
}

/** Lexically resolves `.` and `..`, returning null if it escapes the root. */
function resolveSegments(path: string): string | null {
  const segments: string[] = [];

  for (const segment of path.split('/')) {
    if (!segment || segment === '.') {
      continue;
    }

    if (segment === '..') {
      if (segments.length === 0) {
        return null;
      }
      segments.pop();
      continue;
    }

    segments.push(segment);
  }

  return segments.join('/');
}

function matchAttribute(source: string, pattern: RegExp): string | null {
  return matchFromPattern(source, pattern);
}

function matchFromPattern(source: string, pattern: RegExp): string | null {
  const match = pattern.exec(source);
  if (!match) {
    return null;
  }

  const value = match[1] ?? match[2] ?? match[3] ?? '';
  return value.trim() || null;
}

function escapeAttribute(value: string): string {
  return value.replace(/[&"<>]/g, (character) => {
    switch (character) {
      case '&':
        return '&amp;';
      case '"':
        return '&quot;';
      case '<':
        return '&lt;';
      default:
        return '&gt;';
    }
  });
}

function fallbackDocument(message: string): string {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Preview</title>
    <style>
      body { margin: 0; padding: 28px; color: #627168; background: #f5faf6;
             font: 14px/1.6 system-ui, sans-serif; }
      strong { color: #17241c; }
    </style>
  </head>
  <body>
    <p><strong>Nothing to preview yet.</strong></p>
    <p>${message}</p>
  </body>
</html>`;
}
