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

const s = (trigger: string, label: string, detail: string, body: string): Snippet => ({
  trigger,
  label,
  detail,
  body,
});

const HTML_SNIPPETS: readonly Snippet[] = [
  s('!', 'HTML5 page', 'Full page skeleton',
    '<!doctype html>\n<html lang="en">\n  <head>\n    <meta charset="UTF-8" />\n' +
    '    <meta name="viewport" content="width=device-width, initial-scale=1.0" />\n' +
    '    <title>$1</title>\n  </head>\n  <body>\n    $2\n  </body>\n</html>'),
  s('html5', 'HTML5 page', 'Full page skeleton',
    '<!doctype html>\n<html lang="en">\n  <head>\n    <meta charset="UTF-8" />\n' +
    '    <meta name="viewport" content="width=device-width, initial-scale=1.0" />\n' +
    '    <title>$1</title>\n  </head>\n  <body>\n    $2\n  </body>\n</html>'),
  s('charset', 'Meta charset', 'UTF-8 encoding', '<meta charset="UTF-8" />'),
  s('viewport', 'Meta viewport', 'Fit the phone screen',
    '<meta name="viewport" content="width=device-width, initial-scale=1.0" />'),
  s('desc', 'Meta description', 'Search summary', '<meta name="description" content="$1" />'),
  s('og', 'Open Graph', 'Social preview card',
    '<meta property="og:title" content="$1" />\n<meta property="og:description" content="$2" />'),
  s('favicon', 'Favicon', 'Tab icon', '<link rel="icon" href="$1.ico" />'),
  s('canonical', 'Canonical URL', 'Preferred page address', '<link rel="canonical" href="$1" />'),
  s('card', 'Card', 'Title + text block',
    '<div class="card">\n  <h3>$1</h3>\n  <p>$2</p>\n</div>'),
  s('hero', 'Hero', 'Big intro block',
    '<section class="hero">\n  <h1>$1</h1>\n  <p>$2</p>\n  <button type="button">Get started</button>\n</section>'),
  s('navbar', 'Navbar', 'Top navigation',
    '<nav class="navbar">\n  <strong>$1</strong>\n  <ul>\n    <li><a href="#">Home</a></li>\n    <li><a href="#">About</a></li>\n  </ul>\n</nav>'),
  s('form', 'Form', 'Form with a button', '<form>\n  $1\n  <button type="submit">Send</button>\n</form>'),
  s('input', 'Input', 'Text field', '<input type="text" name="$1" placeholder="$2" />'),
  s('email', 'Email input', 'E-mail field', '<input type="email" name="$1" placeholder="$2" />'),
  s('password', 'Password field', 'Hidden text', '<input type="password" name="$1" placeholder="$2" />'),
  s('number', 'Number input', 'Numbers only', '<input type="number" name="$1" min="$2" />'),
  s('search', 'Search input', 'Search field', '<input type="search" name="$1" placeholder="$2" />'),
  s('tel', 'Phone input', 'Telephone field', '<input type="tel" name="$1" placeholder="$2" />'),
  s('url', 'URL input', 'Web address field', '<input type="url" name="$1" placeholder="$2" />'),
  s('date', 'Date input', 'Date picker', '<input type="date" name="$1" />'),
  s('time', 'Time input', 'Time picker', '<input type="time" name="$1" />'),
  s('file', 'File input', 'File picker', '<input type="file" name="$1" />'),
  s('range', 'Range slider', 'Slider control', '<input type="range" name="$1" min="$2" max="$3" />'),
  s('color', 'Colour input', 'Colour picker', '<input type="color" name="$1" value="#16834b" />'),
  s('checkbox', 'Checkbox', 'Tick box', '<label><input type="checkbox" name="$1" /> $2</label>'),
  s('radio', 'Radio button', 'One-of-many choice', '<label><input type="radio" name="$1" value="$2" /> $3</label>'),
  s('button', 'Button', 'Clickable button', '<button type="button">$1</button>'),
  s('ul', 'List', 'Unordered list', '<ul>\n  <li>$1</li>\n</ul>'),
  s('ol', 'Numbered list', 'Ordered list', '<ol>\n  <li>$1</li>\n</ol>'),
  s('table', 'Table', 'Head + body rows',
    '<table>\n  <thead>\n    <tr>\n      <th>$1</th>\n    </tr>\n  </thead>\n' +
    '  <tbody>\n    <tr>\n      <td>$2</td>\n    </tr>\n  </tbody>\n</table>'),
  s('select', 'Select', 'Dropdown', '<select name="$1">\n  <option value="$2">$3</option>\n</select>'),
  s('textarea', 'Textarea', 'Multi-line field', '<textarea name="$1" rows="4">$2</textarea>'),
  s('label', 'Label', 'Field label', '<label for="$1">$2</label>'),
  s('a', 'Link', 'Anchor tag', '<a href="$1">$2</a>'),
  s('img', 'Image', 'Image with alt text', '<img src="$1" alt="$2" />'),
  s('picture', 'Picture', 'Responsive image', '<picture>\n  <source srcset="$1" />\n  <img src="$2" alt="$3" />\n</picture>'),
  s('link', 'Stylesheet', 'Links a .css file', '<link rel="stylesheet" href="$1.css" />'),
  s('script', 'Script', 'Links a .js file', '<script src="$1.js"></script>'),
  s('style', 'Style block', 'Inline CSS', '<style>\n  $1\n</style>'),
  s('meta', 'Meta tag', 'Document metadata', '<meta name="$1" content="$2" />'),
  s('iframe', 'Iframe', 'Embedded page', '<iframe src="$1" title="$2"></iframe>'),
  s('video', 'Video', 'Video player', '<video src="$1" controls></video>'),
  s('audio', 'Audio', 'Audio player', '<audio src="$1" controls></audio>'),
  s('details', 'Details', 'Expandable block', '<details>\n  <summary>$1</summary>\n  $2\n</details>'),
  s('dialog', 'Dialog', 'Popup window', '<dialog>\n  <p>$1</p>\n  <button type="button" data-close>Close</button>\n</dialog>'),
  s('template', 'Template', 'Hidden reusable markup', '<template>\n  $1\n</template>'),
];

