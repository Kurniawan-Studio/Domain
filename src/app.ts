import { ProjectStore } from './core/project-store';
import { createStarterProject } from './core/starter-project';
import { createDefaultProjectRepository } from './data/project-repository';
import { mountFileExplorer } from './features/files/file-explorer';
import { mountFeedPage } from './features/feed/feed-page';
import { applySettings, getSettings } from './features/settings/settings';
import { checkBackendHealth } from './services/backend-client';

export function startApp(root: HTMLElement): void {
  // Theme and editor sizing land before anything is drawn.
  applySettings(getSettings());

  // `?view=feed` opens the information-first Feed & Buku experience.
  // The editor stays the default landing page (the live site), so this
  // is purely additive and cannot regress the editor flow.
  if (new URLSearchParams(globalThis.location?.search ?? '').get('view') === 'feed') {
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
