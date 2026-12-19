import { describe, expect, it, vi } from 'vitest';
import {
  AuditLog,
  EventBus,
  UndoEngine,
  ValidationError,
  ValidationPipeline,
  assertDisplayName,
  clampText,
  createEngine,
  escapeForTagBody,
  isExternalReference,
  sanitizePlainText,
} from '../src/core/engine';

describe('undo engine', () => {
  it('walks backward and forward through recorded snapshots', () => {
    const history = new UndoEngine<string>(10, 0);

    history.record('first', 'v0');
    expect(history.canUndo).toBe(true);

    const undone = history.takeUndo('v1');
    expect(undone?.snapshot).toBe('v0');
    expect(history.canUndo).toBe(false);
    expect(history.canRedo).toBe(true);

    const redone = history.takeRedo('v0');
    expect(redone?.snapshot).toBe('v1');
    expect(history.canUndo).toBe(true);
    expect(history.canRedo).toBe(false);
  });

  it('collapses a typing burst into a single step', () => {
    const history = new UndoEngine<string>(10, 10_000);

    history.record('edit', 'v0', 'content:file-1');
    history.record('edit', 'v1', 'content:file-1');
    history.record('edit', 'v2', 'content:file-1');

    expect(history.undoDepth).toBe(1);
    expect(history.takeUndo('v3')?.snapshot).toBe('v0');
  });

  it('starts a new step when the coalesce window has elapsed', () => {
    const history = new UndoEngine<string>(10, 0);

    history.record('edit', 'v0', 'content:file-1');
    history.record('edit', 'v1', 'content:file-1');

    expect(history.undoDepth).toBe(2);
  });

  it('keeps a different group separate', () => {
    const history = new UndoEngine<string>(10, 10_000);

    history.record('edit', 'v0', 'content:file-1');
    history.record('edit', 'v1', 'content:file-2');

    expect(history.undoDepth).toBe(2);
  });

  it('drops the oldest entries beyond the configured depth', () => {
    const history = new UndoEngine<number>(3, 0);

    for (let index = 0; index < 10; index += 1) {
      history.record(`step-${index}`, index);
    }

    expect(history.undoDepth).toBe(3);
    expect(history.takeUndo(99)?.snapshot).toBe(9);
  });

  it('clears the redo stack when a new change is recorded', () => {
    const history = new UndoEngine<string>(10, 0);

    history.record('first', 'v0');
    history.takeUndo('v1');
    expect(history.canRedo).toBe(true);

    history.record('second', 'v1');
    expect(history.canRedo).toBe(false);
  });

  it('returns null when there is nothing to undo', () => {
    const history = new UndoEngine<string>();
    expect(history.takeUndo('v0')).toBeNull();
    expect(history.takeRedo('v0')).toBeNull();
  });

  it('can put an entry back after a failed transfer', () => {
    const history = new UndoEngine<string>(10, 0);

    history.record('first', 'v0');
    const entry = history.takeUndo('v1');
    expect(entry).not.toBeNull();

    history.restoreUndo(entry!);
    history.popRedo();

    expect(history.undoDepth).toBe(1);
    expect(history.canRedo).toBe(false);
  });
});

describe('audit log', () => {
  it('records ordered outcomes with a bounded footprint', () => {
    const log = new AuditLog(3);

    log.record('file:create', 'a.js', 'applied');
    log.record('file:create', 'b.js', 'rejected', 'Unsupported file type');
    log.record('file:update', 'a.js', 'failed', 'quota');
    log.record('file:delete', 'c.js', 'applied');

    expect(log.list()).toHaveLength(3);
    expect(log.list().map((entry) => entry.action)).toEqual([
      'file:create',
      'file:update',
      'file:delete',
    ]);
    expect(log.count('applied')).toBe(1);
    expect(log.count('rejected')).toBe(1);
    expect(log.count('failed')).toBe(1);
    expect(log.latest()?.target).toBe('c.js');
  });

  it('sanitises and clamps what it stores', () => {
    const log = new AuditLog();
    const entry = log.record(
      'file:rename',
      `a${String.fromCharCode(0)}b`,
      'applied',
      'x'.repeat(500),
    );

    expect(entry.target).toBe('a b');
    expect(entry.detail).toHaveLength(240);
  });
});