const CSS_SNIPPETS: readonly Snippet[] = [
  // Layout
  s('flex', 'display: flex', 'Flex container', 'display: flex;'),
  s('flexc', 'Flex centre', 'Center both axes',
    'display: flex;\nalign-items: center;\njustify-content: center;'),
  s('stack', 'Stack', 'Column with gap',
    'display: flex;\nflex-direction: column;\ngap: $1;'),
  s('row', 'Row', 'Horizontal with gap',
    'display: flex;\nalign-items: center;\ngap: $1;'),
  s('grid', 'Auto grid', 'Responsive columns',
    'display: grid;\ngrid-template-columns: repeat(auto-fit, minmax(160px, 1fr));\ngap: $1;'),
  s('block', 'display: block', 'Block level', 'display: block;'),
  s('inline', 'display: inline', 'Inline level', 'display: inline;'),
  s('inlineblock', 'display: inline-block', 'Inline but sized', 'display: inline-block;'),
  s('inlineflex', 'display: inline-flex', 'Inline flex', 'display: inline-flex;'),
  s('none', 'display: none', 'Hide element', 'display: none;'),
  s('absolute', 'position: absolute', 'Leave the flow', 'position: absolute;\n$1'),
  s('relative', 'position: relative', 'Anchor children', 'position: relative;\n$1'),
  s('fixed', 'position: fixed', 'Stays on screen', 'position: fixed;\n$1'),
  s('sticky', 'position: sticky', 'Sticks on scroll', 'position: sticky;\ntop: 0;\n$1'),
  s('top', 'top', 'Top offset', 'top: $1;'),
  s('right', 'right', 'Right offset', 'right: $1;'),
  s('bottom', 'bottom', 'Bottom offset', 'bottom: $1;'),
  s('left', 'left', 'Left offset', 'left: $1;'),
  s('inset', 'inset', 'All four offsets', 'inset: $1;'),
  s('z', 'z-index', 'Stacking order', 'z-index: $1;'),
  s('overflow', 'overflow', 'Clip or scroll', 'overflow: $1;'),
  s('overflowx', 'overflow-x', 'Horizontal overflow', 'overflow-x: $1;'),
  s('overflowy', 'overflow-y', 'Vertical overflow', 'overflow-y: $1;'),
  s('float', 'float', 'Float a box', 'float: $1;'),
  s('clear', 'clear', 'Stop floating', 'clear: $1;'),
  s('order', 'order', 'Reorder flex item', 'order: $1;'),
  s('flexdir', 'flex-direction', 'Row or column', 'flex-direction: $1;'),
  s('flexwrap', 'flex-wrap', 'Allow wrapping', 'flex-wrap: $1;'),
  s('flexgrow', 'flex-grow', 'Grow to fill', 'flex-grow: $1;'),
  s('flexshrink', 'flex-shrink', 'Shrink allowance', 'flex-shrink: $1;'),
  s('flexbasis', 'flex-basis', 'Starting size', 'flex-basis: $1;'),
  s('justify', 'justify-content', 'Main axis alignment', 'justify-content: $1;'),
  s('align', 'align-items', 'Cross axis alignment', 'align-items: $1;'),
  s('place', 'place-items', 'Both axes at once', 'place-items: $1;'),
  s('gridcols', 'grid-template-columns', 'Column track list', 'grid-template-columns: $1;'),
  s('gridrows', 'grid-template-rows', 'Row track list', 'grid-template-rows: $1;'),
  s('gridgap', 'grid-gap', 'Grid spacing', 'gap: $1;'),
  s('colspan', 'grid-column', 'Column placement', 'grid-column: $1;'),
  s('rowspan', 'grid-row', 'Row placement', 'grid-row: $1;'),
  s('aspect', 'aspect-ratio', 'Width ÷ height', 'aspect-ratio: $1;'),
  s('objectfit', 'object-fit', 'How media fills its box', 'object-fit: $1;'),
  s('objectpos', 'object-position', 'Media alignment', 'object-position: $1;'),

  // Sizing
  s('width', 'width', 'Element width', 'width: $1;'),
  s('height', 'height', 'Element height', 'height: $1;'),
  s('maxw', 'max-width', 'Width ceiling', 'max-width: $1;'),
  s('minw', 'min-width', 'Width floor', 'min-width: $1;'),
  s('maxh', 'max-height', 'Height ceiling', 'max-height: $1;'),
  s('minh', 'min-height', 'Height floor', 'min-height: $1;'),
  s('full', 'Full width', 'Take the whole line', 'width: 100%;'),
  s('center', 'Centre block', 'Centre horizontally', 'margin: 0 auto;'),

  // Spacing
  s('margin', 'margin', 'Outer spacing', 'margin: $1;'),
  s('mt', 'margin-top', 'Space above', 'margin-top: $1;'),
  s('mr', 'margin-right', 'Space right', 'margin-right: $1;'),
  s('mb', 'margin-bottom', 'Space below', 'margin-bottom: $1;'),
  s('ml', 'margin-left', 'Space left', 'margin-left: $1;'),
  s('pad', 'padding', 'Inner spacing', 'padding: $1;'),
  s('pt', 'padding-top', 'Padding above', 'padding-top: $1;'),
  s('pr', 'padding-right', 'Padding right', 'padding-right: $1;'),
  s('pb', 'padding-bottom', 'Padding below', 'padding-bottom: $1;'),
  s('pl', 'padding-left', 'Padding left', 'padding-left: $1;'),
  s('gap', 'gap', 'Space between items', 'gap: $1;'),

  // Borders
  s('border', 'border', 'Border line', 'border: 1px solid $1;'),
  s('border0', 'No border', 'Remove borders', 'border: 0;'),
  s('bordert', 'border-top', 'Top border', 'border-top: 1px solid $1;'),
  s('borderb', 'border-bottom', 'Bottom border', 'border-bottom: 1px solid $1;'),
  s('radius', 'border-radius', 'Rounded corners', 'border-radius: $1;'),
  s('radius50', 'Pill shape', 'Fully rounded', 'border-radius: 999px;'),
  s('outline', 'outline', 'Focus ring', 'outline: $1;'),
  s('boxsizing', 'box-sizing', 'Include padding in width', 'box-sizing: border-box;'),
  s('shadow', 'box-shadow', 'Soft drop shadow', 'box-shadow: 0 4px 14px rgb(15 23 42 / 18%);'),
  s('shadowsm', 'Small shadow', 'Subtle lift', 'box-shadow: 0 1px 2px rgb(15 23 42 / 12%);'),

  // Typography
  s('font', 'font-family', 'Font stack', 'font-family: $1;'),
  s('fs', 'font-size', 'Text size', 'font-size: $1;'),
  s('fontw', 'font-weight', 'Boldness', 'font-weight: $1;'),
  s('bold', 'Bold', 'Heavy text', 'font-weight: 700;'),
  s('italic', 'Italic', 'Slanted text', 'font-style: italic;'),
  s('lh', 'line-height', 'Line spacing', 'line-height: $1;'),
  s('ls', 'letter-spacing', 'Character spacing', 'letter-spacing: $1;'),
  s('textc', 'text-align: center', 'Centre text', 'text-align: center;'),
  s('textalign', 'text-align', 'Horizontal alignment', 'text-align: $1;'),
  s('textdec', 'text-decoration', 'Underline etc.', 'text-decoration: $1;'),
  s('underline', 'Underline', 'Line under text', 'text-decoration: underline;'),
  s('uppercase', 'text-transform', 'All capitals', 'text-transform: uppercase;'),
  s('lowercase', 'text-transform', 'All small letters', 'text-transform: lowercase;'),
  s('capitalize', 'text-transform', 'First letter big', 'text-transform: capitalize;'),
  s('ellipsis', 'Truncate with …', 'Cut long lines', 'overflow: hidden;\ntext-overflow: ellipsis;\nwhite-space: nowrap;'),
  s('whitespace', 'white-space', 'Wrap control', 'white-space: $1;'),
  s('wordbreak', 'word-break', 'Break long words', 'word-break: $1;'),
  s('textindent', 'text-indent', 'First line indent', 'text-indent: $1;'),
  s('verticalalign', 'vertical-align', 'Inline alignment', 'vertical-align: $1;'),
  s('liststyle', 'list-style', 'Bullet style', 'list-style: $1;'),
  s('userselect', 'user-select', 'Allow selecting', 'user-select: $1;'),

  // Colour and backgrounds
  s('color', 'color', 'Text colour', 'color: $1;'),
  s('bg', 'background', 'Background colour', 'background-color: $1;'),
  s('bgimg', 'background-image', 'Image or gradient', 'background-image: $1;'),
  s('gradient', 'Linear gradient', 'Smooth colour blend', 'background: linear-gradient($1);'),
  s('bgcover', 'Cover image', 'Fill the box', 'background-size: cover;\nbackground-position: center;'),
  s('bgsize', 'background-size', 'Image sizing', 'background-size: $1;'),
  s('bgpos', 'background-position', 'Image placement', 'background-position: $1;'),
  s('bgrepeat', 'background-repeat', 'Tile control', 'background-repeat: $1;'),
  s('opacity', 'opacity', 'Transparency', 'opacity: $1;'),

  // Motion and effects
  s('trans', 'transition', 'Animate changes', 'transition: $1;'),
  s('transform', 'transform', 'Move / scale / rotate', 'transform: $1;'),
  s('rotate', 'Rotate', 'Turn an element', 'transform: rotate($1);'),
  s('scale', 'Scale', 'Grow or shrink', 'transform: scale($1);'),
  s('translate', 'Move', 'Shift an element', 'transform: translate($1);'),
  s('animation', 'animation', 'Run a keyframe set', 'animation: $1;'),
  s('keyframes', '@keyframes', 'Animation steps',
    '@keyframes $1 {\n  from {\n    $2\n  }\n  to {\n    $3\n  }\n}'),
  s('filter', 'filter', 'Blur, tint, grey', 'filter: $1;'),
  s('blur', 'Blur', 'Out of focus look', 'filter: blur($1);'),
  s('backdrop', 'Backdrop blur', 'Frosted glass', 'backdrop-filter: blur($1);'),
  s('clippath', 'clip-path', 'Cut the shape', 'clip-path: $1;'),
  s('mixblend', 'mix-blend-mode', 'Blend with below', 'mix-blend-mode: $1;'),
  s('visibility', 'visibility', 'Hide but keep space', 'visibility: $1;'),
  s('pointerevents', 'pointer-events', 'Click through', 'pointer-events: $1;'),
  s('cursor', 'cursor', 'Pointer style', 'cursor: $1;'),
  s('willchange', 'will-change', 'Hint for animation', 'will-change: $1;'),

  // CSS language tools
  s('media', '@media', 'Responsive rule', '@media (max-width: $1) {\n  $2\n}'),
  s('import', '@import', 'Load another file', '@import url("$1");'),
  s('var', 'var()', 'Read a variable', 'var(--$1)'),
  s('calc', 'calc()', 'Do maths', 'calc($1)'),
  s('clamp', 'clamp()', 'Bounded value', 'clamp($1, $2, $3)'),
  s('reset', 'Box reset', 'Universal box-sizing',
    '*,\n*::before,\n*::after {\n  box-sizing: border-box;\n}'),
];

