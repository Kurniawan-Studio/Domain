import { PROJECT_LIMITS } from './limits';

export type AuditOutcome = 'applied' | 'rejected' | 'failed';

export interface AuditEntry {
  /** Monotonic sequence number so entries stay ordered across bursts. */
  readonly seq: number;
  readonly at: number;
  readonly action: string;
  /** Never contains file contents, only a short path or name. */
  readonly target: string;
  readonly outcome: AuditOutcome;
  readonly detail: string | null;
}

/**
 * Bounded, in-memory audit trail of every mutation attempted against the
 * project. Nothing is transmitted; it exists so the engine (and future AI
 * actions) can answer "what happened, in what order, and did it stick" without
 * re-deriving state.
 */
export class AuditLog {
  private entries: AuditEntry[] = [];
  private seq = 0;

  constructor(private readonly depth: number = PROJECT_LIMITS.auditDepth) {}

  record(
    action: string,
    target: string,
    outcome: AuditOutcome,
    detail: string | null = null,
  ): AuditEntry {
    this.seq += 1;
    const entry: AuditEntry = {
      seq: this.seq,
      at: Date.now(),
      action,
      target: clamp(target, 160),
      outcome,
      detail: detail === null ? null : clamp(detail, 240),
    };

    this.entries.push(entry);
    const overflow = this.entries.length - this.depth;
    if (overflow > 0) {
      this.entries.splice(0, overflow);
    }

    return entry;
  }

  list(): readonly AuditEntry[] {
    return this.entries;
  }

  latest(): AuditEntry | null {
    return this.entries.length > 0 ? this.entries[this.entries.length - 1] : null;
  }

  count(outcome?: AuditOutcome): number {
    if (!outcome) {
      return this.entries.length;
    }
    return this.entries.reduce((total, entry) => total + (entry.outcome === outcome ? 1 : 0), 0);
  }

  clear(): void {
    this.entries = [];
  }
}

function clamp(value: string, max: number): string {
  const sanitized = value.replace(/[\u0000-\u001f\u007f]/g, ' ').trim();
  return sanitized.length <= max ? sanitized : `${sanitized.slice(0, max - 1)}…`;
}
