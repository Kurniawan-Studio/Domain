import { describe, expect, it } from 'vitest';
import { bundleProject } from '../src/core/engine';
import type { ProjectFile } from '../src/core/project-model';

function file(path: string, content: string): ProjectFile {
  const now = 1_700_000_000_000;
  return { id: `file-${path}`, path, content, createdAt: now, updatedAt: now };
}

describe('preview bundler', () => {
  it('flattens stylesheets and scripts into one self-contained document', () => {
    const result = bundleProject({
      files: [
        file(
          'index.html',
          [
            '<!doctype html>',
            '<html><head>',
            '<link rel="stylesheet" href="./styles.css" />',
            '</head><body><h1>Hi</h1>',
            '<script src="./script.js"></script>',
            '</body></html>',
          ].join('\n'),
        ),
        file('styles.css', 'h1 { color: green; }'),
        file('script.js', 'console.log("ready");'),
      ],
    });

    expect(result.html).toContain('<style data-inlined="styles.css">');
    expect(result.html).toContain('h1 { color: green; }');
    expect(result.html).toContain('<script data-inlined="script.js">');
    expect(result.html).toContain('console.log("ready");');
    expect(result.inlined).toEqual(['styles.css', 'script.js']);
    expect(result.warnings).toEqual([]);
    expect(result.html).not.toContain('href="./styles.css"');
  });

  it('prefers a root index.html over nested pages', () => {
    const result = bundleProject({
      files: [
        file('index.html', '<html><body>root</body></html>'),
        file('pages/about.html', '<html><body>about</body></html>'),
      ],
    });

    expect(result.html).toContain('root');
    expect(result.inlined).toEqual([]);
  });

  it('resolves parent-directory references from nested pages', () => {
    const result = bundleProject({
      files: [
        file('pages/about.html', '<link rel="stylesheet" href="../styles.css" />'),
        file('styles.css', 'body { margin: 0; }'),
      ],
    });

    expect(result.html).toContain('<style data-inlined="styles.css">');
    expect(result.warnings).toEqual([]);
  });

  it('leaves external references for the sandbox policy to block', () => {
    const result = bundleProject({
      files: [
        file(
          'index.html',
          [
            '<link rel="stylesheet" href="https://cdn.example/x.css" />',
            '<script src="//cdn.example/x.js"></script>',
          ].join('\n'),
        ),
      ],
    });

    expect(result.html).toContain('https://cdn.example/x.css');
    expect(result.html).toContain('//cdn.example/x.js');
    expect(result.inlined).toEqual([]);
  });

  it('reports missing targets without failing the build', () => {
    const result = bundleProject({
      files: [file('index.html', '<link rel="stylesheet" href="./missing.css" />')],
    });

    expect(result.warnings).toContain('missing:missing.css');
    expect(result.html).toContain('href="./missing.css"');
  });

  it('prevents inlined JavaScript from escaping its script tag', () => {
    const result = bundleProject({
      files: [
        file('index.html', '<script src="./app.js"></script>'),
        file('app.js', 'var marker = "</script><img src=x onerror=alert(1)>";'),
      ],
    });

    expect(result.html).toContain('<\\/script>');
    expect(result.html).not.toContain('</script><img');
  });

  it('terminates on a self-importing stylesheet', () => {
    const result = bundleProject({
      files: [
        file('index.html', '<link rel="stylesheet" href="./site.css" />'),
        file('site.css', '@import "./site.css";\nbody { color: black; }'),
      ],
    });

    expect(result.html).toContain('body { color: black; }');
    expect(result.inlined).toEqual(['site.css']);
  });

  it('honours the assembled size budget', () => {
    const result = bundleProject({
      files: [
        file('index.html', '<link rel="stylesheet" href="./a.css" /><script src="./b.js"></script>'),
        file('a.css', 'x'.repeat(400)),
        file('b.js', 'y'.repeat(400)),
      ],
      maxUnits: 100,
    });

    expect(result.warnings).toContain('budget-exhausted');
    expect(result.units).toBeGreaterThan(100);
  });

  it('stops inlining past the nesting ceiling', () => {
    const files = [file('index.html', '<link rel="stylesheet" href="./l0.css" />')];
    for (let depth = 0; depth < 8; depth += 1) {
      files.push(file(`l${depth}.css`, `/* marker-${depth} */ @import "./l${depth + 1}.css";`));
    }

    const result = bundleProject({ files, maxDepth: 3 });

    expect(result.html).toContain('marker-0');
    expect(result.html).not.toContain('marker-7');
  });

  it('falls back when the project has no HTML entry', () => {
    const result = bundleProject({ files: [file('styles.css', 'body {}')] });

    expect(result.warnings).toContain('no-html-entry');
    expect(result.html).toContain('Nothing to preview yet.');
  });
});
