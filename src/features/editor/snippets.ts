import { getFileExtension } from '../../core/path-utils';

export type SnippetLanguage = 'html' | 'css' | 'js';

export interface Snippet {
  /** What the person types to reach it. */
  readonly trigger: string;
  /** Primary text shown in the popup. */
  readonly label: string;
  /** Text inserted into the editor. `$1`, `$2`… mark caret stops. */
  readonly body: string;
  /** Small hint shown next to the label. */
  readonly detail: string;
}

export interface TokenAtCaret {
  /** The word sitting right before the caret. */
  readonly token: string;
  /** Index in the file where the token starts. */
  readonly start: number;
  /** Leading whitespace of the line, reused when a snippet spans lines. */
  readonly indent: string;
}

export interface SnippetExpansion {
  readonly text: string;
  readonly selectionStart: number;
  readonly selectionEnd: number;
}

/**
 * The word characters that may begin a shortcut, read right-to-left from the
 * caret. Dots, hashes and `>` are in the set on purpose: they are how
 * `div.box` and `nav>ul>li` are written, and a stray match simply produces no
 * suggestion.
 */
const TOKEN_PATTERN = /[A-Za-z0-9_!@#.*>:+-]*$/;

const MAX_SUGGESTIONS = 6;

const HTML_TAGS = new Set([
  'a', 'abbr', 'address', 'article', 'aside', 'audio', 'b', 'base', 'bdi',
  'blockquote', 'body', 'br', 'button', 'canvas', 'caption', 'cite', 'code',
  'col', 'colgroup', 'data', 'datalist', 'dd', 'del', 'details', 'dfn',
  'dialog', 'div', 'dl', 'dt', 'em', 'embed', 'fieldset', 'figcaption',
  'figure', 'footer', 'form', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'head',
  'header', 'hgroup', 'hr', 'html', 'i', 'iframe', 'img', 'input', 'ins',
  'kbd', 'label', 'legend', 'li', 'link', 'main', 'map', 'mark', 'menu',
  'meta', 'meter', 'nav', 'noscript', 'object', 'ol', 'optgroup', 'option',
  'output', 'p', 'param', 'picture', 'pre', 'progress', 'q', 'rp', 'rt',
  'ruby', 's', 'samp', 'script', 'section', 'select', 'slot', 'small',
  'source', 'span', 'strong', 'style', 'sub', 'summary', 'sup', 'table',
  'tbody', 'td', 'template', 'textarea', 'tfoot', 'th', 'thead', 'time',
  'title', 'tr', 'track', 'u', 'ul', 'var', 'video', 'wbr',
]);

const VOID_TAGS = new Set([
  'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link',
  'meta', 'param', 'source', 'track', 'wbr',
]);

const HTML_SNIPPETS: readonly Snippet[] = [
  {
    trigger: '!',
    label: 'HTML5 page',
    detail: 'Full page skeleton',
    body:
      '<!doctype html>\n<html lang="en">\n  <head>\n    <meta charset="UTF-8" />\n' +
      '    <meta name="viewport" content="width=device-width, initial-scale=1.0" />\n' +
      '    <title>$1</title>\n  </head>\n  <body>\n    $2\n  </body>\n</html>',
  },
  {
    trigger: 'html5',
    label: 'HTML5 page',
    detail: 'Full page skeleton',
    body:
      '<!doctype html>\n<html lang="en">\n  <head>\n    <meta charset="UTF-8" />\n' +
      '    <meta name="viewport" content="width=device-width, initial-scale=1.0" />\n' +
      '    <title>$1</title>\n  </head>\n  <body>\n    $2\n  </body>\n</html>',
  },
  { trigger: 'form', label: 'Form', detail: 'Form with a button', body: '<form>\n  $1\n  <button type="submit">Send</button>\n</form>' },
  { trigger: 'input', label: 'Input', detail: 'Text field', body: '<input type="text" name="$1" placeholder="$2" />' },
  { trigger: 'button', label: 'Button', detail: 'Clickable button', body: '<button type="button">$1</button>' },
  { trigger: 'ul', label: 'List', detail: 'Unordered list', body: '<ul>\n  <li>$1</li>\n</ul>' },
  { trigger: 'ol', label: 'Numbered list', detail: 'Ordered list', body: '<ol>\n  <li>$1</li>\n</ol>' },
  {
    trigger: 'table',
    label: 'Table',
    detail: 'Head + body rows',
    body:
      '<table>\n  <thead>\n    <tr>\n      <th>$1</th>\n    </tr>\n  </thead>\n' +
      '  <tbody>\n    <tr>\n      <td>$2</td>\n    </tr>\n  </tbody>\n</table>',
  },
  { trigger: 'select', label: 'Select', detail: 'Dropdown', body: '<select name="$1">\n  <option value="$2">$3</option>\n</select>' },
  { trigger: 'textarea', label: 'Textarea', detail: 'Multi-line field', body: '<textarea name="$1" rows="4">$2</textarea>' },
  { trigger: 'label', label: 'Label', detail: 'Field label', body: '<label for="$1">$2</label>' },
  { trigger: 'a', label: 'Link', detail: 'Anchor tag', body: '<a href="$1">$2</a>' },
  { trigger: 'img', label: 'Image', detail: 'Image with alt text', body: '<img src="$1" alt="$2" />' },
  { trigger: 'link', label: 'Stylesheet', detail: 'Links a .css file', body: '<link rel="stylesheet" href="$1.css" />' },
  { trigger: 'script', label: 'Script', detail: 'Links a .js file', body: '<script src="$1.js"></script>' },
  { trigger: 'style', label: 'Style block', detail: 'Inline CSS', body: '<style>\n  $1\n</style>' },
  { trigger: 'meta', label: 'Meta tag', detail: 'Document metadata', body: '<meta name="$1" content="$2" />' },
  { trigger: 'iframe', label: 'Iframe', detail: 'Embedded page', body: '<iframe src="$1" title="$2"></iframe>' },
  { trigger: 'video', label: 'Video', detail: 'Video player', body: '<video src="$1" controls></video>' },
];

const CSS_SNIPPETS: readonly Snippet[] = [
  { trigger: 'flex', label: 'display: flex', detail: 'Flex container', body: 'display: flex;' },
  { trigger: 'flexc', label: 'Flex center', detail: 'Center both axes', body: 'display: flex;\nalign-items: center;\njustify-content: center;' },
  { trigger: 'grid', label: 'Auto grid', detail: 'Responsive columns', body: 'display: grid;\ngrid-template-columns: repeat(auto-fit, minmax(160px, 1fr));\ngap: $1;' },
  { trigger: 'block', label: 'display: block', detail: 'Block level', body: 'display: block;' },
  { trigger: 'none', label: 'display: none', detail: 'Hide element', body: 'display: none;' },
  { trigger: 'color', label: 'color', detail: 'Text colour', body: 'color: $1;' },
  { trigger: 'bg', label: 'background', detail: 'Background colour', body: 'background-color: $1;' },
  { trigger: 'margin', label: 'margin', detail: 'Outer spacing', body: 'margin: $1;' },
  { trigger: 'pad', label: 'padding', detail: 'Inner spacing', body: 'padding: $1;' },
  { trigger: 'border', label: 'border', detail: 'Border line', body: 'border: 1px solid $1;' },
  { trigger: 'radius', label: 'border-radius', detail: 'Rounded corners', body: 'border-radius: $1;' },
  { trigger: 'shadow', label: 'box-shadow', detail: 'Soft drop shadow', body: 'box-shadow: 0 4px 14px rgb(15 23 42 / 18%);' },
  { trigger: 'font', label: 'font-family', detail: 'Font stack', body: 'font-family: $1;' },
  { trigger: 'fs', label: 'font-size', detail: 'Text size', body: 'font-size: $1;' },
  { trigger: 'lh', label: 'line-height', detail: 'Line spacing', body: 'line-height: $1;' },
  { trigger: 'textc', label: 'text-align: center', detail: 'Centre text', body: 'text-align: center;' },
  { trigger: 'uppercase', label: 'text-transform', detail: 'All capitals', body: 'text-transform: uppercase;' },
  { trigger: 'center', label: 'Center block', detail: 'Centre horizontally', body: 'margin: 0 auto;' },
  { trigger: 'gap', label: 'gap', detail: 'Space between items', body: 'gap: $1;' },
  { trigger: 'width', label: 'width', detail: 'Element width', body: 'width: $1;' },
  { trigger: 'height', label: 'height', detail: 'Element height', body: 'height: $1;' },
  { trigger: 'maxw', label: 'max-width', detail: 'Width ceiling', body: 'max-width: $1;' },
  { trigger: 'minh', label: 'min-height', detail: 'Height floor', body: 'min-height: $1;' },
  { trigger: 'absolute', label: 'position: absolute', detail: 'Leave the flow', body: 'position: absolute;\n$1' },
  { trigger: 'relative', label: 'position: relative', detail: 'Anchor children', body: 'position: relative;\n$1' },
  { trigger: 'sticky', label: 'position: sticky', detail: 'Sticks on scroll', body: 'position: sticky;\ntop: 0;\n$1' },
  { trigger: 'z', label: 'z-index', detail: 'Stacking order', body: 'z-index: $1;' },
  { trigger: 'overflow', label: 'overflow', detail: 'Clip or scroll', body: 'overflow: $1;' },
  { trigger: 'trans', label: 'transition', detail: 'Animate changes', body: 'transition: $1;' },
  { trigger: 'transform', label: 'transform', detail: 'Move / scale', body: 'transform: $1;' },
  { trigger: 'cursor', label: 'cursor', detail: 'Pointer style', body: 'cursor: $1;' },
  { trigger: 'opacity', label: 'opacity', detail: 'Transparency', body: 'opacity: $1;' },
  { trigger: 'media', label: '@media', detail: 'Responsive rule', body: '@media (max-width: $1) {\n  $2\n}' },
  { trigger: 'keyframes', label: '@keyframes', detail: 'Animation steps', body: '@keyframes $1 {\n  from {\n    $2\n  }\n  to {\n    $3\n  }\n}' },
  { trigger: 'var', label: 'var()', detail: 'Read a variable', body: 'var(--$1)' },
  { trigger: 'clamp', label: 'clamp()', detail: 'Bounded value', body: 'clamp($1, $2, $3)' },
  { trigger: 'import', label: '@import', detail: 'Load another file', body: '@import url("$1");' },
];

const JS_SNIPPETS: readonly Snippet[] = [
  { trigger: 'log', label: 'console.log', detail: 'Print a value', body: 'console.log($1);' },
  { trigger: 'warn', label: 'console.warn', detail: 'Print a warning', body: 'console.warn($1);' },
  { trigger: 'err', label: 'console.error', detail: 'Print an error', body: 'console.error($1);' },
  { trigger: 'fn', label: 'function', detail: 'Function block', body: 'function $1() {\n  $2\n}' },
  { trigger: 'function', label: 'function', detail: 'Function block', body: 'function $1() {\n  $2\n}' },
  { trigger: 'arrow', label: 'Arrow function', detail: 'const fn = () => {}', body: 'const $1 = ($2) => {\n  $3\n};' },
  { trigger: 'for', label: 'for loop', detail: 'Count up', body: 'for (let i = 0; i < $1; i += 1) {\n  $2\n}' },
  { trigger: 'forEach', label: 'forEach', detail: 'Loop an array', body: '$1.forEach((item, index) => {\n  $2\n});' },
  { trigger: 'if', label: 'if', detail: 'Branch', body: 'if ($1) {\n  $2\n}' },
  { trigger: 'else', label: 'else', detail: 'Other branch', body: 'else {\n  $1\n}' },
  { trigger: 'while', label: 'while', detail: 'Repeat while true', body: 'while ($1) {\n  $2\n}' },
  { trigger: 'try', label: 'try / catch', detail: 'Handle failure', body: 'try {\n  $1\n} catch (error) {\n  console.error(error);\n}' },
  { trigger: 'switch', label: 'switch', detail: 'Match a value', body: 'switch ($1) {\n  case $2:\n    $3\n    break;\n  default:\n    break;\n}' },
  { trigger: 'const', label: 'const', detail: 'Fixed variable', body: 'const $1 = $2;' },
  { trigger: 'let', label: 'let', detail: 'Reassignable variable', body: 'let $1 = $2;' },
  { trigger: 'qs', label: 'querySelector', detail: 'Find one element', body: "document.querySelector('$1')" },
  { trigger: 'qsa', label: 'querySelectorAll', detail: 'Find every match', body: "document.querySelectorAll('$1')" },
  { trigger: 'on', label: 'addEventListener', detail: 'React to an event', body: "document.querySelector('$1').addEventListener('$2', (event) => {\n  $3\n});" },
  { trigger: 'timeout', label: 'setTimeout', detail: 'Run once later', body: 'setTimeout(() => {\n  $1\n}, $2);' },
  { trigger: 'interval', label: 'setInterval', detail: 'Run on a timer', body: 'setInterval(() => {\n  $1\n}, $2);' },
  {
    trigger: 'fetch',
    label: 'fetch',
    detail: 'Request JSON',
    body:
      "fetch('$1')\n  .then((response) => response.json())\n  .then((data) => {\n" +
      '    $2\n  })\n  .catch((error) => console.error(error));',
  },
  { trigger: 'map', label: 'map', detail: 'Transform an array', body: '$1.map((item) => $2)' },
  { trigger: 'filter', label: 'filter', detail: 'Keep some items', body: '$1.filter((item) => $2)' },
  { trigger: 'reduce', label: 'reduce', detail: 'Fold into one value', body: '$1.reduce((accumulator, item) => accumulator, $2)' },
  { trigger: 'class', label: 'class', detail: 'Class skeleton', body: 'class $1 {\n  constructor() {\n    $2\n  }\n}' },
  { trigger: 'dom', label: 'DOMContentLoaded', detail: 'Run after the page', body: "document.addEventListener('DOMContentLoaded', () => {\n  $1\n});" },
];

const SNIPPETS: Record<SnippetLanguage, readonly Snippet[]> = {
  html: HTML_SNIPPETS,
  css: CSS_SNIPPETS,
  js: JS_SNIPPETS,
};

/** Maps a project file to the shortcut set that fits it. */
export function languageForPath(path: string): SnippetLanguage | null {
  switch (getFileExtension(path).toLowerCase()) {
    case '.html':
      return 'html';
    case '.css':
      return 'css';
    case '.js':
      return 'js';
    default:
      return null;
  }
}

/** Reads the shortcut word sitting immediately before the caret. */
export function readToken(value: string, caret: number): TokenAtCaret | null {
  const position = Math.max(0, Math.min(caret, value.length));
  const lineStart = value.lastIndexOf('\n', position - 1) + 1;
  const linePrefix = value.slice(lineStart, position);

  const match = TOKEN_PATTERN.exec(linePrefix);
  if (!match || match[0].length === 0) {
    return null;
  }

  const indent = /^[ \t]*/.exec(linePrefix)?.[0] ?? '';
  return { token: match[0], start: position - match[0].length, indent };
}

/**
 * Shortcuts for the word under the caret, best match first.
 *
 * A single letter only ever matches a single-letter shortcut, so ordinary
 * typing does not pop the list open on every keystroke.
 */
export function findSuggestions(language: SnippetLanguage, rawToken: string): Snippet[] {
  const token = rawToken.trim().toLowerCase();
  if (!token) {
    return [];
  }

  const pool = SNIPPETS[language];
  const singleLetterWord = /^[a-z0-9]$/.test(token);
  const abbreviation = language === 'html' ? buildAbbreviation(token) : null;
  const exactPool = pool.some((snippet) => snippet.trigger.toLowerCase() === token);

  if (singleLetterWord && !exactPool && !abbreviation) {
    return [];
  }

  const matches: Snippet[] = [];
  for (const snippet of pool) {
    if (snippet.trigger.toLowerCase().startsWith(token)) {
      matches.push(snippet);
    }
  }

  if (abbreviation && !matches.some((snippet) => snippet.trigger.toLowerCase() === token)) {
    matches.push(abbreviation);
  }

  // Exact triggers first, then shortest. `sort` is stable, so the curated
  // order above breaks remaining ties (Form before Footer).
  matches.sort((left, right) => {
    const leftExact = left.trigger.toLowerCase() === token ? 0 : 1;
    const rightExact = right.trigger.toLowerCase() === token ? 0 : 1;
    if (leftExact !== rightExact) {
      return leftExact - rightExact;
    }
    return left.trigger.length - right.trigger.length;
  });

  return matches.slice(0, MAX_SUGGESTIONS);
}

/**
 * Turns an Emmet-style abbreviation such as `div.box` or `nav>ul>li` into a
 * shortcut. Returns null when the word is not a known tag, which is what keeps
 * ordinary prose from being treated as markup.
 */
export function buildAbbreviation(token: string): Snippet | null {
  if (!/[A-Za-z]/.test(token) || !/^[A-Za-z.#>]/.test(token)) {
    return null;
  }

  const parts = token.split('>');
  if (parts.length > 6) {
    return null;
  }

  const nodes: AbbreviationNode[] = [];
  for (const part of parts) {
    const node = parseAbbreviationNode(part);
    if (!node) {
      return null;
    }
    nodes.push(node);
  }

  return {
    trigger: token,
    label: token,
    detail: previewTag(nodes[0]!),
    body: renderAbbreviation(nodes),
  };
}

/**
 * Inserts a newline plus the right indentation, growing the indent when the
 * line just opened a block.
 */
export function indentAfterEnter(value: string, caret: number): string {
  const position = Math.max(0, Math.min(caret, value.length));
  const lineStart = value.lastIndexOf('\n', position - 1) + 1;
  const linePrefix = value.slice(lineStart, position);
  const indent = /^[ \t]*/.exec(linePrefix)?.[0] ?? '';

  const lastCharacter = linePrefix.trimEnd().slice(-1);
  const opensBlock = lastCharacter === '{' || lastCharacter === '(' || lastCharacter === '[' || lastCharacter === '>';

  return `\n${indent}${opensBlock ? '  ' : ''}`;
}

/**
 * Replaces the token with the shortcut body, indents every line after the
 * first to the current line, and reports where the caret should land.
 */
export function expandSnippet(snippet: Snippet, context: TokenAtCaret): SnippetExpansion {
  let text = '';
  let caret: number | null = null;

  for (let index = 0; index < snippet.body.length; index += 1) {
    const character = snippet.body[index]!;

    if (character === '$' && /[0-9]/.test(snippet.body[index + 1] ?? '')) {
      let end = index + 1;
      while (end < snippet.body.length && /[0-9]/.test(snippet.body[end]!)) {
        end += 1;
      }
      if (caret === null) {
        caret = text.length;
      }
      index = end - 1;
      continue;
    }

    text += character;
  }

  const indented = text
    .split('\n')
    .map((line, index) => (index === 0 ? line : `${context.indent}${line}`))
    .join('\n');

  const adjustment = caret === null ? 0 : context.indent.length * countNewlines(text.slice(0, caret));
  const selectionStart = caret === null ? indented.length : caret + adjustment;

  return { text: indented, selectionStart, selectionEnd: selectionStart };
}

function countNewlines(value: string): number {
  let count = 0;
  for (const character of value) {
    if (character === '\n') {
      count += 1;
    }
  }
  return count;
}

interface AbbreviationNode {
  readonly tag: string;
  readonly classes: readonly string[];
  readonly id: string | null;
}

function parseAbbreviationNode(part: string): AbbreviationNode | null {
  const match = /^([A-Za-z][A-Za-z0-9-]*)?((?:[.#][A-Za-z0-9_-]+)*)$/.exec(part);
  if (!match) {
    return null;
  }

  const tag = (match[1] ?? 'div').toLowerCase();
  if (!HTML_TAGS.has(tag)) {
    return null;
  }

  const classes: string[] = [];
  let id: string | null = null;

  for (const chunk of match[2]?.match(/[.#][A-Za-z0-9_-]+/g) ?? []) {
    const value = chunk.slice(1);
    if (!value) {
      continue;
    }
    if (chunk[0] === '.') {
      classes.push(value);
    } else {
      id = value;
    }
  }

  return { tag, classes, id };
}

function renderAttributes(node: AbbreviationNode): string {
  let attributes = '';
  if (node.id) {
    attributes += ` id="${node.id}"`;
  }
  if (node.classes.length > 0) {
    attributes += ` class="${node.classes.join(' ')}"`;
  }
  return attributes;
}

function renderAbbreviation(nodes: readonly AbbreviationNode[]): string {
  const render = (index: number, depth: number): string => {
    const node = nodes[index]!;
    const pad = '  '.repeat(depth);
    const attributes = renderAttributes(node);

    if (VOID_TAGS.has(node.tag)) {
      return `${pad}<${node.tag}${attributes} />$1`;
    }

    const open = `${pad}<${node.tag}${attributes}>`;
    const close = `</${node.tag}>`;

    if (index === nodes.length - 1) {
      return `${open}$1${close}`;
    }

    return `${open}\n${render(index + 1, depth + 1)}\n${pad}${close}`;
  };

  return render(0, 0);
}

function previewTag(node: AbbreviationNode): string {
  if (VOID_TAGS.has(node.tag)) {
    return `<${node.tag}${renderAttributes(node)} />`;
  }
  return `<${node.tag}${renderAttributes(node)}>`;
}
