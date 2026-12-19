import type { Project } from './project-model';

const INDEX_HTML = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>My Web Project</title>
    <link rel="stylesheet" href="./styles.css" />
  </head>
  <body>
    <main class="container">
      <h1>Hello, world!</h1>
      <p>Edit this starter project to get started.</p>
      <button id="action-button" type="button">Try it</button>
    </main>
    <script src="./script.js"></script>
  </body>
</html>
`;

const STYLES_CSS = `:root {
  color: #172033;
  font-family: system-ui, sans-serif;
  background: #f7f8fa;
}

body {
  margin: 0;
}

.container {
  max-width: 42rem;
  margin: 0 auto;
  padding: 3rem 1.5rem;
  text-align: center;
}

button {
  padding: 0.65rem 1rem;
  border: 0;
  border-radius: 0.5rem;
  color: white;
  background: #3157d5;
  cursor: pointer;
}
`;

const SCRIPT_JS = `const actionButton = document.querySelector('#action-button');

actionButton?.addEventListener('click', () => {
  actionButton.textContent = 'It works!';
});
`;

export function createStarterProject(now = Date.now()): Project {
  return {
    id: 'project-main',
    name: 'My Web Project',
    createdAt: now,
    updatedAt: now,
    files: [
      {
        id: 'file-index-html',
        path: 'index.html',
        content: INDEX_HTML,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'file-styles-css',
        path: 'styles.css',
        content: STYLES_CSS,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'file-script-js',
        path: 'script.js',
        content: SCRIPT_JS,
        createdAt: now,
        updatedAt: now,
      },
    ],
  };
}
