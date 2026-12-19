import { describe, expect, it } from 'vitest';
import { explainCode } from '../src/features/learn/explain';

describe('explainCode', () => {
  it('memberi penjelasan dasar untuk HTML, CSS, JS, dan SVG', () => {
    expect(explainCode('<html><body><h1>Halo</h1><p>Isi</p></body></html>', 'html').map((i) => i.topic))
      .toEqual(expect.arrayContaining(['<html>', '<body>', '<h1> – <h6>', '<p>']));
    expect(explainCode('.a { display: flex; margin: 4px; }', 'css').map((i) => i.topic))
      .toEqual(expect.arrayContaining(['display: flex', 'margin']));
    expect(explainCode("const el = document.querySelector('p'); el.addEventListener('click', () => {});", 'js').map((i) => i.topic))
      .toEqual(expect.arrayContaining(['const / let', 'DOM Selector', 'addEventListener']));
    expect(explainCode('<svg><circle cx="5" cy="5" r="4"/></svg>', 'svg').map((i) => i.topic))
      .toEqual(expect.arrayContaining(['<svg>', '<circle> / <rect>']));
  });

  it('menangani file kosong, teks biasa, dan kode tanpa pola dikenal', () => {
    expect(explainCode('   ', 'html')[0]?.topic).toBe('File masih kosong');
    expect(explainCode('catatan biasa', null)[0]?.topic).toBe('File teks');
    expect(explainCode('<span>x</span>', 'html')[0]?.topic).toBe('Kode HTML');
  });
});
