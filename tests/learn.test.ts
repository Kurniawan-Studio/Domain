import { describe, expect, it } from 'vitest';
import { askAbout, explainCode, explainLine, lineAtCaret } from '../src/features/learn/explain';

describe('explainCode', () => {
  it('memberi penjelasan dasar untuk HTML, CSS, JS, dan SVG', () => {
    expect(explainCode('<html><body><h1>Halo</h1><p>Isi</p></body></html>', 'html').map((i) => i.topic))
      .toEqual(expect.arrayContaining(['<html>', '<body>', '<h1> – <h6>', '<p>']));
    expect(explainCode('.a { display: flex; margin: 4px; }', 'css').map((i) => i.topic))
      .toEqual(expect.arrayContaining(['display: flex', 'margin']));
    expect(explainCode("const el = document.querySelector('p'); el.addEventListener('click', () => {});", 'js').map((i) => i.topic))
      .toEqual(expect.arrayContaining(['const / let', 'Mencari elemen (DOM)', 'addEventListener']));
    expect(explainCode('<svg><circle cx="5" cy="5" r="4"/></svg>', 'svg').map((i) => i.topic))
      .toEqual(expect.arrayContaining(['<svg>', '<circle> / <ellipse>']));
  });

  it('menemukan baris di kursor dan menjelaskan baris itu saja', () => {
    const code = '<body>\n  <button>Klik</button>\n</body>';
    const caret = code.indexOf('<button');
    expect(lineAtCaret(code, caret)).toBe('  <button>Klik</button>');
    const item = explainLine(lineAtCaret(code, caret), 'html');
    expect(item?.topic).toBe('<button>');
    expect(item?.deep).toContain('addEventListener');
    expect(explainLine('teks bebas tanpa tag', 'html')).toBeNull();
    expect(explainLine('<p>x</p>', null)).toBeNull();
  });

  it('menjawab pertanyaan bebas dengan penjelasan panjang', () => {
    const css = '.a{display:flex}';
    const flex = askAbout('gimana cara ngetengahin pakai flex?', css, 'css');
    expect(flex[0]?.topic).toBe('display: flex');
    expect(flex[0]?.deep).toContain('justify-content');

    const tombol = askAbout('tombol gimana?', '<button>x</button>', 'html');
    expect(tombol[0]?.topic).toBe('<button>');

    const kosong = askAbout('', '<p>x</p>', 'html');
    expect(kosong.length).toBeGreaterThan(0);
    expect(kosong[0]?.deep).toContain('<p>');

    const takDikenal = askAbout('sesuatu yang tidak pernah ada', '<p>x</p>', 'html');
    expect(takDikenal[0]?.topic).toBe('Belum ketemu jawabannya');
  });

  it('menangani file kosong, teks biasa, dan kode tanpa pola dikenal', () => {
    expect(explainCode('   ', 'html')[0]?.topic).toBe('File masih kosong');
    expect(explainCode('catatan biasa', null)[0]?.topic).toBe('File teks');
    expect(explainCode('<wibble>x</wibble>', 'html')[0]?.topic).toBe('Kode HTML');
  });
});
