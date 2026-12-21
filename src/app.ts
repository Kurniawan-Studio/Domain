import { ProjectStore } from './core/project-store';
import { createStarterProject } from './core/starter-project';
import { createDefaultProjectRepository } from './data/project-repository';
import { mountFileExplorer } from './features/files/file-explorer';
import { mountFeedPage } from './features/feed/feed-page';
import { applySettings, getSettings } from './features/settings/settings';
import { checkBackendHealth } from './services/backend-client';

/**
 * Which top-level experience to show. Reads `window.location` first so
 * the same code works in browsers and in the happy-dom test harness
 * (where the copied global `location` can be a stale snapshot).
 */
function currentView(): string | null {
  const loc =
    (globalThis as unknown as { window?: Window }).window?.location ??
    (globalThis as unknown as { location?: Location }).location;
  return new URLSearchParams(loc?.search ?? '').get('view');
}

export function startApp(root: HTMLElement): void {
  // Theme and editor sizing land before anything is drawn.
  applySettings(getSettings());

  // DomainZ is a learning app first: the Feed & Buku experience is the
  // default landing page. The code editor lives at `?view=editor` (the
  // feed page links back to it). `?view=feed` keeps working too.
  if (currentView() !== 'editor') {
    mountFeedPage(root);
    return;
  }

  const repository = createDefaultProjectRepository();
  const store = new ProjectStore(repository, createStarterProject);

  const explorer = mountFileExplorer({
    root,
    store,
    getStorageKind: () => repository.kind,
  });

  void store.initialize();
  void checkBackendHealth().then(explorer.setBackendStatus);
}
