import { describe, expect, it } from 'vitest';
import {
  buildAbbreviation,
  expandSnippet,
  findSuggestions,
  indentAfterEnter,
  languageForPath,
  listSnippets,
  readToken,
  type TokenAtCaret,
} from '../src/features/editor/snippets';

const HTML_CONTEXT: TokenAtCaret = { token: 'div.box', start: 0, indent: '' };

describe('reading the shortcut word', () => {
  it('takes the word immediately before the caret', () => {
    const value = '<div>\n  fo';
    expect(readToken(value, value.length)).toEqual({
      token: 'fo',
      start: 8,
      indent: '  ',
    });
  });

  it('stops at punctuation that cannot belong to a shortcut', () => {
    expect(readToken('  <a href="', 11)).toBeNull();
  });

  it('reads a plain word but offers nothing for it', () => {
    expect(readToken('hello world', 11)?.token).toBe('world');
    expect(findSuggestions('html', 'world')).toEqual([]);
  });
});

describe('picking suggestions', () => {
  it('offers Form for "fo" in HTML', () => {
    const suggestions = findSuggestions('html', 'fo');
    expect(suggestions.map((snippet) => snippet.trigger)).toContain('form');
    expect(suggestions[0]!.trigger).toBe('form');
  });

  it('offers the page skeleton for "!"', () => {
    const suggestions = findSuggestions('html', '!');
    expect(suggestions).toHaveLength(1);
    expect(suggestions[0]!.body).toContain('<!doctype html>');
  });

  it('stays quiet while a single ordinary letter is typed', () => {
    expect(findSuggestions('html', 'd')).toEqual([]);
    expect(findSuggestions('js', 'l')).toEqual([]);
    expect(findSuggestions('css', 'b')).toEqual([]);
  });

  it('still reaches a single-letter tag', () => {
    const suggestions = findSuggestions('html', 'p');
    expect(suggestions.map((snippet) => snippet.trigger)).toContain('p');
  });

  it('knows which language a file belongs to', () => {
    expect(languageForPath('index.html')).toBe('html');
    expect(languageForPath('styles.css')).toBe('css');
    expect(languageForPath('app.js')).toBe('js');
    expect(languageForPath('notes.md')).toBeNull();
  });

  it('keeps each language in its own lane', () => {
    expect(findSuggestions('js', 'lo').map((snippet) => snippet.trigger)).toContain('log');
    expect(findSuggestions('css', 'lo').map((snippet) => snippet.trigger)).toContain('lowercase');
    expect(findSuggestions('css', 'bo').map((snippet) => snippet.trigger)).toContain('border');
    expect(findSuggestions('css', 'log')).toEqual([]);
  });

  it('ships a complete list for every language', () => {
    expect(listSnippets('html').length).toBeGreaterThanOrEqual(45);
    expect(listSnippets('css').length).toBeGreaterThanOrEqual(100);
    expect(listSnippets('js').length).toBeGreaterThanOrEqual(120);
  });

  it('never repeats a trigger inside one language', () => {
    for (const language of ['html', 'css', 'js'] as const) {
      const triggers = listSnippets(language).map((snippet) => snippet.trigger);
      expect(new Set(triggers).size).toBe(triggers.length);
    }
  });

  it('keeps every shortcut usable', () => {
    for (const language of ['html', 'css', 'js'] as const) {
      for (const snippet of listSnippets(language)) {
        expect(snippet.trigger.length).toBeGreaterThan(0);
        expect(snippet.label.length).toBeGreaterThan(0);
        expect(snippet.body.length).toBeGreaterThan(0);
        expect(snippet.detail.length).toBeGreaterThan(0);
      }
    }
  });
});

describe('expanding a shortcut', () => {
  it('places the caret where the first placeholder was', () => {
    const expansion = expandSnippet(
      { trigger: 'a', label: 'Link', detail: '', body: '<a href="$1">$2</a>' },
      { token: 'a', start: 4, indent: '' },
    );

    expect(expansion.text).toBe('<a href=""></a>');
    expect(expansion.selectionStart).toBe(expansion.selectionEnd);
    expect(expansion.text.slice(0, expansion.selectionStart)).toBe('<a href="');
  });

  it('indents every line after the first to the current line', () => {
    const expansion = expandSnippet(
      { trigger: 'ul', label: 'List', detail: '', body: '<ul>\n  <li>$1</li>\n</ul>' },
      { token: 'ul', start: 4, indent: '    ' },
    );

    expect(expansion.text).toBe('<ul>\n      <li></li>\n    </ul>');
  });

  it('moves the caret with the indentation it added', () => {
    const expansion = expandSnippet(
      { trigger: 'ul', label: 'List', detail: '', body: '<ul>\n  <li>$1</li>\n</ul>' },
      { token: 'ul', start: 4, indent: '    ' },
    );

    expect(expansion.text.slice(0, expansion.selectionStart)).toBe('<ul>\n      <li>');
  });

  it('leaves the caret at the end when there is no placeholder', () => {
    const expansion = expandSnippet(
      { trigger: 'flex', label: 'flex', detail: '', body: 'display: flex;' },
      { token: 'flex', start: 0, indent: '  ' },
    );

    expect(expansion.text).toBe('display: flex;');
    expect(expansion.selectionStart).toBe(expansion.text.length);
  });
});

describe('abbreviations', () => {
  it('adds a class and an id', () => {
    const snippet = buildAbbreviation('div.box#main');
    expect(snippet?.body).toBe('<div id="main" class="box">$1</div>');
  });

  it('nests children with indentation', () => {
    const snippet = buildAbbreviation('nav>ul>li');
    expect(snippet?.body).toBe('<nav>\n  <ul>\n    <li>$1</li>\n  </ul>\n</nav>');
  });

  it('closes a void tag instead of nesting inside it', () => {
    const snippet = buildAbbreviation('p>img');
    expect(snippet?.body).toBe('<p>\n  <img />$1\n</p>');
  });

  it('refuses words that are not tags', () => {
    expect(buildAbbreviation('banana')).toBeNull();
    expect(buildAbbreviation('123')).toBeNull();
    expect(buildAbbreviation('>')).toBeNull();
  });

  it('is offered as a suggestion while it is typed', () => {
    const suggestions = findSuggestions('html', 'div.bo');
    expect(suggestions[0]!.trigger).toBe('div.bo');
    expect(suggestions[0]!.body).toBe('<div class="bo">$1</div>');
  });

  it('expands into real markup', () => {
    const snippet = buildAbbreviation('div.box');
    expect(snippet).not.toBeNull();

    const expansion = expandSnippet(snippet!, HTML_CONTEXT);
    expect(expansion.text).toBe('<div class="box"></div>');
    expect(expansion.text.slice(0, expansion.selectionStart)).toBe('<div class="box">');
  });
});

describe('pressing Enter', () => {
  it('indents one level after an opened block', () => {
    const line = '  const box = {';
    expect(indentAfterEnter(line, line.length)).toBe('\n    ');
  });

  it('keeps the current indent on an ordinary line', () => {
    const line = '    const box = 1';
    expect(indentAfterEnter(line, line.length)).toBe('\n    ');
  });

  it('starts at column zero for top-level code', () => {
    const line = 'const box = 1';
    expect(indentAfterEnter(line, line.length)).toBe('\n');
  });
});
