import type { SnippetLanguage } from '../editor/snippets';

export interface ExplanationItem {
  readonly topic: string;
  readonly summary: string;
  /** Long-form explanation shown when the learner asks for more. */
  readonly deep: string;
}

interface Rule {
  readonly pattern: RegExp;
  readonly topic: string;
  readonly summary: string;
  readonly deep: string;
  /** Indonesian search words so "tombol" finds <button>, "tengah" finds flex, etc. */
  readonly keywords: string;
}

const HTML_RULES: readonly Rule[] = [
  { pattern: /<!doctype\s+html>/i, topic: '<!doctype html>', summary: 'Memberitahu browser bahwa ini dokumen HTML5 modern.', deep: 'Apa itu: baris pembuka wajib di setiap halaman HTML5.\nCara kerja: tanpa baris ini, browser bisa masuk mode lama (quirks mode) dan layout CSS-mu bisa terlihat aneh.\nIngat: tulis sekali di paling atas, sebelum <html>.', keywords: 'doctype versi standar pembuka awal mode' },
  { pattern: /<meta\b/i, topic: '<meta>', summary: 'Info tersembunyi halaman: charset, viewport, deskripsi.', deep: 'Apa itu: data tentang halaman yang dibaca browser dan mesin pencari, bukan ditampilkan langsung.\nYang paling penting: charset="UTF-8" agar huruf Indonesia tidak rusak, dan viewport agar halaman pas di layar HP.\nContoh: <meta name="viewport" content="width=device-width, initial-scale=1.0"> membuat situsmu mobile-friendly.', keywords: 'charset viewport deskripsi seo info tersembunyi hp layar' },
  { pattern: /<title\b/i, topic: '<title>', summary: 'Judul halaman yang muncul di tab browser.', deep: 'Apa itu: teks pendek yang tampil di tab browser dan hasil pencarian Google.\nCara pakai: satu per halaman, singkat dan jelas, misalnya "Toko Ku — Jual Sepatu".\nHati-hati: judul kosong membuat tab terlihat polos dan sulit dibedakan.', keywords: 'judul tab browser nama halaman' },
  { pattern: /<html\b/i, topic: '<html>', summary: 'Pembungkus utama seluruh halaman web.', deep: 'Apa itu: elemen terluar yang membungkus semua isi halaman.\nCara pakai: tulis lang="id" bila halaman berbahasa Indonesia agar pembaca layar membantu pengguna tunanetra.\nStruktur di dalamnya selalu: <head> lalu <body>.', keywords: 'pembungkus utama akar root lang bahasa' },
  { pattern: /<head\b/i, topic: '<head>', summary: 'Info halaman (judul tab, meta, CSS) yang tidak tampil langsung di layar.', deep: 'Apa itu: ruang metadata — judul, meta, dan tautan file CSS dimuat di sini.\nCara kerja: browser membaca <head> dulu sebelum menggambar apa pun, jadi CSS di sini membuat halaman langsung rapi saat muncul.\nIngat: semua yang terlihat pengguna tinggal di <body>, bukan di sini.', keywords: 'kepala metadata judul css awal' },
  { pattern: /<body\b/i, topic: '<body>', summary: 'Semua isi yang terlihat oleh pengguna ada di sini.', deep: 'Apa itu: wadah semua konten yang dilihat dan diklik pengguna.\nCara pakai: letakkan judul, teks, gambar, tombol, dan <script> di bagian bawah body.\nTips: urutan di body = urutan dari atas ke bawah di layar.', keywords: 'badan isi utama konten tampil' },
  { pattern: /<(header|nav|main|footer|section|article|aside)\b/i, topic: 'Kerangka halaman', summary: 'header, nav, main, footer, section: pembagian wilayah halaman.', deep: 'Apa gunanya: membagi halaman jadi wilayah bermakna — header (atas), nav (navigasi), main (isi utama), footer (bawah), section/article (potongan konten).\nKenapa penting: mesin pencari dan pembaca layar paham struktur ini, dan CSS lebih mudah menargetkan wilayah.\nAturan: hanya satu <main> per halaman.', keywords: 'header nav navigasi menu main footer section article aside kerangka wilayah layout' },
  { pattern: /<h[1-6]\b/i, topic: '<h1> – <h6>', summary: 'Judul bagian. h1 paling besar/utama, h6 paling kecil.', deep: 'Apa itu: tingkatan judul dari yang terpenting (h1) ke rincian (h6).\nCara pakai: satu h1 untuk judul utama halaman, lalu h2, h3 berurutan untuk sub-bab — jangan loncat-loncat.\nKenapa penting: struktur ini seperti daftar isi; Google dan pengguna membaca judulmu lebih dulu.', keywords: 'judul heading besar kecil hierarki bab' },
  { pattern: /<p\b/i, topic: '<p>', summary: 'Paragraf teks biasa.', deep: 'Apa itu: sepotong paragraf teks.\nCara pakai: satu ide per paragraf; pisahkan baris dengan <p> baru, bukan Enter manual.\nTips: beri jarak antar paragraf lewat CSS (margin), bukan <br> berkali-kali.', keywords: 'paragraf teks tulisan kalimat' },
  { pattern: /<a\b/i, topic: '<a href="...">', summary: 'Tautan (link) untuk pindah halaman atau buka alamat lain.', deep: 'Apa itu: jangkar/link ke halaman atau alamat lain.\nCara pakai: href mengisi tujuan; untuk buka tab baru tambahkan target="_blank" rel="noopener noreferrer".\nAksesibilitas: teks link harus menjelaskan tujuan, hindari kata "klik di sini".', keywords: 'link tautan pindah halaman alamat href klik' },
  { pattern: /<img\b/i, topic: '<img src="...">', summary: 'Menampilkan gambar. Jangan lupa atribut alt untuk teks pengganti.', deep: 'Apa itu: menampilkan gambar dari file atau URL lain.\nDua atribut wajib pemula: src (lokasi gambar) dan alt (teks pengganti saat gambar gagal dimuat / dibaca pembaca layar).\nTips: beri width/height atau CSS aspect-ratio agar layout tidak meloncat saat gambar dimuat.', keywords: 'gambar foto src alt galeri pict' },
  { pattern: /<button\b/i, topic: '<button>', summary: 'Tombol yang bisa diklik pengguna.', deep: 'Apa itu: elemen interaktif yang menunggu klik pengguna.\nCara pakai: bungkus aksi di JavaScript dengan addEventListener("click", ...). Di dalam <form>, tambahkan type="button" agar tidak ikut mengirim form secara tidak sengaja.\nAksesibilitas: isi tombol harus berupa kata kerja yang jelas, misalnya "Simpan".', keywords: 'tombol klik button pencet aksi' },
  { pattern: /<form\b/i, topic: '<form>', summary: 'Wadah formulir untuk mengirim data dari input pengguna.', deep: 'Apa itu: kelompok input yang dikirim bersama-sama ke server.\nAtribut penting: action (tujuan kirim) dan method (get/post). get menaruh data di URL; post lebih aman untuk data sensitif.\nDi aplikasi ini data tersimpan lokal dulu via JavaScript; event submit + preventDefault mencegah halaman me-reload.', keywords: 'formulir kirim submit data isian' },
  { pattern: /<input\b/i, topic: '<input>', summary: 'Kotak isian (teks, email, password, checkbox, dll).', deep: 'Apa itu: tempat pengguna mengetik/memilih data.\nKunci utamanya atribut type: text, email, password, number, checkbox, radio, date, range, file — beda type membuat keyboard HP berbeda (angka untuk number, @ untuk email).\nPasangan wajib: <label for="..."> agar bisa diklik dan terbaca pembaca layar.', keywords: 'input isian ketik email password checkbox kotak type' },
  { pattern: /<(label|select|option|textarea)\b/i, topic: '<label>, <select>, <textarea>', summary: 'Label isian, daftar pilihan, dan kotak teks panjang.', deep: 'label: keterangan isian; hubungkan dengan for="id-input" agar klik label memfokuskan input.\nselect/option: daftar pilihan satu-pilih (dropdown).\ntextarea: kotak teks panjang multi-baris untuk komentar/pesan.\nSemua ketiganya biasanya hidup di dalam <form>.', keywords: 'label keterangan select dropdown pilihan textarea panjang pesan' },
  { pattern: /<div\b/i, topic: '<div>', summary: 'Kotak pembungkus umum untuk mengelompokkan elemen agar mudah diatur CSS.', deep: 'Apa itu: kotak serbaguna tanpa makna khusus, dipakai murni untuk pengelompokan.\nCara kerja: <div> bersifat block (selalu baris baru). Atur tampilannya dengan class + CSS.\nKapan diganti: bila wilayahnya jelas (navigasi, artikel, footer), pakai tag kerangka semantik agar lebih mudah dipahami manusia dan mesin.', keywords: 'div kotak pembungkus wadah grouping class' },
  { pattern: /<span\b/i, topic: '<span>', summary: 'Pembungkus kecil di dalam teks untuk mewarnai/menonjolkan sebagian kata.', deep: 'Apa itu: versi inline dari <div> — tidak membuat baris baru.\nCara pakai: <span class="merah">kata ini</span> lalu warnai lewat CSS.\nAturan: bila ukurannya sebesar satu layar, pakai div/section; span untuk potongan kecil di dalam kalimat.', keywords: 'span sebaris inline sebagian kata warna' },
  { pattern: /<(strong|em|b|i)\b/i, topic: '<strong> dan <em>', summary: 'Menebalkan (strong) dan memiringkan (em) teks bermakna.', deep: 'strong = penting (dibaca penekanan oleh pembaca layar), em = miring menekankan.\nBedanya dengan b/i: b dan i hanya mengubah tampilan visual, strong/em membawa makna.\nPemula cukup ingat: mau teks penting → strong; mau miring penekanan → em.', keywords: 'tebal miring bold italic penting strong em' },
  { pattern: /<ul\b|<ol\b|<li\b/i, topic: '<ul> / <ol> / <li>', summary: 'Daftar (list). ul pakai titik, ol pakai nomor.', deep: 'ul = daftar tak berurutan (titik), ol = daftar berurutan (langkah bernomor), li = satu item di dalamnya.\nCara pakai: li selalu di dalam ul/ol; jangan tulis li sendirian.\nDi CSS, bullet bisa dihilangkan dengan list-style: none untuk menu navigasi.', keywords: 'daftar list titik nomor urut menu li ul ol' },
  { pattern: /<(table|thead|tbody|tr|td|th)\b/i, topic: '<table>', summary: 'Tabel data: baris (tr), judul kolom (th), isi sel (td).', deep: 'Struktur: table membungkus, thead/tbody mengelompokkan, tr = satu baris, th = sel judul (tebal di tengah), td = sel isi.\nCara pakai huruf: buat judul kolom dengan th sekali di baris pertama, lalu data dengan td.\nTips HP: tabel lebar lebih baik dibungkus div overflow-x: auto agar bisa digeser.', keywords: 'tabel data baris kolom sel tr td th' },
  { pattern: /<(video|audio|source)\b/i, topic: '<video> / <audio>', summary: 'Memutar media dengan controls untuk tombol play bawaan.', deep: 'video/audio menampilkan pemutar dari browser; atribut controls memberi tombol play/pause.\nposter (khusus video) = gambar sebelum diputar. source/source src menunjuk file media.\nHati-hati: autoplay dengan suara diblokir browser modern — minta pengguna menekan play.', keywords: 'video audio putar media film musik controls' },
  { pattern: /<figure\b|<figcaption\b/i, topic: '<figure>', summary: 'Gambar + keterangan resminya dalam satu kelompok.', deep: 'figure membungkus media (misalnya img) dan figcaption berisi keterangannya.\nKeuntungan: keterangan terikat dengan gambarnya untuk pembaca layar dan mesin pencari.\nTampilan tidak berubah banyak — ini soal makna struktur, bukan gaya.', keywords: 'figure gambar keterangan caption foto' },
  { pattern: /<canvas\b/i, topic: '<canvas>', summary: 'Layar gambar yang digambar pakai JavaScript (game, grafik).', deep: 'Apa itu: kanvas kosong yang kamu lukis pikselnya lewat JavaScript.\nCara pakai: ambil konteksnya dengan getContext("2d"), lalu gambar garis/bentuk/gambar.\nBeda dengan SVG: canvas digambar ulang tiap frame (bagus untuk animasi/game), SVG adalah elemen struktur.', keywords: 'canvas lukis gambar javascript game grafik animasi' },
  { pattern: /<script\b/i, topic: '<script>', summary: 'Menghubungkan atau menulis kode JavaScript di halaman.', deep: 'Apa itu: tempat kode JavaScript hidup, baik ditulis langsung maupun memuat file .js.\nCara kerja: taruh di akhir <body> agar elemen HTML sudah ada saat script berjalan, atau tambahkan defer pada script di <head>.\nKeamanan: script dari sumber asing bisa berisiko; di editor ini preview berjalan dalam sandbox yang terkunci.', keywords: 'script javascript js kode file luar defer' },
  { pattern: /<link\b/i, topic: '<link>', summary: 'Menghubungkan file luar, biasanya file CSS.', deep: 'Apa itu: penghubung ke file eksternal, paling sering stylesheet.\nContoh: <link rel="stylesheet" href="styles.css"> menyambungkan file CSS proyekmu ke halaman.\nDi editor ini, file CSS yang sudah tersambung akan otomatis mewarnai preview.', keywords: 'link css stylesheet hubung file luar rel' },
];

