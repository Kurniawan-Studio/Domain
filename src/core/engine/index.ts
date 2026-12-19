import type { Project } from '../project-model';
import { AuditLog } from './audit-log';
import { EventBus } from './event-bus';
import { PROJECT_LIMITS } from './limits';
import { Telemetry } from './telemetry';
import { UndoEngine } from './undo-engine';
import {
  ValidationError,
  ValidationPipeline,
  assertDisplayName,
} from './validation-pipeline';

export { AuditLog, type AuditEntry, type AuditOutcome } from './audit-log';
export { EventBus, type EngineEvent, type EngineEventMap } from './event-bus';
export { PROJECT_LIMITS, type ProjectLimit } from './limits';
export { Telemetry, type TelemetrySnapshot } from './telemetry';
export { UndoEngine, type HistoryEntry } from './undo-engine';
export {
  ValidationError,
  ValidationPipeline,
  assertDisplayName,
  type ValidationContext,
  type Validator,
} from './validation-pipeline';
export { AutosaveEngine, type AutosaveStatus } from './autosave-engine';
export { bundleProject, type BundleResult } from './bundler';
export {
  DOCUMENT_CSP,
  PREVIEW_CSP,
  PREVIEW_SANDBOX_FLAGS,
  escapeAttribute,
  wrapPreviewDocument,
} from './sandbox';
export { clampText, escapeForTagBody, isExternalReference, sanitizePlainText } from './sanitizer';

/**
 * The engine facade: every hidden subsystem in one object.
 *
 * Nothing here renders anything. It owns validation order, mutation history,
 * the audit trail, the event bus and local-only instrumentation, so the UI can
 * stay a thin, dumb layer over a single source of truth.
 */
export class Engine {
  readonly events = new EventBus();
  readonly audit = new AuditLog();
  readonly telemetry = new Telemetry();
  readonly history = new UndoEngine<Project>();

  /** Ordered rules every project name must satisfy. */
  readonly nameValidation = new ValidationPipeline<string>().add('display-name', (value) =>
    assertDisplayName(value, PROJECT_LIMITS.maxNameLength),
  );

  /** Ordered rules every file body must satisfy before it is persisted. */
  readonly contentValidation = new ValidationPipeline<string>().add('content-size', (value) => {
    if (value.length > PROJECT_LIMITS.maxFileUnits) {
      throw new ValidationError(
        'content-size',
        `This file is too large (${value.length} units, limit ${PROJECT_LIMITS.maxFileUnits}).`,
      );
    }
  });

  /** Whole-project ceilings, checked after every mutation. */
  readonly projectValidation = new ValidationPipeline<Project>()
    .add('file-count', (project) => {
      if (project.files.length > PROJECT_LIMITS.maxFiles) {
        throw new ValidationError(
          'file-count',
          `A project can hold at most ${PROJECT_LIMITS.maxFiles} files.`,
        );
      }
    })
    .add('project-size', (project) => {
      const units = project.files.reduce((total, file) => total + file.content.length, 0);
      if (units > PROJECT_LIMITS.maxProjectUnits) {
        throw new ValidationError(
          'project-size',
          `The project is too large (${units} units, limit ${PROJECT_LIMITS.maxProjectUnits}).`,
        );
      }
    })
    .add('path-shape', (project) => {
      for (const file of project.files) {
        if (file.path.length > PROJECT_LIMITS.maxPathLength) {
          throw new ValidationError('path-shape', `Path too long: ${file.path}`);
        }
        if (file.path.split('/').length > PROJECT_LIMITS.maxPathSegments) {
          throw new ValidationError('path-shape', `Path nested too deeply: ${file.path}`);
        }
      }
    });

  /** Diagnostic snapshot. Stays in memory; never serialised or transmitted. */
  describe(): Record<string, unknown> {
    return {
      audit: this.audit.count(),
      rejected: this.audit.count('rejected'),
      failed: this.audit.count('failed'),
      undoDepth: this.history.undoDepth,
      redoDepth: this.history.redoDepth,
      listenerErrors: this.events.errorCount,
      telemetry: this.telemetry.snapshot(this.events.errorCount),
    };
  }

  reset(): void {
    this.history.clear();
    this.audit.clear();
    this.telemetry.reset();
    this.events.clear();
  }
}

export function createEngine(): Engine {
  return new Engine();
}
