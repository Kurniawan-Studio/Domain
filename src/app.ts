import { ProjectStore } from './core/project-store';
import { createStarterProject } from './core/starter-project';
import { createDefaultProjectRepository } from './data/project-repository';
import { mountFileExplorer } from './features/files/file-explorer';
import { checkBackendHealth } from './services/backend-client';

export function startApp(root: HTMLElement): void {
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