const CSS_RULES: readonly Rule[] = [
  { pattern: /display\s*:\s*flex/i, topic: 'display: flex', summary: 'Mengatur elemen sejajar fleksibel (baris/kolom) dan gampang diratakan.', deep: 'Apa itu: mengubah wadah menjadi flexbox — anak-anaknya berbaris sejajar dan bisa diratakan rapi.\nPasangan penting: justify-content (rata kiri-kanan/tengah = arah utama), align-items (rata atas-bawah = arah silang), flex-direction (row/row-reverse/column), gap (jarak antar anak).\nResep tengah sempurna: display:flex; align-items:center; justify-content:center.', keywords: 'flex tengah sejajar baris kolom rata align justify gap' },
  { pattern: /display\s*:\s*grid/i, topic: 'display: grid', summary: 'Membuat tata letak berbentuk kisi (baris dan kolom).', deep: 'Apa itu: kisi dua dimensi — kamu mendefinisikan kolom dan baris sekaligus.\nResep kartu responsif: grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); — kolom memenuhi lebar layar dan otomatis mengecil di HP.\nBedanya dengan flex: flex mengurus satu arah (baris ATAU kolom), grid mengurus keduanya.', keywords: 'grid kisi kolom baris kartu galeri layout' },
  { pattern: /display\s*:/i, topic: 'display', summary: 'Menentukan perilaku kotak: block, inline, flex, grid, atau none.', deep: 'block: selalu sebaris penuh (div, p, h1). inline: sebaris dengan teks (span, a) — width/height tidak berlaku. inline-block: sebaris tapi bisa diatur ukuran. none: hilang total dari tampilan.\nflex/grid mengubah cara anak di dalamnya ditata.\nCara pilih: tanya "elemen ini sejajar teks, sendirian sebaris, atau mengatur anak-anaknya?"', keywords: 'display block inline none tampil hilang perilaku' },
  { pattern: /\bposition\s*:/i, topic: 'position', summary: 'Menentukan posisi elemen: static, relative, absolute, fixed, sticky.', deep: 'static: perilaku normal. relative: bergeser dari posisi normalnya, dan menjadi jangkar untuk anak absolute.\nabsolute: menempel pada ancestor relative terdekat (pakai top/right/bottom/left). fixed: menempel di layar meski halaman di-scroll (cocok untuk navbar HP). sticky: menempel saat posisi scroll tercapai.\nPasangan wajib: parent dengan position: relative bila memakai absolute.', keywords: 'position posisi absolute relative fixed sticky menempel' },
  { pattern: /\b(width|height|min-width|max-width|min-height|max-height)\s*:/i, topic: 'width & height', summary: 'Ukuran kotak. max-width paling sering dipakai agar tidak kepanjangan.', deep: 'Isi umum: px (pasti), % (persen dari parent), vw/vh (persen layar), rem (dari ukuran font dasar), auto.\nwidth: 100% membuat kotak selebar parent-nya.\nmax-width + margin: 0 auto adalah resep klasik konten di tengah yang tidak terlalu lebar di desktop.\nIngat box-sizing: border-box agar padding tidak membuat total lebar membengkak.', keywords: 'width height ukuran lebar tinggi besar max-width persen' },
  { pattern: /margin(-(top|right|bottom|left))?\s*:/i, topic: 'margin', summary: 'Jarak di LUAR kotak elemen (mendorong elemen lain menjauh).', deep: 'Apa itu: ruang kosong di luar garis tepi elemen.\nmargin: 0 auto mengetengahkan kotak block yang punya width/max-width.\nJebakan pemula: margin atas-bawah elemen bersebelahan bisa "runtuh" (collapse) menjadi satu jarak — normal, bukan bug.\nUrutan singkat: margin: atas kanan bawah kiri (searah jarum jam).', keywords: 'margin jarak luar tengah auto spasi tepi' },
  { pattern: /padding(-(top|right|bottom|left))?\s*:/i, topic: 'padding', summary: 'Jarak di DALAM kotak elemen (antara isi dan garis tepi).', deep: 'Apa itu: ruang di dalam kotak, antara isi dan garis tepi.\nBedanya dengan margin: padding ikut terwarnai background; margin tidak.\nTombol yang nyaman disentuh di HP: padding besar, misalnya 12px 20px.\nPasangan box-sizing: border-box membuat width tetap termasuk padding.', keywords: 'padding jarak dalam isi tombol tepi box-sizing' },
  { pattern: /\bgap\s*:/i, topic: 'gap', summary: 'Jarak tetap antar anak di flex/grid.', deep: 'Apa itu: celah seragam antar item flex atau grid.\nKenapa disukai: tidak perlu margin khusus untuk item terakhir/pertama — gap hanya di antara mereka.\nNilai: satu nilai untuk dua arah, atau dua nilai (gap: baris kolom).', keywords: 'gap jarak antar celah spasi flex grid' },
  { pattern: /background(-color|-image)?\s*:/i, topic: 'background', summary: 'Mengatur warna atau gambar latar belakang elemen.', deep: 'background-color: warna polos. background-image: url(...) atau gradient(...). background: gabungan singkat.\nKombinasi foto penutup layar: background-image + background-size: cover + background-position: center.\nHati-hati: warna teks di atas foto harus kontras agar tetap terbaca.', keywords: 'background latar warna gambar gradasi foto cover' },
  { pattern: /\bcolor\s*:/i, topic: 'color', summary: 'Mengatur warna teks.', deep: 'Apa itu: warna huruf elemen ini (dan diwariskan ke anak yang tidak punya color sendiri).\nFormat: nama (red), hex (#16834b), rgb/rgba, hsl.\nTips: kontras tinggi antara color dan background membuat teks nyaman dibaca dan ramah pengguna.', keywords: 'color warna teks huruf hex' },
  { pattern: /font-size\s*:/i, topic: 'font-size', summary: 'Mengatur besar kecilnya ukuran huruf.', deep: 'Satuan favorit: rem (relatif terhadap font dasar, ikut membesar bila pengguna memperbesar font) — 1rem ≈ 16px.\npx memberi ukuran pas-pasan; % relatif ke parent.\nAturan keterbacaan HP: teks isi gambar minimal sekitar 1rem (16px) agar tidak perlu perbesar layar.', keywords: 'font-size ukuran huruf besar kecil rem px teks' },
  { pattern: /font-(weight|family)\s*:/i, topic: 'font-weight & family', summary: 'Ketebalan huruf dan pilihan jenis font.', deep: 'font-weight: 400 normal, 700 tebal (atau kata bold). Angka 100–900 tersedia bila font mendukung.\nfont-family: daftar cadangan, misalnya "Poppins", system-ui, sans-serif — browser memakai yang pertama tersedia.\nMenebalkan (weight) bekerja hanya bila file font menyediakan varian tebalnya.', keywords: 'font weight family tebal huruf jenis sans' },
  { pattern: /text-align\s*:/i, topic: 'text-align', summary: 'Perataan teks: left, center, right, justify.', deep: 'left: rata kiri (bawaan untuk bahasa Indonesia). center: tengah. right: kanan. justify: kiri-kanan rata seperti koran (hati-hati spasi antar kata bisa renggang di layar sempit).\nIni mengatur teks di dalam kotak, bukan mengetengahkan kotak itu sendiri — untuk kotak gunakan margin: 0 auto + width/max-width.', keywords: 'text-align rata tengah kiri kanan align teks' },
  { pattern: /border(-radius)?\s*:/i, topic: 'border & border-radius', summary: 'Garis tepi kotak, dan sudutnya yang melengkung.', deep: 'border: tebal style warna, misalnya border: 1px solid #ddd.\nborder-radius: 12px menumpulkan sudut; 999px membuat bentuk pil/lingkaran sempurna untuk tombol/avatar.\nborder: 0 menghapus garis bawaan (misal tombol).', keywords: 'border garis tepi radius sudut rounded bundar' },
  { pattern: /opacity\s*:/i, topic: 'opacity', summary: 'Seberapa transparan elemen (0 tidak terlihat – 1 penuh).', deep: 'opacity memengaruhi seluruh elemen beserta isinya.\nBila hanya latar yang mau transparan, pakai warna rgba pada background agar teks tetap jelas.\nopacity berguna untuk animasi memudar (fade) dan keadaan disabled.', keywords: 'opacity transparan pudar samar tidak terlihat' },
  { pattern: /transform\s*:/i, topic: 'transform', summary: 'Mengubah bentuk/posisi visual: geser, putar, perbesar.', deep: 'translate(x, y): menggeser. rotate(45deg): memutar. scale(1.2): memperbesar.\nTransform tidak mengubah layout — elemen tetangga tidak bergeser, hanya tampilannya berubah.\nSering dipasangkan dengan transition agar perubahan terlihat halus.', keywords: 'transform geser putar rotate scale translate gerak' },
  { pattern: /transition\s*:/i, topic: 'transition', summary: 'Membuat perubahan gaya berjalan halus, tidak langsung berubah.', deep: 'Format ringkas: transition: properti durasi timing;\nContoh: transition: all 0.3s ease; — semua perubahan 0,3 detik dengan easing halus.\nPasang transition pada keadaan awal, lalu ubah lewat :hover atau class; browser mengurus animasinya.', keywords: 'transition transisi animasi halus durasi hover' },
  { pattern: /cursor\s*:/i, topic: 'cursor', summary: 'Bentuk kursor mouse di atas elemen: pointer, text, default.', deep: 'pointer: telunjuk, menandakan elemen bisa diklik (tombol/link).\nDi layar sentuh kursor tidak tampil — jangan andalkan cursor sebagai satu-satunya petunjuk klik.\ntext dipakai di area teks yang bisa diseleksi.', keywords: 'cursor kursor mouse pointer telunjuk klik' },
  { pattern: /z-index\s*:/i, topic: 'z-index', summary: 'Urutan tumpukan elemen: angka lebih besar tampil di depan.', deep: 'z-index bekerja hanya pada elemen positioned (relative/absolute/fixed/sticky).\nNilai besar = di atas; kecil/negatif = di belakang.\nPopup, drawer menu, dan modal di HP biasanya memakai z-index tinggi plus position: fixed.', keywords: 'z-index tumpuk depan belakang lapisan popup' },
  { pattern: /overflow(-x|-y)?\s*:/i, topic: 'overflow', summary: 'Apa yang terjadi bila isi meluber dari kotak: hidden, auto, scroll.', deep: 'hidden: dipotong. auto: scrollbar muncul bila perlu (dan di HP bisa digeser). scroll: selalu tampilkan scrollbar. visible: dibiarkan meluber (bawaan).\nKombinasi populer: overflow-x: auto untuk tabel/menu yang bisa digeser menyamping di layar kecil.\noverflow: hidden juga dipakai untuk memotong sudut gambar mengikuti border-radius parent.', keywords: 'overflow meluber potong scroll geser hidden auto' },
  { pattern: /box-shadow\s*:/i, topic: 'box-shadow', summary: 'Bayangan lembut agar kartu terlihat terangkat.', deep: 'Format: offset-x offset-y blur warna.\nContoh: box-shadow: 0 4px 14px rgb(15 23 42 / 18%); — bayangan ke bawah, lembut, tipis.\nBayangan besar tanpa blur terlihat kasar; naikkan angka blur untuk efek melayang.', keywords: 'shadow bayangan kartu angkat blur' },
  { pattern: /@media\b/i, topic: '@media', summary: 'Aturan responsif agar tampilan menyesuaikan ukuran layar (HP vs desktop).', deep: 'Apa itu: blok CSS yang hanya berlaku bila syarat layar terpenuhi.\nContoh kerja: @media (max-width: 640px) { ... } — di bawah-mu — aturan untuk HP, seperti kolom grid menjadi satu.\nStrategi: rancang untuk HP dulu (mobile-first), lalu tambahkan breakpoint yang lebih lebar.', keywords: 'media responsif hp layar kecil breakpoint mobile' },
];

