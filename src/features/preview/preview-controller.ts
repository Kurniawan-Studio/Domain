import {
  PROJECT_LIMITS,
  bundleProject,
  wrapPreviewDocument,
} from '../../core/engine';
import type { Project } from '../../core/project-model';
import type { ProjectStore } from '../../core/project-store';
import { requireElement } from '../../ui/dom';

interface PreviewOptions {
  section: HTMLElement;
  store: ProjectStore;
}

export interface PreviewController {
  refresh(): void;
  destroy(): void;
}

const EMPTY_DOCUMENT = wrapPreviewDocument(
  '<!doctype html><html><head><meta charset="utf-8" /></head><body></body></html>',
);

/**
 * Sandboxed live preview.
 *
 * Every project change is bundled into one self-contained document and handed
 * to an opaque-origin iframe. Rebuilds are debounced so typing does not thrash
 * the frame, and the document is only reassigned when it actually differs, so
 * a rename or a selection change does not reload the preview.
 */
export function mountPreview({ section, store }: PreviewOptions): PreviewController {
  const frame = requireElement<HTMLIFrameElement>(section, 'iframe[data-preview-frame]');
  const loading = section.querySelector<HTMLElement>('[data-preview-loading]');

  function setLoading(show: boolean): void {
    if (loading) {
      loading.hidden = !show;
    }
  }

  const handleFrameLoad = (): void => setLoading(false);
  // Real iframes fire 'load'; minimal test doubles may not implement it.
  if (typeof frame.addEventListener === 'function') {
    frame.addEventListener('load', handleFrameLoad);
  }

  let timer: ReturnType<typeof setTimeout> | null = null;
  let scheduledRevision = -1;
  let renderedRevision = -1;
  let renderedDocument: string | null = null;
  let pendingProject: Project | null = null;

  function renderNow(): void {
    const project = pendingProject;
    pendingProject = null;

    if (!project) {
      renderedRevision = -1;
      if (renderedDocument !== EMPTY_DOCUMENT) {
        renderedDocument = EMPTY_DOCUMENT;
        setLoading(true);
        frame.srcdoc = EMPTY_DOCUMENT;
      }
      return;
    }

    const startedAt = performance.now();

    try {
      const bundle = bundleProject({ files: project.files });
      const document_ = wrapPreviewDocument(bundle.html);

      store.engine.telemetry.recordDuration('preview.bundle', performance.now() - startedAt);
      store.engine.telemetry.increment('preview.rendered');
      store.engine.events.emit('preview:updated', {
        units: bundle.units,
        inlined: bundle.inlined.length,
      });

      renderedDocument = document_;
      renderedRevision = scheduledRevision;
      if (frame.srcdoc !== document_) {
        setLoading(true);
        frame.srcdoc = document_;
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Preview failed.';
      store.engine.telemetry.increment('preview.failed');
      store.engine.events.emit('preview:failed', { message });

      renderedDocument = EMPTY_DOCUMENT;
      renderedRevision = scheduledRevision;
      setLoading(true);
      frame.srcdoc = EMPTY_DOCUMENT;
    }
  }

  function schedule(project: Project, revision: number): void {
    pendingProject = project;
    scheduledRevision = revision;

    if (timer !== null) {
      clearTimeout(timer);
    }

    timer = setTimeout(() => {
      timer = null;
      renderNow();
    }, PROJECT_LIMITS.previewDelayMs);
  }

  const unsubscribe = store.subscribe((state) => {
    const project = state.project;

    if (!project) {
      if (timer !== null) {
        clearTimeout(timer);
        timer = null;
      }
      renderNow();
      return;
    }

    if (state.revision === scheduledRevision) {
      return;
    }

    if (state.revision === renderedRevision) {
      return;
    }

    schedule(project, state.revision);
  });

  return {
    refresh(): void {
      if (timer !== null) {
        clearTimeout(timer);
        timer = null;
      }

      // Rebuild from whatever the store holds right now. Falling back to the
      // pending slot would blank the frame whenever nothing is queued, which
      // is exactly when a person switches tabs to look at their work.
      const state = store.getState();
      pendingProject = state.project;
      scheduledRevision = state.revision;
      renderNow();
    },
    destroy(): void {
      if (typeof frame.removeEventListener === 'function') {
        frame.removeEventListener('load', handleFrameLoad);
      }
      unsubscribe();
      if (timer !== null) {
        clearTimeout(timer);
        timer = null;
      }
      frame.removeAttribute('srcdoc');
    },
  };
}