describe('validation pipeline', () => {
  it('runs validators in registration order and stops at the first failure', () => {
    const seen: string[] = [];
    const pipeline = new ValidationPipeline<string>()
      .add('first', (value) => {
        seen.push('first');
        if (value === 'bad') {
          throw new ValidationError('first', 'Rejected by first.');
        }
      })
      .add('second', (value) => {
        seen.push('second');
        void value;
      });

    pipeline.run('fine', { source: 'test' });
    expect(seen).toEqual(['first', 'second']);

    seen.length = 0;
    expect(() => pipeline.run('bad', { source: 'test' })).toThrow(ValidationError);
    expect(seen).toEqual(['first']);
  });

  it('reports the field that failed', () => {
    const pipeline = new ValidationPipeline<string>().add('size', (value) => {
      if (value.length > 3) {
        throw new ValidationError('size', 'Too long.');
      }
    });

    try {
      pipeline.run('toolong', { source: 'test' });
      expect.unreachable('should have thrown');
    } catch (error) {
      expect(error).toBeInstanceOf(ValidationError);
      expect((error as ValidationError).field).toBe('size');
    }
  });

  it('wraps unexpected throwables as validation errors', () => {
    const pipeline = new ValidationPipeline<string>().add('boom', () => {
      throw new Error('raw failure');
    });

    expect(() => pipeline.run('x', { source: 'test' })).toThrow('raw failure');
  });

  it('rejects empty, oversized and control-laden names', () => {
    expect(() => assertDisplayName('   ', 80)).toThrow(ValidationError);
    expect(() => assertDisplayName('a'.repeat(81), 80)).toThrow(ValidationError);
    expect(() => assertDisplayName(`bad${String.fromCharCode(0)}name`, 80)).toThrow(
      ValidationError,
    );
    expect(() => assertDisplayName('Good name', 80)).not.toThrow();
  });
});

describe('event bus', () => {
  it('delivers payloads to subscribers and supports unsubscribe', () => {
    const bus = new EventBus();
    const seen: number[] = [];
    const off = bus.on('project:changed', (payload) => seen.push(payload.revision));

    bus.emit('project:changed', { reason: 'test', fileCount: 1, revision: 7 });
    off();
    bus.emit('project:changed', { reason: 'test', fileCount: 1, revision: 8 });

    expect(seen).toEqual([7]);
  });

  it('isolates a listener that throws', () => {
    const bus = new EventBus();
    const seen: string[] = [];

    bus.on('file:created', () => {
      throw new Error('broken subscriber');
    });
    bus.on('file:created', (payload) => seen.push(payload.path));

    expect(() => bus.emit('file:created', { path: 'a.js' })).not.toThrow();
    expect(seen).toEqual(['a.js']);
    expect(bus.errorCount).toBe(1);
  });
});

describe('text safety helpers', () => {
  it('stops inlined code from closing its container tag', () => {
    expect(escapeForTagBody('var a = "</script>";')).toBe('var a = "<\\/script>";');
    expect(escapeForTagBody('body { content: "</style>" }')).toBe(
      'body { content: "<\\/style>" }',
    );
  });

  it('removes control characters but keeps whitespace', () => {
    const noisy = `a${String.fromCharCode(0)}b${String.fromCharCode(7)}c`;
    expect(sanitizePlainText(noisy)).toBe('abc');
    expect(sanitizePlainText('keep\ttab\nnew\rreturn')).toBe('keep\ttab\nnew\rreturn');
  });

  it('clamps display text with an ellipsis', () => {
    expect(clampText('abcdefghij', 5)).toBe('abcd…');
    expect(clampText('short', 10)).toBe('short');
  });

  it('classifies references that point outside the project', () => {
    expect(isExternalReference('https://cdn.example/x.css')).toBe(true);
    expect(isExternalReference('//cdn.example/x.css')).toBe(true);
    expect(isExternalReference('#section')).toBe(true);
    expect(isExternalReference('mailto:a@b.c')).toBe(true);
    expect(isExternalReference('')).toBe(true);
    expect(isExternalReference('./styles.css')).toBe(false);
    expect(isExternalReference('../shared/site.css')).toBe(false);
  });
});

describe('engine facade', () => {
  it('exposes a diagnostic snapshot', () => {
    const engine = createEngine();
    engine.audit.record('file:create', 'a.js', 'applied');
    engine.telemetry.increment('file.created');

    const snapshot = engine.describe();

    expect(snapshot.audit).toBe(1);
    expect(snapshot.rejected).toBe(0);
    const counters = (snapshot.telemetry as { counters: Record<string, number> }).counters;
    expect(counters['file.created']).toBe(1);
  });

  it('reset clears history, audit and telemetry', () => {
    const engine = createEngine();
    engine.audit.record('file:create', 'a.js', 'applied');
    engine.telemetry.increment('file.created');

    engine.reset();

    expect(engine.describe().audit).toBe(0);
    expect(engine.telemetry.getCounter('file.created')).toBe(0);
  });

  it('records durations through the telemetry helper', async () => {
    const engine = createEngine();
    await engine.telemetry.time('preview.bundle', () => 'done');

    expect(engine.telemetry.snapshot().timings['preview.bundle'].count).toBe(1);
  });

  it('sanitises non-finite durations instead of recording them', () => {
    const spy = vi.spyOn(performance, 'now').mockReturnValue(0);
    const engine = createEngine();
    engine.telemetry.recordDuration('x', Number.NaN);

    expect(engine.telemetry.snapshot().timings['x'].maxMs).toBe(0);
    spy.mockRestore();
  });
});
