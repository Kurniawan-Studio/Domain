/**
 * Every HTML and SVG element, spelled out as a shortcut.
 *
 * A tag entry only needs its name: the label, the hint and a plain body are
 * filled in from the tag itself. Anything worth a better body (attributes,
 * nesting) says so explicitly, which is why this file reads like a table of
 * contents rather than a pile of markup.
 */
export interface TagDefinition {
  readonly tag: string;
  /** Friendly name shown in the popup. */
  readonly label: string;
  /** Short hint shown beside the name. */
  readonly detail: string;
  /** Inserted text; `$1`, `$2` mark caret stops. Defaults to a plain element. */
  readonly body?: string;
}

/** Elements that never hold content, so they are written self-closed. */
export const HTML_VOID_TAGS: ReadonlySet<string> = new Set([
  'area',
  'base',
  'br',
  'col',
  'embed',
  'hr',
  'img',
  'input',
  'link',
  'meta',
  'param',
  'source',
  'track',
  'wbr',
]);

/** SVG shapes and settings that never hold content either. */
export const SVG_EMPTY_TAGS: ReadonlySet<string> = new Set([
  'animate',
  'animateColor',
  'animateMotion',
  'animateTransform',
  'circle',
  'discard',
  'ellipse',
  'feBlend',
  'feColorMatrix',
  'feComponentTransfer',
  'feComposite',
  'feConvolveMatrix',
  'feDiffuseLighting',
  'feDisplacementMap',
  'feDistantLight',
  'feDropShadow',
  'feFlood',
  'feFuncA',
  'feFuncB',
  'feFuncG',
  'feFuncR',
  'feGaussianBlur',
  'feImage',
  'feMergeNode',
  'feMorphology',
  'feOffset',
  'fePointLight',
  'feSpecularLighting',
  'feSpotLight',
  'feTile',
  'feTurbulence',
  'hatchpath',
  'image',
  'line',
  'mpath',
  'path',
  'polygon',
  'polyline',
  'rect',
  'set',
  'stop',
  'use',
]);

/** Tags that are written without a closing tag when an abbreviation nests them. */
export const CHILDLESS_TAGS: ReadonlySet<string> = new Set([
  ...HTML_VOID_TAGS,
  ...SVG_EMPTY_TAGS,
]);

const t = (tag: string, label: string, detail: string, body?: string): TagDefinition =>
  body === undefined ? { tag, label, detail } : { tag, label, detail, body };

const HEADING = (level: number, label: string): TagDefinition =>
  t(`h${level}`, `Heading ${level}`, label, `<h${level}>$1</h${level}>`);

/**
 * The HTML Living Standard elements, plus the handful of obsolete ones that
 * still turn up in old pages people are asked to edit.
 */