const JS_RULES: readonly Rule[] = [
  { pattern: /\b(const|let|var)\b/, topic: 'const / let', summary: 'Membuat variabel untuk menyimpan data. Pakai const jika nilainya tetap, let jika berubah.', deep: 'const: nilai tidak bisa diganti setelah diisi (paling sering dipakai). let: boleh diganti isinya.\nvar: cara lama — hindari, karena cakupannya membingungkan.\nCatatan: const pada objek/array tetap bisa diubah isinya (push properti) — yang dikunci hanya variabelnya, bukan isinya.\nContoh: const nama = "Budi"; let skor = 0;', keywords: 'const let var variabel simpan nilai tetap berubah deklarasi' },
  { pattern: /\bfunction\b|=>/, topic: 'function / =>', summary: 'Blok kode yang bisa dipanggil berulang kali untuk melakukan tugas tertentu.', deep: 'function nama() { ... } boleh dipanggil sebelum dideklarasikan. const f = () => { ... } adalah arrow function (lebih pendek).\nKeduanya bisa menerima parameter (input) dan return (hasil keluar).\nKapan dipakai: setiap pekerjaan yang diulang — hitung total, tampilkan pesan, ambil elemen.\nArrow function tidak punya "this" sendiri; di dalam addEventListener gunakan bila tidak butuh this.', keywords: 'function fungsi arrow panah panggil parameter return tugas berulang' },
  { pattern: /document\.querySelector|getElementById|querySelectorAll/, topic: 'Mencari elemen (DOM)', summary: 'Mencari elemen HTML dari JavaScript agar bisa diubah atau diberi aksi.', deep: 'querySelector("#id") / (".class") / ("p") mengambil SATU elemen pertama yang cocok. querySelectorAll mengambil semuanya (NodeList) — perlu di-loop untuk dipakai satu-satu.\ngetElementById("...") khusus berdasarkan id.\nHasilnya bisa null bila tidak ditemukan — selalu cek sebelum memakai, kalau tidak muncul error "Cannot read properties of null".', keywords: 'querySelector getElementById cari elemen dom selector id class' },
  { pattern: /\.(textContent|innerHTML|value)\b/, topic: 'textContent / value / innerHTML', summary: 'Mengisi teks elemen, membaca isian, atau menyisipkan HTML.', deep: 'element.textContent = "teks" — cara AMAN mengisi teks (tidak menjalankan HTML).\ninput.value — membaca/mengisi isi kotak isian.\ninnerHTML — menyisipkan HTML mentah; cepat tapi BERBAHAYA bila isinya dari pengguna (bisa menyuntikkan script). Utamakan textContent untuk teks pengguna.', keywords: 'textContent value innerHTML isi teks aman berbahaya xss' },
  { pattern: /classList\.(add|remove|toggle|contains)/, topic: 'classList', summary: 'Menambah/menghapus/membalik class CSS dari JavaScript.', deep: 'classList.add("aktif") menambah class; remove menghilangkannya; toggle membalik (ada → hilang, tidak ada → muncul); contains mengecek.\nIni cara utama menghidupkan/mematikan efek CSS dari kode: tombol drawer, highlight, tema gelap.\nBanyak class sekaligus: classList.add("a", "b") didukung.', keywords: 'classList class toggle tambah hapus aktif css' },
  { pattern: /addEventListener/, topic: 'addEventListener', summary: 'Mendengarkan aksi pengguna (seperti klik, ketik, atau submit).', deep: 'Format: elemen.addEventListener("click", () => { ... }).\nJenis umum: click (ketuk), input (tiap ketikan), change (isian selesai), submit (form dikirim — panggil event.preventDefault() agar halaman tidak reload), keydown, scroll, resize.\nHandler berjalan setiap kejadian itu terjadi; tulis aksi di dalam fungsi panahnya.', keywords: 'addEventListener event klik ketik submit denger aksi listener' },
  { pattern: /console\.log/, topic: 'console.log()', summary: 'Mencetak nilai ke Console untuk mengecek apakah kode berjalan sesuai rencana.', deep: 'Apa itu: menulis nilai ke Console (biasanya di DevTools) untuk debugging.\nCara pakai: console.log("isi variabel:", skor); — panel kanan menampilkan keduanya.\nTips: bila log tidak muncul, JavaScript-mu kemungkinan berhenti error di baris sebelumnya — periksa pesan merah di Console.', keywords: 'console log debug cek cetak nilai error' },
  { pattern: /\bif\s*\(/, topic: 'if / else', summary: 'Percabangan: menjalankan kode tertentu hanya jika syaratnya terpenuhi.', deep: 'Struktur: if (syarat) { ... } else if (syarat lain) { ... } else { ... }.\nSyarat memakai perbandingan: === sama persis (disarankan), !== tidak sama, > < >= <=, dan gabungan && (dan) || (atau).\nSatu kesalahan klasik: memakai = (assignment) di dalam if — itu mengubah nilai, bukan membandingkan. Selalu ===.', keywords: 'if else syarat cabang kondisi banding logika' },
  { pattern: /\bfor\s*\(|\bwhile\s*\(|\.(forEach|map|filter)\(/, topic: 'Loop (Perulangan)', summary: 'Mengulang aksi yang sama berkali-kali, misalnya untuk setiap item di daftar.', deep: 'for klasik untuk hitung angka. for...of untuk berjalan pada isi array. while selama syarat benar.\nVersi array modern: arr.forEach(item => ...) menjalankan aksi tiap item; map mengubah tiap item jadi nilai baru; filter hanya menyaring yang cocok.\nWaspada loop tak berujung: pastikan variabel penghitung berubah tiap putaran.', keywords: 'for while loop ulang perulangan forEach map filter urutan' },
  { pattern: /\.(map|filter|reduce|find|push|pop|includes|indexOf|join|split|slice)\(/, topic: 'Method array & string', summary: 'Alat bawaan untuk mengolah daftar dan teks.', deep: 'Array: push menambah di akhir, pop mengambil terakhir, map mengubah semua item, filter memilih yang cocok, find mencari satu, includes mengecek ada/tidak, join menyatukan jadi teks.\nString: split memecah teks jadi array, trim memotong spasi tepi, replace mengganti kata, toLowerCase/toUpperCase mengubah huruf.\nContoh cepat: const bersih = teks.split(",").map(s => s.trim());', keywords: 'array method map filter push daftar string split trim olah' },
  { pattern: /\bfetch\s*\(/, topic: 'fetch()', summary: 'Mengambil atau mengirim data ke server/API lewat jaringan.', deep: 'Apa itu: meminta data ke URL lain (biasanya JSON dari API) tanpa reload halaman.\nAlurnya: fetch(url).then(r => r.json()).then(data => pakai(data)).catch(err => tanganiError).\nAtau versi async/await yang lebih mudah dibaca. Selalu tangani catch — jaringan HP bisa putus kapan saja.\nCatatan: fetch butuh internet dan izin CORS dari server tujuan.', keywords: 'fetch api ambil data server jaringan json async' },
  { pattern: /\b(async|await)\b/, topic: 'async / await', summary: 'Menulis kode asynchronous dengan gaya biasa yang mudah dibaca.', deep: 'async di depan function membuat fungsi mengembalikan Promise. await di depan fetch() menunggu hasilnya selesai tanpa memblokir sisa halaman.\nContoh: const res = await fetch(url); const data = await res.json();\nBungkus dengan try/catch agar error jaringan tidak membuat aplikasi berhenti diam-diam.', keywords: 'async await tunggu promise asynchronous tidak loading' },
  { pattern: /\b(setTimeout|setInterval)\s*\(/, topic: 'setTimeout / setInterval', summary: 'Menjalankan kode setelah jeda, atau berulang tiap jeda waktu.', deep: 'setTimeout(fn, ms): sekali setelah ms milidetik. setInterval(fn, ms): berulang tiap ms.\nSimpan hasilnya (const t = setTimeout(...)) agar bisa dibatalkan dengan clearTimeout(t) / clearInterval(t).\nContoh: debounce ketikan — tunggu 300ms sebelum autosave agar tidak menulis ke penyimpanan di setiap huruf.', keywords: 'setTimeout setInterval timer jeda tunda ulang detik batal' },
  { pattern: /localStorage\.(setItem|getItem|removeItem)/, topic: 'localStorage', summary: 'Menyimpan data di perangkat pengguna agar tidak hilang saat halaman ditutup.', deep: 'setItem("kunci", nilai) menyimpan; getItem("kunci") membaca; removeItem menghapus.\nNilai selalu teks — simpan objek dengan JSON.stringify dan baca kembali dengan JSON.parse.\nBatasnya sekitar 5MB per situs dan hanya di perangkat yang sama. Cocok untuk draf, tema, dan progres belajar.', keywords: 'localStorage simpan lokal permanen setItem getItem json perangkat' },
  { pattern: /`[^`]*\$\{/, topic: 'Template literal `${...}`', summary: 'Menyambung teks dan variabel dalam satu baris rapi.', deep: 'Ditulis dengan backtick (`), bukan kutip. Di dalamnya ${variabel} menyisipkan nilai.\nContoh: `Halo, ${nama}! Skor kamu ${skor}.`\nSelain rapi, ia bisa menjadi multi-baris tanpa \\n dan bisa memanggil hasil fungsi: `${hitungTotal()}`.', keywords: 'template literal backtick sambung teks variabel dolar' },
  { pattern: /\btry\s*\{/, topic: 'try / catch', summary: 'Menangkap error agar aplikasi tidak berhenti mendadak.', deep: 'try { kode berisiko } catch (e) { ... } — bila baris di try melempar error, eksekusi langsung lompat ke catch.\nPakai untuk: JSON.parse yang rusak, fetch yang gagal, penyimpanan penuh.\nJangan tulis catch kosong — minimal tampilkan pesan yang membantu pengguna.', keywords: 'try catch error tangkap gagal exception aman' },
  { pattern: /\b(import|export)\s/, topic: 'import / export', summary: 'Membagi kode ke banyak file dan menggabungkannya kembali.', deep: 'export membuat isi file bisa dipakai file lain. import { nama } from "./file.js" mengambilnya.\nSetiap file hanya mengekspor apa yang dirancang sebagai tampilkan ke luar (named export) atau satu default.\nDi browser, file yang diimpor harus dimuat lewat <script type="module">.', keywords: 'import export modul file bagi gabung module' },
];

const SVG_RULES: readonly Rule[] = [
  { pattern: /<svg\b/i, topic: '<svg>', summary: 'Kanvas gambar vektor yang tetap tajam di ukuran berapa pun.', deep: 'Apa itu: gambar yang digambar dari kode (elemen dan jalur), bukan piksel foto.\nviewBox adalah "peta koordinat" gambar — misal viewBox="0 0 100 100" berarti area 100x100 satuan yang akan diskalakan mengikuti ukuran tampilannya.\nKeunggulan: file kecil dan selalu tajam, dari ikon mungil sampai poster besar.', keywords: 'svg vektor gambar viewBox ikon scalable tajam' },
  { pattern: /<path\b/i, topic: '<path>', summary: 'Menggambar bentuk bebas menggunakan titik dan kurva.', deep: 'd adalah perintah menggambar: M mulai, L garis lurus, C kurva mulus (Bezier), Z menutup bentuk.\nContoh panah sederhana: M5 50 L95 50 — garis dari (5,50) ke (95,50).\nHampir semua ikon logo pada dasarnya adalah satu <path>.\nUrutan huruf besar (mutlak) vs huruf kecil (relatif terhadap titik sebelumnya).', keywords: 'path jalur gambar bebas kurva d titik ikon' },
  { pattern: /<circle\b|<ellipse\b/i, topic: '<circle> / <ellipse>', summary: 'Lingkaran atau oval dari titik pusat dan jari-jari.', deep: 'circle butuh cx, cy (titik tengah) dan r (jari-jari). ellipse menambah rx dan ry terpisah untuk oval.\nLewat CSS/JS kamu bisa mengubah isi (fill), garis tepi (stroke), dan ketebalan garis (stroke-width).\nTips: lingkaran kecil berulang adalah cara mudah membuat pola titik.', keywords: 'circle ellipse lingkaran oval jari tengah r' },
  { pattern: /<rect\b/i, topic: '<rect>', summary: 'Persegi/persegi panjang dengan sudut bisa dibulatkan.', deep: 'rect butuh x, y (sudut kiri atas), width, height. Atribut rx/ry membulatkan sudutnya — samalah seperti border-radius di CSS.\nBerguna untuk kartu latar, batang grafik, dan tombol SVG.\nrx yang besar (setengah width) membuat bentuk pil.', keywords: 'rect persegi panjang kotak sudut width height rx' },
  { pattern: /<(line|polyline|polygon)\b/i, topic: '<line> / <polyline>', summary: 'Garis lurus tunggal, atau rangkaian garis yang terhubung.', deep: 'line: satu garis (x1,y1 ke x2,y2). polyline: banyak titik terhubung tanpa menutup. polygon: seperti polyline tapi otomatis tertutup (untuk segitiga, bintang, dst).\npoints berisi daftar koordinat: "0,0 50,80 100,0".\nWarna garis datang dari stroke, pengisi dari fill.', keywords: 'line polyline polygon garis titik bentuk tertutup' },
  { pattern: /<(g|defs|use|text)\b/i, topic: '<g>, <defs>, <use>', summary: 'Mengelompokkan, mendefinisikan cetakan, dan memakai ulang bentuk.', deep: 'g mengelompokkan beberapa elemen agar bisa diberi class/transform bersama.\ndefs adalah tempat cetakan tersembunyi (gradasi, simbol). use memanggil cetakan itu berulang lewat href="#id" — hemat kode untuk ikon yang dipakai berkali-kali.\ntext menampilkan teks di dalam SVG, tapi posisi dan fontnya sensitif terhadap viewBox.', keywords: 'g defs use kelompok cetak ulang simbol grup' },
];

const RULES_BY_LANGUAGE: Record<SnippetLanguage, readonly Rule[]> = {
  html: HTML_RULES,
  css: CSS_RULES,
  js: JS_RULES,
  svg: SVG_RULES,
};

function toItem(rule: Rule): ExplanationItem {
  return { topic: rule.topic, summary: rule.summary, deep: rule.deep };
}

/** The full line of text sitting at a caret position ('' when value empty). */
export function lineAtCaret(value: string, caret: number): string {
  const position = Math.max(0, Math.min(caret, value.length));
  const start = value.lastIndexOf('\n', position - 1) + 1;
  let end = value.indexOf('\n', position);
  if (end === -1) {
    end = value.length;
  }
  return value.slice(start, end);
}

/** Explains the single line under the caret, or null when nothing matches. */
export function explainLine(line: string, language: SnippetLanguage | null): ExplanationItem | null {
  const trimmed = line.trim();
  if (!trimmed || !language) {
    return null;
  }
  const found = RULES_BY_LANGUAGE[language].find((rule) => rule.pattern.test(trimmed));
  return found ? toItem(found) : null;
}

/** Produces beginner-friendly explanations for the patterns found in the current file. */
export function explainCode(code: string, language: SnippetLanguage | null): ExplanationItem[] {
  const trimmed = code.trim();
  if (!trimmed) {
    return [
      {
        topic: 'File masih kosong',
        summary: 'Mulai ketik kode atau pakai shortcut (misalnya ! lalu Enter di HTML) untuk melihat penjelasannya di sini.',
        deep: 'File kosong adalah awal yang normal.\nDi HTML ketik ! lalu Enter untuk kerangka halaman lengkap. Di CSS ketik fl lalu Enter untuk flex. Di JS ketik fn lalu Enter untuk fungsi.\nSetelah ada kode, panel ini menjelaskan tiap pola yang terdeteksi dan baris di bawah kursor secara langsung.',
      },
    ];
  }

  if (!language) {
    return [
      {
        topic: 'File teks',
        summary: 'Penjelasan otomatis tersedia untuk file .html, .css, .js, dan .svg.',
        deep: 'Panel Belajar mengenali empat bahasa: HTML, CSS, JavaScript, dan SVG (gambar vektor).\nUbah ekstensi file menjadi salah satunya agar penjelasan baris per baris aktif.\nKotak Tanya tetap membantu: ketik topik seperti "flex" atau "tombol" dan kamu mendapat penjelasan panjangnya.',
      },
    ];
  }

  const matches = RULES_BY_LANGUAGE[language]
    .filter((rule) => rule.pattern.test(trimmed))
    .map(toItem);

  if (matches.length === 0) {
    return [
      {
        topic: `Kode ${language.toUpperCase()}`,
        summary: 'Belum ada pola dasar yang terdeteksi. Coba tambahkan tag, properti CSS, atau fungsi JS.',
        deep: `Belum ada pola ${language.toUpperCase()} dasar yang dikenali di file ini.\nCoba ketik contoh kecil — <p> atau <button> di HTML, display: flex; di CSS, const x = 1; di JS — lalu lihat penjelasan barisnya muncul di panel Belajar. Semua pola yang dikenali juga bisa ditanyakan lewat kotak Tanya.`,
      },
    ];
  }

  return matches;
}

/**
 * Answers a learner's free-form question ("apa itu flex?", "tombol gimana?")
 * by scoring every rule of the open file's language against the question.
 */
export function askAbout(
  question: string,
  code: string,
  language: SnippetLanguage | null,
): ExplanationItem[] {
  const text = question.trim().toLowerCase();

  if (!language) {
    return explainCode(code, language);
  }

  if (!text) {
    return explainCode(code, language).slice(0, 3);
  }

  // Everyday Indonesian glue words match almost every explanation and would
  // drown the real signal, so they never score.
  const stopwords = new Set([
    'tidak', 'yang', 'ada', 'apa', 'itu', 'dan', 'untuk', 'dengan', 'dari', 'cara',
    'gimana', 'bagaimana', 'kenapa', 'mengapa', 'sesuatu', 'pernah', 'saja', 'ini',
    'pada', 'dalam', 'adalah', 'bisa', 'akan', 'juga', 'atau', 'saya', 'tolong',
    'jelaskan', 'maksud', 'maksudnya', 'tentang', 'soal', 'dong', 'sih', 'kah', 'nya',
  ]);
  const words = text
    .split(/[^a-z0-9]+/)
    .filter((word) => word.length > 2 && !stopwords.has(word));
  const scored = RULES_BY_LANGUAGE[language]
    .map((rule) => {
      const hayTopic = `${rule.topic} ${rule.keywords}`.toLowerCase();
      const hayAll = `${rule.topic} ${rule.summary} ${rule.deep} ${rule.keywords}`.toLowerCase();
      let score = 0;
      if (hayTopic.includes(text)) {
        score += 10;
      }
      for (const word of words) {
        if (hayTopic.includes(word)) {
          score += 4;
        }
        if (hayAll.includes(word)) {
          score += 1;
        }
      }
      return { rule, score };
    })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map((entry) => toItem(entry.rule));

  if (scored.length > 0) {
    return scored;
  }

  return [
    {
      topic: 'Belum ketemu jawabannya',
      summary: `Topik "${question.trim()}" belum ada di kamus ${language.toUpperCase()} panel ini — coba kata lain, misalnya nama tag/propertinya langsung.`,
      deep: `Kata kunci yang dikenali untuk ${language.toUpperCase()} terbatas pada pola dasar di panel ini.\nCoba tanya dengan nama aslinya: "div", "flex", "margin", "addEventListener", "localStorage".\nAtau kosongkan pertanyaan dan tekan Tanya — kamu akan mendapat penjelasan panjang untuk semua pola yang terdeteksi di file yang sedang terbuka.`,
    },
  ];
}
