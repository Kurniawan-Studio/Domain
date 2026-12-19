import type { SnippetLanguage } from '../editor/snippets';

export interface ExplanationItem {
  readonly topic: string;
  readonly summary: string;
}

interface Rule {
  readonly pattern: RegExp;
  readonly topic: string;
  readonly summary: string;
}

const HTML_RULES: readonly Rule[] = [
  { pattern: /<!doctype\s+html>/i, topic: '<!doctype html>', summary: 'Memberitahu browser bahwa ini dokumen HTML5 modern.' },
  { pattern: /<html\b/i, topic: '<html>', summary: 'Pembungkus utama seluruh halaman web.' },
  { pattern: /<head\b/i, topic: '<head>', summary: 'Info halaman (judul tab, meta, CSS) yang tidak tampil langsung di layar.' },
  { pattern: /<body\b/i, topic: '<body>', summary: 'Semua isi yang terlihat oleh pengguna ada di sini.' },
  { pattern: /<h[1-6]\b/i, topic: '<h1> – <h6>', summary: 'Judul bagian. h1 paling besar/utama, h6 paling kecil.' },
  { pattern: /<p\b/i, topic: '<p>', summary: 'Paragraf teks biasa.' },
  { pattern: /<a\b/i, topic: '<a href="...">', summary: 'Tautan (link) untuk pindah halaman atau buka alamat lain.' },
  { pattern: /<img\b/i, topic: '<img src="...">', summary: 'Menampilkan gambar. Jangan lupa atribut alt untuk teks pengganti.' },
  { pattern: /<button\b/i, topic: '<button>', summary: 'Tombol yang bisa diklik pengguna.' },
  { pattern: /<form\b/i, topic: '<form>', summary: 'Wadah formulir untuk mengirim data dari input pengguna.' },
  { pattern: /<input\b/i, topic: '<input>', summary: 'Kotak isian (teks, email, password, checkbox, dll).' },
  { pattern: /<div\b/i, topic: '<div>', summary: 'Kotak pembungkus umum untuk mengelompokkan elemen agar mudah diatur CSS.' },
  { pattern: /<ul\b|<ol\b/i, topic: '<ul> / <ol>', summary: 'Daftar (list). ul pakai titik, ol pakai nomor.' },
  { pattern: /<script\b/i, topic: '<script>', summary: 'Menghubungkan atau menulis kode JavaScript di halaman.' },
  { pattern: /<link\b/i, topic: '<link>', summary: 'Menghubungkan file luar, biasanya file CSS.' },
];

const CSS_RULES: readonly Rule[] = [
  { pattern: /display\s*:\s*flex/i, topic: 'display: flex', summary: 'Mengatur elemen sejajar fleksibel (baris/kolom) dan gampang diratakan.' },
  { pattern: /display\s*:\s*grid/i, topic: 'display: grid', summary: 'Membuat tata letak berbentuk kisi (baris dan kolom).' },
  { pattern: /margin\s*:/i, topic: 'margin', summary: 'Jarak di LUAR kotak elemen (mendorong elemen lain menjauh).' },
  { pattern: /padding\s*:/i, topic: 'padding', summary: 'Jarak di DALAM kotak elemen (antara isi dan garis tepi).' },
  { pattern: /color\s*:/i, topic: 'color', summary: 'Mengatur warna teks.' },
  { pattern: /background(-color)?\s*:/i, topic: 'background', summary: 'Mengatur warna atau gambar latar belakang elemen.' },
  { pattern: /font-size\s*:/i, topic: 'font-size', summary: 'Mengatur besar kecilnya ukuran huruf.' },
  { pattern: /border-radius\s*:/i, topic: 'border-radius', summary: 'Membuat sudut kotak menjadi tumpul atau bulat.' },
  { pattern: /@media\b/i, topic: '@media', summary: 'Aturan responsif agar tampilan menyesuaikan ukuran layar (HP vs desktop).' },
];

const JS_RULES: readonly Rule[] = [
  { pattern: /\b(const|let|var)\b/, topic: 'const / let', summary: 'Membuat variabel untuk menyimpan data. Pakai const jika nilainya tetap, let jika berubah.' },
  { pattern: /\bfunction\b|=>/, topic: 'function / =>', summary: 'Blok kode yang bisa dipanggil berulang kali untuk melakukan tugas tertentu.' },
  { pattern: /document\.querySelector|getElementById/, topic: 'DOM Selector', summary: 'Mencari elemen HTML dari JavaScript agar bisa diubah atau diberi aksi.' },
  { pattern: /addEventListener/, topic: 'addEventListener', summary: 'Mendengarkan aksi pengguna (seperti klik, ketik, atau submit).' },
  { pattern: /console\.log/, topic: 'console.log()', summary: 'Mencetak nilai ke Console untuk mengecek apakah kode berjalan sesuai rencana.' },
  { pattern: /\bif\s*\(/, topic: 'if / else', summary: 'Percabangan: menjalankan kode tertentu hanya jika syaratnya terpenuhi.' },
  { pattern: /\bfor\s*\(|\bwhile\s*\(|\.forEach\(/, topic: 'Loop (Perulangan)', summary: 'Mengulang aksi yang sama berkali-kali, misalnya untuk setiap item di daftar.' },
  { pattern: /\bfetch\s*\(/, topic: 'fetch()', summary: 'Mengambil atau mengirim data ke server/API lewat jaringan.' },
];

const SVG_RULES: readonly Rule[] = [
  { pattern: /<svg\b/i, topic: '<svg>', summary: 'Kanvas gambar vektor yang tetap tajam di ukuran berapa pun.' },
  { pattern: /<path\b/i, topic: '<path>', summary: 'Menggambar bentuk bebas menggunakan titik dan kurva.' },
  { pattern: /<circle\b|<rect\b/i, topic: '<circle> / <rect>', summary: 'Bentuk dasar lingkaran atau persegi panjang di dalam SVG.' },
];

const RULES_BY_LANGUAGE: Record<SnippetLanguage, readonly Rule[]> = {
  html: HTML_RULES,
  css: CSS_RULES,
  js: JS_RULES,
  svg: SVG_RULES,
};

/** Produces beginner-friendly explanations for the patterns found in the current file. */
export function explainCode(code: string, language: SnippetLanguage | null): ExplanationItem[] {
  const trimmed = code.trim();
  if (!trimmed) {
    return [
      {
        topic: 'File masih kosong',
        summary: 'Mulai ketik kode atau pakai shortcut (misalnya ! lalu Enter di HTML) untuk melihat penjelasannya di sini.',
      },
    ];
  }

  if (!language) {
    return [
      {
        topic: 'File teks',
        summary: 'Penjelasan otomatis tersedia untuk file .html, .css, .js, dan .svg.',
      },
    ];
  }

  const matches = RULES_BY_LANGUAGE[language]
    .filter((rule) => rule.pattern.test(trimmed))
    .map(({ topic, summary }) => ({ topic, summary }));

  if (matches.length === 0) {
    return [
      {
        topic: `Kode ${language.toUpperCase()}`,
        summary: 'Belum ada pola dasar yang terdeteksi. Coba tambahkan tag, properti CSS, atau fungsi JS.',
      },
    ];
  }

  return matches;
}