export const HTML_TAG_DEFINITIONS: readonly TagDefinition[] = [
  // Document
  t('html', 'HTML root', 'Whole document shell', '<html lang="en">\n  $1\n</html>'),
  t('head', 'Head', 'Metadata container', '<head>\n  $1\n</head>'),
  t('body', 'Body', 'Everything people see', '<body>\n  $1\n</body>'),
  t('title', 'Title', 'Name in the browser tab', '<title>$1</title>'),
  t('base', 'Base URL', 'Root for relative links', '<base href="$1" />'),
  t('link', 'Stylesheet', 'Links a .css file', '<link rel="stylesheet" href="$1.css" />'),
  t('meta', 'Meta tag', 'Document metadata', '<meta name="$1" content="$2" />'),
  t('style', 'Style block', 'Inline CSS', '<style>\n  $1\n</style>'),
  t('script', 'Script', 'Links a .js file', '<script src="$1.js"></script>'),
  t('noscript', 'No script', 'Shown when JS is off', '<noscript>\n  $1\n</noscript>'),
  t('template', 'Template', 'Hidden reusable markup', '<template>\n  $1\n</template>'),
  t('slot', 'Slot', 'Web component outlet', '<slot name="$1">$2</slot>'),

  // Sections
  t('header', 'Header', 'Top of a section', '<header>\n  $1\n</header>'),
  t('footer', 'Footer', 'Bottom of a section', '<footer>\n  $1\n</footer>'),
  t('main', 'Main', 'The one main area', '<main id="main">\n  $1\n</main>'),
  t('nav', 'Nav', 'Navigation block', '<nav>\n  $1\n</nav>'),
  t('section', 'Section', 'Themed group of content', '<section>\n  $1\n</section>'),
  t('article', 'Article', 'Self-contained story', '<article>\n  $1\n</article>'),
  t('aside', 'Aside', 'Related side content', '<aside>\n  $1\n</aside>'),
  t('hgroup', 'Heading group', 'Headings as one unit', '<hgroup>\n  <h1>$1</h1>\n  <h2>$2</h2>\n</hgroup>'),
  t('search', 'Search', 'Search section', '<search>\n  $1\n</search>'),
  t('address', 'Address', 'Contact details', '<address>\n  $1\n</address>'),
  t('div', 'Division', 'Generic block', '<div>\n  $1\n</div>'),
  t('span', 'Span', 'Generic inline run', '<span>$1</span>'),

  // Headings
  HEADING(1, 'Biggest heading'),
  HEADING(2, 'Section heading'),
  HEADING(3, 'Sub-section heading'),
  HEADING(4, 'Small heading'),
  HEADING(5, 'Smaller heading'),
  HEADING(6, 'Smallest heading'),

  // Text
  t('p', 'Paragraph', 'Block of text', '<p>$1</p>'),
  t('br', 'Line break', 'Soft new line', '<br />'),
  t('hr', 'Rule', 'Divider line', '<hr />'),
  t('pre', 'Preformatted', 'Keeps spaces and lines', '<pre>\n  $1\n</pre>'),
  t('blockquote', 'Quote block', 'Indented quotation', '<blockquote cite="$1">\n  $2\n</blockquote>'),
  t('q', 'Inline quote', 'Short quotation', '<q cite="$1">$2</q>'),
  t('cite', 'Citation', 'Title of a work', '<cite>$1</cite>'),
  t('abbr', 'Abbreviation', 'Short form with a title', '<abbr title="$1">$2</abbr>'),
  t('dfn', 'Definition', 'Term being defined', '<dfn>$1</dfn>'),
  t('time', 'Time', 'Machine readable time', '<time datetime="$1">$2</time>'),
  t('data', 'Data value', 'Machine readable value', '<data value="$1">$2</data>'),
  t('mark', 'Marked', 'Highlighted text', '<mark>$1</mark>'),
  t('em', 'Emphasis', 'Stressed text', '<em>$1</em>'),
  t('strong', 'Strong', 'Extra important', '<strong>$1</strong>'),
  t('b', 'Bold', 'Attention text', '<b>$1</b>'),
  t('i', 'Italic', 'Alternative voice', '<i>$1</i>'),
  t('u', 'Unarticulated', 'Underlined', '<u>$1</u>'),
  t('s', 'Struck out', 'No longer true', '<s>$1</s>'),
  t('small', 'Small', 'Side comments', '<small>$1</small>'),
  t('code', 'Code', 'Inline code', '<code>$1</code>'),
  t('kbd', 'Keyboard', 'Key to press', '<kbd>$1</kbd>'),
  t('samp', 'Sample', 'Program output', '<samp>$1</samp>'),
  t('var', 'Variable', 'Math or code name', '<var>$1</var>'),
  t('sub', 'Subscript', 'Lowered text', '<sub>$1</sub>'),
  t('sup', 'Superscript', 'Raised text', '<sup>$1</sup>'),
  t('del', 'Deleted', 'Removed text', '<del datetime="$1">$2</del>'),
  t('ins', 'Inserted', 'Added text', '<ins datetime="$1">$2</ins>'),
  t('bdi', 'BDI isolate', 'Isolate a name', '<bdi>$1</bdi>'),
  t('bdo', 'BDO override', 'Force text direction', '<bdo dir="rtl">$1</bdo>'),
  t('ruby', 'Ruby', 'Text with an annotation', '<ruby>\n  $1\n  <rt>$2</rt>\n</ruby>'),
  t('rt', 'Ruby text', 'Pronunciation note', '<rt>$1</rt>'),
  t('rp', 'Ruby fallback', 'Parentheses for old browsers', '<rp>($1)</rp>'),
  t('wbr', 'Word break', 'Allowed line break', '<wbr />'),

  // Lists
  t('ul', 'List', 'Unordered list', '<ul>\n  <li>$1</li>\n</ul>'),
  t('ol', 'Numbered list', 'Ordered list', '<ol>\n  <li>$1</li>\n</ol>'),
  t('menu', 'Menu', 'List of commands', '<menu>\n  <li>$1</li>\n</menu>'),
  t('li', 'List item', 'One row of a list', '<li>$1</li>'),
  t('dl', 'Description list', 'Term plus definition', '<dl>\n  <dt>$1</dt>\n  <dd>$2</dd>\n</dl>'),
  t('dt', 'Term', 'Name in a list', '<dt>$1</dt>'),
  t('dd', 'Definition', 'Description in a list', '<dd>$1</dd>'),

  // Tables
  t('table', 'Table', 'Head and body rows',
    '<table>\n  <thead>\n    <tr>\n      <th>$1</th>\n    </tr>\n  </thead>\n' +
    '  <tbody>\n    <tr>\n      <td>$2</td>\n    </tr>\n  </tbody>\n</table>'),
  t('caption', 'Caption', 'Title above the table', '<caption>$1</caption>'),
  t('colgroup', 'Column group', 'Settings for columns', '<colgroup>\n  <col span="$1" />\n</colgroup>'),
  t('col', 'Column', 'One column rule', '<col span="$1" />'),
  t('thead', 'Table head', 'Header rows', '<thead>\n  <tr>\n    <th>$1</th>\n  </tr>\n</thead>'),
  t('tbody', 'Table body', 'Data rows', '<tbody>\n  <tr>\n    <td>$1</td>\n  </tr>\n</tbody>'),
  t('tfoot', 'Table foot', 'Summary rows', '<tfoot>\n  <tr>\n    <td>$1</td>\n  </tr>\n</tfoot>'),
  t('tr', 'Table row', 'One row', '<tr>\n  <td>$1</td>\n</tr>'),
  t('th', 'Header cell', 'Column heading', '<th scope="col">$1</th>'),
  t('td', 'Data cell', 'One cell', '<td>$1</td>'),

  // Forms
  t('form', 'Form', 'Form with a submit button',
    '<form>\n  $1\n  <button type="submit">Send</button>\n</form>'),
  t('input', 'Input', 'Text field', '<input type="text" name="$1" placeholder="$2" />'),
  t('button', 'Button', 'Clickable button', '<button type="button">$1</button>'),
  t('select', 'Select', 'Dropdown list',
    '<select name="$1">\n  <option value="$2">$3</option>\n</select>'),
  t('optgroup', 'Option group', 'Grouped choices',
    '<optgroup label="$1">\n  <option value="$2">$3</option>\n</optgroup>'),
  t('option', 'Option', 'One choice', '<option value="$1">$2</option>'),
  t('textarea', 'Textarea', 'Multi-line field', '<textarea name="$1" rows="4">$2</textarea>'),
  t('label', 'Label', 'Caption for a field', '<label for="$1">$2</label>'),
  t('fieldset', 'Field set', 'Group of fields', '<fieldset>\n  <legend>$1</legend>\n  $2\n</fieldset>'),
  t('legend', 'Legend', 'Title of a field set', '<legend>$1</legend>'),
  t('datalist', 'Data list', 'Suggestions for an input',
    '<datalist id="$1">\n  <option value="$2" />\n</datalist>'),
  t('output', 'Output', 'Result of a calculation', '<output for="$1">$2</output>'),
  t('progress', 'Progress', 'How far along', '<progress value="$1" max="$2">$3</progress>'),
  t('meter', 'Meter', 'Value inside a range', '<meter value="$1" min="$2" max="$3">$4</meter>'),

  // Media and embeds
  t('a', 'Link', 'Anchor with a target', '<a href="$1">$2</a>'),
  t('img', 'Image', 'Image with alt text', '<img src="$1" alt="$2" />'),
  t('picture', 'Picture', 'Responsive image',
    '<picture>\n  <source srcset="$1" />\n  <img src="$2" alt="$3" />\n</picture>'),
  t('source', 'Media source', 'File for picture or player', '<source src="$1" type="$2" />'),
  t('video', 'Video', 'Video player', '<video src="$1" controls></video>'),
  t('audio', 'Audio', 'Audio player', '<audio src="$1" controls></audio>'),
  t('track', 'Track', 'Subtitles or captions',
    '<track kind="subtitles" src="$1" srclang="$2" label="$3" />'),
  t('map', 'Image map', 'Clickable regions',
    '<map name="$1">\n  <area shape="rect" coords="$2" href="$3" alt="$4" />\n</map>'),
  t('area', 'Map area', 'One clickable region', '<area shape="rect" coords="$1" href="$2" alt="$3" />'),
  t('iframe', 'Iframe', 'Embedded page', '<iframe src="$1" title="$2"></iframe>'),
  t('embed', 'Embed', 'External content', '<embed src="$1" type="$2" />'),
  t('object', 'Object', 'External resource', '<object data="$1" type="$2">\n  $3\n</object>'),
  t('param', 'Parameter', 'Setting for an object', '<param name="$1" value="$2" />'),
  t('canvas', 'Canvas', 'Drawing surface', '<canvas width="$1" height="$2">$3</canvas>'),
  t('figure', 'Figure', 'Illustration block', '<figure>\n  $1\n  <figcaption>$2</figcaption>\n</figure>'),
  t('figcaption', 'Caption', 'Description of a figure', '<figcaption>$1</figcaption>'),
  t('dialog', 'Dialog', 'Popup window',
    '<dialog>\n  <p>$1</p>\n  <button type="button" data-close>Close</button>\n</dialog>'),
  t('details', 'Details', 'Expandable block',
    '<details>\n  <summary>$1</summary>\n  $2\n</details>'),
  t('summary', 'Summary', 'Label that opens details', '<summary>$1</summary>'),

  // Obsolete but still found in the wild
  t('center', 'Centred', 'Legacy centring', '<center>\n  $1\n</center>'),
  t('font', 'Font', 'Legacy colour and size', '<font color="$1" size="$2">$3</font>'),
  t('big', 'Big', 'Legacy larger text', '<big>$1</big>'),
  t('strike', 'Struck', 'Legacy strikethrough', '<strike>$1</strike>'),
  t('tt', 'Teletype', 'Legacy monospace', '<tt>$1</tt>'),
  t('acronym', 'Acronym', 'Legacy abbreviation', '<acronym title="$1">$2</acronym>'),
  t('blink', 'Blinking', 'Legacy flashing text', '<blink>$1</blink>'),
  t('marquee', 'Marquee', 'Legacy scrolling text', '<marquee>$1</marquee>'),
  t('dir', 'Directory list', 'Legacy directory', '<dir>\n  <li>$1</li>\n</dir>'),
  t('noframes', 'No frames', 'Fallback without frames', '<noframes>\n  $1\n</noframes>'),
  t('frameset', 'Frame set', 'Legacy page frames',
    '<frameset rows="$1">\n  <frame src="$2" />\n</frameset>'),
  t('frame', 'Frame', 'Legacy child window', '<frame src="$1" />'),
  t('applet', 'Applet', 'Legacy Java applet',
    '<applet code="$1" width="$2" height="$3"></applet>'),
  t('keygen', 'Key generator', 'Legacy key pair', '<keygen name="$1" />'),
  t('isindex', 'Is index', 'Legacy search field', '<isindex />'),
  t('basefont', 'Base font', 'Legacy default font', '<basefont size="$1" />'),
  t('xmp', 'Example', 'Legacy preformatted text', '<xmp>\n  $1\n</xmp>'),
  t('plaintext', 'Plain text', 'Legacy raw text', '<plaintext>$1</plaintext>'),
  t('listing', 'Listing', 'Legacy code block', '<listing>\n  $1\n</listing>'),
];

