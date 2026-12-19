import { PROJECT_LIMITS } from './limits';

export interface HistoryEntry<T> {
  readonly label: string;
  /** Entries sharing a group inside the coalesce window collapse into one step. */
  readonly group: string | null;
  readonly at: number;
  readonly snapshot: T;
}

/**
 * Bounded snapshot history with burst coalescing.
 *
 * The engine records the *pre-change* snapshot. Undo swaps the current state
 * for that snapshot and parks the current state on the redo stack, so a failed
 * write can be rolled back without corrupting the stacks.
 */
export class UndoEngine<T> {
  private undoStack: HistoryEntry<T>[] = [];
  private redoStack: HistoryEntry<T>[] = [];

  constructor(
    private readonly depth: number = PROJECT_LIMITS.historyDepth,
    private readonly coalesceWindowMs: number = PROJECT_LIMITS.coalesceWindowMs,
  ) {}

  get canUndo(): boolean {
    return this.undoStack.length > 0;
  }

  get canRedo(): boolean {
    return this.redoStack.length > 0;
  }

  get undoDepth(): number {
    return this.undoStack.length;
  }

  get redoDepth(): number {
    return this.redoStack.length;
  }

  /**
   * Record the state as it was *before* a change. Returns false when the entry
   * was absorbed into an existing burst (so the original snapshot survives).
   */
  record(label: string, snapshot: T, group: string | null = null): boolean {
    const now = Date.now();
    const top = this.undoStack[this.undoStack.length - 1];

    if (group !== null && top && top.group === group && now - top.at < this.coalesceWindowMs) {
      // Keep the older snapshot: undoing must rewind the whole burst.
      this.undoStack[this.undoStack.length - 1] = { ...top, at: now };
      return false;
    }

    this.undoStack.push({ label, group, at: now, snapshot });
    this.trim(this.undoStack);
    this.redoStack = [];
    return true;
  }

  takeUndo(current: T): HistoryEntry<T> | null {
    const entry = this.undoStack.pop();
    if (!entry) {
      return null;
    }

    this.redoStack.push({ label: entry.label, group: null, at: Date.now(), snapshot: current });
    this.trim(this.redoStack);
    return entry;
  }

  takeRedo(current: T): HistoryEntry<T> | null {
    const entry = this.redoStack.pop();
    if (!entry) {
      return null;
    }

    this.undoStack.push({ label: entry.label, group: null, at: Date.now(), snapshot: current });
    this.trim(this.undoStack);
    return entry;
  }

  /** Put an entry back after a failed transfer, preserving the other stack. */
  restoreUndo(entry: HistoryEntry<T>): void {
    this.undoStack.push(entry);
    this.trim(this.undoStack);
  }

  popRedo(): HistoryEntry<T> | null {
    return this.redoStack.pop() ?? null;
  }

  clear(): void {
    this.undoStack = [];
    this.redoStack = [];
  }

  private trim(stack: HistoryEntry<T>[]): void {
    const overflow = stack.length - this.depth;
    if (overflow > 0) {
      stack.splice(0, overflow);
    }
  }
}
