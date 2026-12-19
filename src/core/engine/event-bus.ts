/**
 * Typed in-process event bus.
 *
 * This is the nervous system of the engine: features never reach into each
 * other, they publish and subscribe here. Listener failures are isolated so a
 * single broken subscriber can never break the publisher or its peers.
 */
export interface EngineEventMap {
  'project:initialized': { fileCount: number };
  'project:changed': { reason: string; fileCount: number; revision: number };
  'file:created': { path: string };
  'file:renamed': { path: string };
  'file:deleted': { path: string };
  'file:updated': { path: string };
  'project:renamed': { name: string };
  'history:changed': { canUndo: boolean; canRedo: boolean };
  'audit:recorded': { action: string; outcome: string; seq: number };
  'storage:failed': { message: string };
  'preview:updated': { units: number; inlined: number };
  'preview:failed': { message: string };
  'engine:rejected': { action: string; message: string };
}

export type EngineEvent = keyof EngineEventMap;
export type EngineListener<E extends EngineEvent> = (payload: EngineEventMap[E]) => void;

export class EventBus {
  private readonly listeners = new Map<EngineEvent, Set<(payload: never) => void>>();
  private listenerErrors = 0;

  /** Total number of listener invocations that threw. Never leaves the device. */
  get errorCount(): number {
    return this.listenerErrors;
  }

  on<E extends EngineEvent>(event: E, listener: EngineListener<E>): () => void {
    let bucket = this.listeners.get(event);
    if (!bucket) {
      bucket = new Set();
      this.listeners.set(event, bucket);
    }

    bucket.add(listener as (payload: never) => void);

    return () => {
      const current = this.listeners.get(event);
      if (!current) {
        return;
      }
      current.delete(listener as (payload: never) => void);
      if (current.size === 0) {
        this.listeners.delete(event);
      }
    };
  }

  emit<E extends EngineEvent>(event: E, payload: EngineEventMap[E]): void {
    const bucket = this.listeners.get(event);
    if (!bucket || bucket.size === 0) {
      return;
    }

    for (const listener of [...bucket]) {
      try {
        (listener as EngineListener<E>)(payload);
      } catch {
        this.listenerErrors += 1;
      }
    }
  }

  clear(): void {
    this.listeners.clear();
  }
}