/**
 * SVG elements, so inline `<svg>` blocks and `.svg` files get the same
 * treatment as HTML.
 */
export const SVG_TAG_DEFINITIONS: readonly TagDefinition[] = [
  // Structure
  t('svg', 'SVG root', 'Vector drawing canvas',
    '<svg viewBox="0 0 24 24" width="24" height="24" xmlns="http://www.w3.org/2000/svg">\n  $1\n</svg>'),
  t('g', 'Group', 'Shapes sharing styles',
    '<g fill="none" stroke="currentColor" stroke-width="2">\n  $1\n</g>'),
  t('defs', 'Definitions', 'Hidden reusable parts', '<defs>\n  $1\n</defs>'),
  t('symbol', 'Symbol', 'Reusable icon shape',
    '<symbol id="$1" viewBox="0 0 24 24">\n  $2\n</symbol>'),
  t('use', 'Use', 'Reuse a defined shape', '<use href="#$1" />'),
  t('switch', 'Switch', 'First supported child', '<switch>\n  $1\n</switch>'),
  t('view', 'View', 'Viewport settings', '<view id="$1" viewBox="$2" />'),
  t('marker', 'Marker', 'Arrow head or dot',
    '<marker id="$1" markerWidth="10" markerHeight="10" refX="5" refY="5" orient="auto">\n  $2\n</marker>'),
  t('pattern', 'Pattern', 'Tiling fill', '<pattern id="$1" width="8" height="8" patternUnits="userSpaceOnUse">\n  $2\n</pattern>'),
  t('mask', 'Mask', 'Transparency map', '<mask id="$1">\n  $2\n</mask>'),
  t('clipPath', 'Clip path', 'Cut shapes out', '<clipPath id="$1">\n  $2\n</clipPath>'),
  t('filter', 'Filter', 'Effects container', '<filter id="$1">\n  $2\n</filter>'),
  t('foreignObject', 'Foreign object', 'HTML inside SVG',
    '<foreignObject x="$1" y="$2" width="$3" height="$4">\n  $5\n</foreignObject>'),

  // Shapes
  t('path', 'Path', 'Any outline', '<path d="$1" fill="none" stroke="currentColor" stroke-width="2" />'),
  t('rect', 'Rectangle', 'Box shape',
    '<rect x="$1" y="$2" width="$3" height="$4" rx="4" />'),
  t('circle', 'Circle', 'Round shape', '<circle cx="$1" cy="$2" r="$3" />'),
  t('ellipse', 'Ellipse', 'Stretched circle', '<ellipse cx="$1" cy="$2" rx="$3" ry="$4" />'),
  t('line', 'Line', 'Straight stroke',
    '<line x1="$1" y1="$2" x2="$3" y2="$4" />'),
  t('polyline', 'Polyline', 'Joined open path',
    '<polyline points="$1" fill="none" stroke="currentColor" stroke-width="2" />'),
  t('polygon', 'Polygon', 'Closed shape', '<polygon points="$1" fill="currentColor" />'),

  // Text
  t('text', 'SVG text', 'Vector lettering', '<text x="$1" y="$2" fill="currentColor">$3</text>'),
  t('tspan', 'Text span', 'Part of SVG text', '<tspan fill="currentColor">$1</tspan>'),
  t('textPath', 'Text path', 'Text along a path', '<textPath href="#$1">$2</textPath>'),
  t('title', 'SVG title', 'Hover tooltip', '<title>$1</title>'),
  t('desc', 'SVG description', 'Screen reader note', '<desc>$1</desc>'),
  t('metadata', 'Metadata', 'Extra information', '<metadata>$1</metadata>'),

  // Gradients and colour
  t('linearGradient', 'Linear gradient', 'Straight colour blend',
    '<linearGradient id="$1" x1="0" y1="0" x2="1" y2="1">\n  <stop offset="0%" stop-color="$2" />\n  <stop offset="100%" stop-color="$3" />\n</linearGradient>'),
  t('radialGradient', 'Radial gradient', 'Round colour blend',
    '<radialGradient id="$1" cx="0.5" cy="0.5" r="0.5">\n  <stop offset="0%" stop-color="$2" />\n  <stop offset="100%" stop-color="$3" />\n</radialGradient>'),
  t('stop', 'Gradient stop', 'One colour point', '<stop offset="$1%" stop-color="$2" />'),
  t('solidColor', 'Solid colour', 'Flat fill fallback', '<solidColor id="$1" color="$2" />'),

  // Animation
  t('animate', 'Animate', 'Tween one attribute',
    '<animate attributeName="$1" from="$2" to="$3" dur="1s" fill="freeze" />'),
  t('animateTransform', 'Animate transform', 'Tween a transform',
    '<animateTransform attributeName="transform" type="rotate" from="0" to="360" dur="1s" repeatCount="indefinite" />'),
  t('animateMotion', 'Animate motion', 'Move along a path',
    '<animateMotion dur="1s" repeatCount="indefinite">\n  <mpath href="#$1" />\n</animateMotion>'),
  t('set', 'Set value', 'Snap a value on a cue', '<set attributeName="$1" to="$2" />'),
  t('mpath', 'Motion path', 'Path for animateMotion', '<mpath href="#$1" />'),

  // Filters
  t('feGaussianBlur', 'Blur filter', 'Soften the drawing', '<feGaussianBlur stdDeviation="$1" />'),
  t('feDropShadow', 'Drop shadow', 'Shadow under a shape',
    '<feDropShadow dx="0" dy="2" stdDeviation="3" flood-opacity="0.3" />'),
  t('feColorMatrix', 'Colour matrix', 'Recolour or fade', '<feColorMatrix type="saturate" values="$1" />'),
  t('feOffset', 'Offset', 'Shift the drawing', '<feOffset dx="$1" dy="$2" />'),
  t('feMerge', 'Merge', 'Stack filter results', '<feMerge>\n  <feMergeNode in="$1" />\n</feMerge>'),
  t('feMergeNode', 'Merge node', 'One layer to stack', '<feMergeNode in="$1" />'),
  t('feBlend', 'Blend', 'Mix two layers', '<feBlend mode="$1" in2="$2" />'),
  t('feComposite', 'Composite', 'Combine two layers', '<feComposite operator="$1" in2="$2" />'),
  t('feFlood', 'Flood', 'Solid colour fill', '<feFlood flood-color="$1" flood-opacity="$2" />'),
  t('feTurbulence', 'Turbulence', 'Noise texture', '<feTurbulence baseFrequency="$1" numOctaves="$2" />'),
  t('feDisplacementMap', 'Displacement', 'Warp by a map', '<feDisplacementMap in="$1" in2="$2" scale="$3" />'),
  t('feMorphology', 'Morphology', 'Erode or dilate', '<feMorphology operator="$1" radius="$2" />'),
  t('feImage', 'Filter image', 'Bring in a bitmap', '<feImage href="$1" />'),
  t('feTile', 'Tile', 'Repeat a result', '<feTile />'),
  t('feComponentTransfer', 'Component transfer', 'Ramp each channel', '<feComponentTransfer>\n  $1\n</feComponentTransfer>'),
  t('feFuncR', 'Red ramp', 'Adjust the red channel', '<feFuncR type="$1" slope="$2" />'),
  t('feFuncG', 'Green ramp', 'Adjust the green channel', '<feFuncG type="$1" slope="$2" />'),
  t('feFuncB', 'Blue ramp', 'Adjust the blue channel', '<feFuncB type="$1" slope="$2" />'),
  t('feFuncA', 'Alpha ramp', 'Adjust the alpha channel', '<feFuncA type="$1" slope="$2" />'),
  t('feDiffuseLighting', 'Diffuse lighting', 'Matte light shading', '<feDiffuseLighting surfaceScale="$1">\n  $2\n</feDiffuseLighting>'),
  t('feSpecularLighting', 'Specular lighting', 'Shiny highlights', '<feSpecularLighting surfaceScale="$1">\n  $2\n</feSpecularLighting>'),
  t('feDistantLight', 'Distant light', 'Light from far away', '<feDistantLight azimuth="$1" elevation="$2" />'),
  t('fePointLight', 'Point light', 'Light from a spot', '<fePointLight x="$1" y="$2" z="$3" />'),
  t('feSpotLight', 'Spot light', 'Cone of light', '<feSpotLight x="$1" y="$2" z="$3" />'),

  // Images and links
  t('image', 'SVG image', 'Bitmap inside SVG', '<image href="$1" x="0" y="0" width="100%" height="100%" />'),
  t('a', 'SVG link', 'Clickable vector area', '<a href="$1">\n  $2\n</a>'),
  t('cursor', 'Cursor', 'Legacy pointer shape', '<cursor id="$1" href="$2" />'),
  t('colorProfile', 'Colour profile', 'ICC colour data', '<colorProfile name="$1" href="$2" />'),

  // Experimental mesh painting
  t('mesh', 'Mesh', 'Gradient mesh shape', '<mesh>\n  $1\n</mesh>'),
  t('meshgradient', 'Mesh gradient', 'Multi-point blend', '<meshgradient id="$1">\n  $2\n</meshgradient>'),
  t('meshpatch', 'Mesh patch', 'One gradient patch', '<meshpatch id="$1">\n  $2\n</meshpatch>'),
  t('meshrow', 'Mesh row', 'Row of gradient points', '<meshrow id="$1">\n  $2\n</meshrow>'),
  t('hatch', 'Hatch', 'Striped fill pattern', '<hatch id="$1" pitch="$2" rotate="45">\n  $3\n</hatch>'),
  t('hatchpath', 'Hatch path', 'Line inside a hatch', '<hatchpath d="$1" />'),
  t('discard', 'Discard', 'Free memory early', '<discard element="#$1" />'),
  t('unknown', 'Unknown SVG', 'Placeholder element', '<unknown>\n  $1\n</unknown>'),

  // Legacy glyph control
  t('altGlyph', 'Alt glyph', 'Legacy glyph source', '<altGlyph id="$1">$2</altGlyph>'),
  t('altGlyphDef', 'Alt glyph def', 'Legacy glyph list', '<altGlyphDef id="$1">\n  $2\n</altGlyphDef>'),
  t('altGlyphItem', 'Alt glyph item', 'Legacy glyph option', '<altGlyphItem glyphName="$1" />'),
];

/** HTML element names, used to recognise abbreviations such as `div.box`. */
export const HTML_TAG_NAMES: ReadonlySet<string> = new Set(
  HTML_TAG_DEFINITIONS.map((definition) => definition.tag),
);

/** SVG element names. */
export const SVG_TAG_NAMES: ReadonlySet<string> = new Set(
  SVG_TAG_DEFINITIONS.map((definition) => definition.tag),
);

/** Everything an abbreviation may be built from, HTML first. */
export const ALL_TAG_NAMES: ReadonlySet<string> = new Set([
  ...HTML_TAG_NAMES,
  ...SVG_TAG_NAMES,
]);