const JS_SNIPPETS: readonly Snippet[] = [
  // Output
  s('log', 'console.log', 'Print a value', 'console.log($1);'),
  s('warn', 'console.warn', 'Print a warning', 'console.warn($1);'),
  s('err', 'console.error', 'Print an error', 'console.error($1);'),
  s('info', 'console.info', 'Print information', 'console.info($1);'),
  s('table', 'console.table', 'Print as a table', 'console.table($1);'),
  s('debug', 'console.debug', 'Debug message', 'console.debug($1);'),
  s('assert', 'console.assert', 'Print when false', 'console.assert($1, $2);'),

  // Building blocks
  s('fn', 'function', 'Function block', 'function $1() {\n  $2\n}'),
  s('function', 'function', 'Function block', 'function $1() {\n  $2\n}'),
  s('arrow', 'Arrow function', 'const fn = () => {}', 'const $1 = ($2) => {\n  $3\n};'),
  s('async', 'async function', 'Function that waits', 'async function $1() {\n  $2\n}'),
  s('await', 'await', 'Wait for a promise', 'await $1;'),
  s('return', 'return', 'Send a value back', 'return $1;'),
  s('const', 'const', 'Fixed variable', 'const $1 = $2;'),
  s('let', 'let', 'Reassignable variable', 'let $1 = $2;'),
  s('var', 'var', 'Old-style variable', 'var $1 = $2;'),
  s('class', 'class', 'Class skeleton', 'class $1 {\n  constructor() {\n    $2\n  }\n}'),
  s('extend', 'extends', 'Subclass', 'class $1 extends $2 {\n  $3\n}'),
  s('new', 'new', 'Make an instance', 'const $1 = new $2();'),
  s('destructure', 'Destructure', 'Pull values out', 'const { $1 } = $2;'),
  s('spread', 'Spread', 'Copy or join', 'const $1 = [...$2, $3];'),
  s('template', 'Template string', 'Text with values', 'const $1 = `${$2}`;'),
  s('ternary', 'Ternary', 'One-line if/else', 'const $1 = $2 ? $3 : $4;'),
  s('iife', 'IIFE', 'Run immediately', '(() => {\n  $1\n})();'),

  // Control flow
  s('if', 'if', 'Branch', 'if ($1) {\n  $2\n}'),
  s('else', 'else', 'Other branch', 'else {\n  $1\n}'),
  s('elseif', 'else if', 'Another branch', 'else if ($1) {\n  $2\n}'),
  s('for', 'for loop', 'Count up', 'for (let i = 0; i < $1; i += 1) {\n  $2\n}'),
  s('forof', 'for…of', 'Walk a list', 'for (const item of $1) {\n  $2\n}'),
  s('forin', 'for…in', 'Walk keys', 'for (const key in $1) {\n  $2\n}'),
  s('forEach', 'forEach', 'Loop an array', '$1.forEach((item, index) => {\n  $2\n});'),
  s('while', 'while', 'Repeat while true', 'while ($1) {\n  $2\n}'),
  s('dowhile', 'do…while', 'Run at least once', 'do {\n  $1\n} while ($2);'),
  s('switch', 'switch', 'Match a value',
    'switch ($1) {\n  case $2:\n    $3\n    break;\n  default:\n    break;\n}'),
  s('try', 'try / catch', 'Handle failure', 'try {\n  $1\n} catch (error) {\n  console.error(error);\n}'),
  s('finally', 'finally', 'Always runs', 'finally {\n  $1\n}'),
  s('throw', 'throw', 'Raise an error', 'throw new Error($1);'),
  s('break', 'break', 'Leave the loop', 'break;'),
  s('continue', 'continue', 'Skip to next round', 'continue;'),

  // Arrays
  s('map', 'map', 'Transform an array', '$1.map((item) => $2)'),
  s('filter', 'filter', 'Keep some items', '$1.filter((item) => $2)'),
  s('reduce', 'reduce', 'Fold into one value', '$1.reduce((accumulator, item) => accumulator, $2)'),
  s('find', 'find', 'First match', '$1.find((item) => $2)'),
  s('findindex', 'findIndex', 'Index of first match', '$1.findIndex((item) => $2)'),
  s('some', 'some', 'Any item matches?', '$1.some((item) => $2)'),
  s('every', 'every', 'All items match?', '$1.every((item) => $2)'),
  s('includes', 'includes', 'Is it in there?', '$1.includes($2)'),
  s('indexof', 'indexOf', 'Where is it?', '$1.indexOf($2)'),
  s('push', 'push', 'Add to the end', '$1.push($2);'),
  s('pop', 'pop', 'Remove the last', 'const $1 = $2.pop();'),
  s('shift', 'shift', 'Remove the first', 'const $1 = $2.shift();'),
  s('unshift', 'unshift', 'Add to the start', '$1.unshift($2);'),
  s('slice', 'slice', 'Copy a section', '$1.slice($2, $3)'),
  s('splice', 'splice', 'Cut and insert', '$1.splice($2, $3);'),
  s('concat', 'join arrays', 'Merge lists', '$1.concat($2)'),
  s('join', 'join', 'List to text', '$1.join($2)'),
  s('sort', 'sort', 'Put in order', '$1.sort((a, b) => a - b)'),
  s('reverse', 'reverse', 'Flip the order', '$1.reverse()'),
  s('flat', 'flatten', 'Un nest lists', '$1.flat($2)'),
  s('arrayis', 'Array.isArray', 'Is it a list?', 'Array.isArray($1)'),

  // Strings
  s('trim', 'trim', 'Cut the spaces', '$1.trim()'),
  s('split', 'split', 'Text to list', "$1.split('$2')"),
  s('replace', 'replace', 'Swap text', "$1.replace('$2', '$3')"),
  s('lower', 'toLowerCase', 'Small letters', '$1.toLowerCase()'),
  s('upper', 'toUpperCase', 'Capital letters', '$1.toUpperCase()'),
  s('startswith', 'startsWith', 'Begins with?', '$1.startsWith($2)'),
  s('endswith', 'endsWith', 'Ends with?', '$1.endsWith($2)'),
  s('repeat', 'repeat', 'Copy many times', '$1.repeat($2)'),
  s('padstart', 'padStart', 'Fill the front', '$1.padStart($2, $3)'),
  s('match', 'match', 'Regex search', '$1.match($2)'),
  s('number', 'Number', 'Text to number', 'Number($1)'),

  // DOM
  s('qs', 'querySelector', 'Find one element', "document.querySelector('$1')"),
  s('qsa', 'querySelectorAll', 'Find every match', "document.querySelectorAll('$1')"),
  s('byid', 'getElementById', 'Find by id', "document.getElementById('$1')"),
  s('create', 'createElement', 'Make an element', "document.createElement('$1')"),
  s('append', 'append', 'Add a child', '$1.append($2);'),
  s('remove', 'remove', 'Delete an element', '$1.remove();'),
  s('clone', 'cloneNode', 'Copy an element', '$1.cloneNode(true);'),
  s('setattr', 'setAttribute', 'Set an attribute', "$1.setAttribute('$2', $3);"),
  s('getattr', 'getAttribute', 'Read an attribute', "$1.getAttribute('$2')"),
  s('text', 'textContent', 'Safe text', '$1.textContent = $2;'),
  s('classadd', 'classList.add', 'Add a class', "$1.classList.add('$2');"),
  s('classremove', 'classList.remove', 'Drop a class', "$1.classList.remove('$2');"),
  s('classtoggle', 'classList.toggle', 'Flip a class', "$1.classList.toggle('$2');"),
  s('style', 'element.style', 'Set one style', "$1.style.$2 = $3;"),
  s('dataset', 'dataset', 'Read a data attribute', "$1.dataset.$2"),
  s('on', 'addEventListener', 'React to an event',
    "$1.addEventListener('$2', (event) => {\n  $3\n});"),
  s('off', 'removeEventListener', 'Stop listening', "$1.removeEventListener('$2', $3);"),
  s('dom', 'DOMContentLoaded', 'Run after the page',
    "document.addEventListener('DOMContentLoaded', () => {\n  $1\n});"),
  s('parent', 'closest', 'Nearest matching ancestor', "$1.closest('$2')"),
  s('rect', 'getBoundingClientRect', 'Where is it on screen', '$1.getBoundingClientRect()'),

  // Events
  s('click', 'click', 'Tap or click', "$1.addEventListener('click', (event) => {\n  $2\n});"),
  s('input', 'input', 'Every keystroke', "$1.addEventListener('input', (event) => {\n  $2\n});"),
  s('change', 'change', 'Value committed', "$1.addEventListener('change', (event) => {\n  $2\n});"),
  s('submit', 'submit', 'Form sent', "$1.addEventListener('submit', (event) => {\n  event.preventDefault();\n  $2\n});"),
  s('keydown', 'keydown', 'Key pressed', "$1.addEventListener('keydown', (event) => {\n  $2\n});"),
  s('keyup', 'keyup', 'Key released', "$1.addEventListener('keyup', (event) => {\n  $2\n});"),
  s('focus', 'focus', 'Element focused', "$1.addEventListener('focus', () => {\n  $2\n});"),
  s('blur', 'blur', 'Element left', "$1.addEventListener('blur', () => {\n  $2\n});"),
  s('scroll', 'scroll', 'Page scrolled', "$1.addEventListener('scroll', () => {\n  $2\n});"),
  s('resize', 'resize', 'Window resized', "$1.addEventListener('resize', () => {\n  $2\n});"),
  s('mouseover', 'mouseover', 'Pointer entered', "$1.addEventListener('mouseover', () => {\n  $2\n});"),
  s('touchstart', 'touchstart', 'Finger down', "$1.addEventListener('touchstart', () => {\n  $2\n});"),

  // Timers, network, storage
  s('timeout', 'setTimeout', 'Run once later', 'setTimeout(() => {\n  $1\n}, $2);'),
  s('interval', 'setInterval', 'Run on a timer', 'setInterval(() => {\n  $1\n}, $2);'),
  s('cleartimeout', 'clearTimeout', 'Cancel a timeout', 'clearTimeout($1);'),
  s('clearinterval', 'clearInterval', 'Cancel a timer', 'clearInterval($1);'),
  s('raf', 'requestAnimationFrame', 'Draw on next frame', 'requestAnimationFrame(() => {\n  $1\n});'),
  s('fetch', 'fetch', 'Request JSON',
    "fetch('$1')\n  .then((response) => response.json())\n  .then((data) => {\n" +
    '    $2\n  })\n  .catch((error) => console.error(error));'),
  s('then', 'then', 'Use a promise', '.then((value) => {\n  $1\n})'),
  s('catch', 'catch', 'Handle a failure', '.catch((error) => {\n  $1\n})'),
  s('promise', 'new Promise', 'Wrap callback code',
    'const $1 = new Promise((resolve, reject) => {\n  $2\n});'),
  s('promiseall', 'Promise.all', 'Wait for many', 'const $1 = await Promise.all($2);'),
  s('local', 'localStorage', 'Save on this device', "localStorage.setItem('$1', $2);"),
  s('localget', 'localStorage read', 'Read it back', "localStorage.getItem('$1')"),
  s('session', 'sessionStorage', 'Save for this tab', "sessionStorage.setItem('$1', $2);"),
  s('jsonparse', 'JSON.parse', 'Text to object', 'JSON.parse($1)'),
  s('jsonstring', 'JSON.stringify', 'Object to text', 'JSON.stringify($1)'),

  // Numbers, dates, odds and ends
  s('random', 'Math.random', 'Random 0…1', 'Math.random()'),
  s('round', 'Math.round', 'Round it', 'Math.round($1)'),
  s('floor', 'Math.floor', 'Round down', 'Math.floor($1)'),
  s('ceil', 'Math.ceil', 'Round up', 'Math.ceil($1)'),
  s('max', 'Math.max', 'Biggest value', 'Math.max($1, $2)'),
  s('min', 'Math.min', 'Smallest value', 'Math.min($1, $2)'),
  s('abs', 'Math.abs', 'Always positive', 'Math.abs($1)'),
  s('date', 'new Date', 'Right now', 'const $1 = new Date();'),
  s('uuid', 'random id', 'Unique id string', 'crypto.randomUUID()'),
  s('alert', 'alert', 'Pop-up message', 'alert($1);'),
  s('confirm', 'confirm', 'Yes / no box', 'confirm($1)'),
  s('prompt', 'prompt', 'Ask for text', "prompt('$1')"),
  s('parsefloat', 'parseFloat', 'Text to decimal', 'parseFloat($1)'),
  s('isnumber', 'Number.isNaN', 'Is it not a number?', 'Number.isNaN($1)'),
  s('objectkeys', 'Object.keys', 'List the keys', 'Object.keys($1)'),
  s('objectvalues', 'Object.values', 'List the values', 'Object.values($1)'),
  s('objectentries', 'Object.entries', 'List key + value', 'Object.entries($1)'),
];

const SNIPPETS: Record<SnippetLanguage, readonly Snippet[]> = {
  html: HTML_SNIPPETS,
  css: CSS_SNIPPETS,
  js: JS_SNIPPETS,
};

/** Every shortcut for a language, used by the settings cheat sheet. */
export function listSnippets(language: SnippetLanguage): readonly Snippet[] {
  return SNIPPETS[language];
}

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
