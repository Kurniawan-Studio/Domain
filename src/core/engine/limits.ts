/**
 * Hard resource ceilings for the local project.
 *
 * These limits are enforced by the internal engine before anything reaches
 * storage or the preview sandbox. They exist so a corrupted, hostile, or
 * simply enormous project can never wedge the tab, exhaust memory, or
 * blow through the browser storage quota.
 */
export const PROJECT_LIMITS = {
  /** Maximum number of files allowed in a single project. */
  maxFiles: 200,
  /** Maximum size of one file, in UTF-16 code units. */
  maxFileUnits: 256 * 1024,
  /** Maximum size of the whole project, in UTF-16 code units. */
  maxProjectUnits: 1024 * 1024,
  /** Maximum number of path segments. */
  maxPathSegments: 12,
  /** Maximum length of a single path. */
  maxPathLength: 180,
  /** Maximum length of the project name. */
  maxNameLength: 80,
  /** How many undo/redo snapshots are kept in memory. */
  historyDepth: 60,
  /** How many audit records are kept in memory. */
  auditDepth: 400,
  /** Typing bursts inside this window collapse into one undo step. */
  coalesceWindowMs: 1_200,
  /** Debounce applied to editor writes. */
  autosaveDelayMs: 450,
  /** Debounce applied to rebuilding the preview document. */
  previewDelayMs: 220,
  /** Retry attempts for a failed storage write. */
  autosaveMaxRetries: 4,
  /** Maximum nesting depth when inlining project files for preview. */
  bundleDepth: 4,
  /** Maximum assembled preview document size, in UTF-16 code units. */
  bundleMaxUnits: 1024 * 1024,
} as const;

export type ProjectLimit = keyof typeof PROJECT_LIMITS;
