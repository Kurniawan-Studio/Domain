<?php

namespace App\Services;

class Catalog
{
    public const PASS_SCORE = 60;
    public const MASTERY_PASSES = 2;
    public const MASTERY_MIN_BEST = 70;
    public const MAX_ANSWER_CHARS = 4000;
    public const MAX_GOAL_CHARS = 500;

    public static function concepts(): array
    {
        return [
            // Web track concepts
            [
                'id' => 'internet-http',
                'title' => 'Cara Kerja Internet & HTTP',
                'objective' => 'Menjelaskan alur request-response, peran DNS, dan perbedaan HTTP vs HTTPS.',
                'prerequisites' => [],
                'track' => 'web',
                'topic' => 'web-fund-browser',
                'question' => 'Jelaskan dengan kata-katamu sendiri bagaimana browser meminta halaman web ke server: apa peran DNS, apa itu request/response HTTP, dan mengapa HTTPS lebih aman?',
                'keywords' => ['dns', 'request', 'response', 'http', 'https', 'server', 'browser'],
            ],
            [
                'id' => 'html-semantic',
                'title' => 'Struktur HTML Semantik',
                'objective' => 'Menyusun halaman dengan tag semantik (header, nav, main, footer) dan form yang aksesibel.',
                'prerequisites' => ['internet-http'],
                'track' => 'web',
                'topic' => 'web-fund-html',
                'question' => 'Mengapa memakai tag semantik seperti <main> dan <nav> lebih baik daripada hanya <div>? Sebutkan juga peran atribut alt dan label pada form.',
                'keywords' => ['semantik', 'main', 'nav', 'div', 'alt', 'label', 'aksesibel'],
            ],
            [
                'id' => 'css-layout',
                'title' => 'CSS Layout & Responsive Design',
                'objective' => 'Mengatur layout dengan flexbox/grid dan membuat tampilan responsif untuk HP dan desktop.',
                'prerequisites' => ['html-semantic'],
                'track' => 'web',
                'topic' => 'web-fund-css',
                'question' => 'Apa perbedaan flexbox dan grid? Bagaimana media query membuat layout menyesuaikan ukuran layar?',
                'keywords' => ['flexbox', 'grid', 'media query', 'responsif', 'layout', 'layar'],
            ],
            [
                'id' => 'js-dom',
                'title' => 'JavaScript & DOM',
                'objective' => 'Memilih elemen DOM, menangani event, dan mengubah halaman secara aman dari JavaScript.',
                'prerequisites' => ['css-layout'],
                'track' => 'web',
                'topic' => 'web-fund-js',
                'question' => 'Bagaimana cara JavaScript menanggapi klik pengguna? Jelaskan peran addEventListener dan mengapa textContent lebih aman daripada innerHTML untuk teks pengguna.',
                'keywords' => ['dom', 'event', 'addeventlistener', 'klik', 'textcontent', 'innerhtml'],
            ],
            [
                'id' => 'js-async',
                'title' => 'Async JavaScript (Promise & fetch)',
                'objective' => 'Memahami Promise, async/await, dan cara mengambil data JSON dari API tanpa memblokir halaman.',
                'prerequisites' => ['js-dom'],
                'track' => 'web',
                'topic' => 'web-fund-js',
                'question' => 'Apa itu Promise? Bagaimana async/await dan fetch bekerja untuk mengambil JSON dari server, dan apa yang terjadi bila jaringan gagal?',
                'keywords' => ['promise', 'async', 'await', 'fetch', 'json', 'error'],
            ],
            [
                'id' => 'http-api',
                'title' => 'HTTP API & JSON',
                'objective' => 'Merancang endpoint REST sederhana: method, status code, dan struktur JSON yang konsisten.',
                'prerequisites' => ['js-async'],
                'track' => 'web',
                'topic' => 'web-be-api',
                'question' => 'Sebutkan fungsi GET, POST, PUT, dan DELETE, contoh status code sukses dan error, dan mengapa response API sebaiknya JSON yang konsisten?',
                'keywords' => ['get', 'post', 'put', 'delete', 'status', 'json', 'rest'],
            ],
            [
                'id' => 'sql-basics',
                'title' => 'SQL Dasar & Model Data',
                'objective' => 'Menulis query SELECT/INSERT sederhana dan memahami tabel, relasi, dan kunci utama.',
                'prerequisites' => ['http-api'],
                'track' => 'web',
                'topic' => 'web-db-sql',
                'question' => 'Apa itu tabel dan primary key dalam database relasional? Tuliskan contoh query SELECT dengan WHERE dan jelaskan mengapa parameterized query mencegah SQL injection.',
                'keywords' => ['tabel', 'primary key', 'select', 'where', 'relasi', 'parameterized', 'injection'],
            ],
            [
                'id' => 'git-ship',
                'title' => 'Git & Deployment Dasar',
                'objective' => 'Menggunakan Git untuk menyimpan perubahan dan memahami alur deploy dari push ke production.',
                'prerequisites' => ['sql-basics'],
                'track' => 'web',
                'topic' => 'web-ops-cicd',
                'question' => 'Jelaskan alur commit, push, dan deploy. Mengapa perubahan sebaiknya diuji dulu sebelum dirilis ke pengguna?',
                'keywords' => ['git', 'commit', 'push', 'deploy', 'uji', 'production'],
            ],
            // Frontend track concepts
            [
                'id' => 'fe-browser-core',
                'title' => 'Browser & Critical Rendering Path',
                'objective' => 'Menjelaskan bagaimana browser mengubah HTML/CSS menjadi halaman yang terlihat (DOM, CSSOM, render).',
                'prerequisites' => [],
                'track' => 'frontend',
                'topic' => 'fe-core-browser',
                'question' => 'Jelaskan critical rendering path: bagaimana HTML dan CSS diproses browser menjadi DOM/CSSOM lalu tampil di layar? Mengapa CSS yang lambat bisa menunda tampilan?',
                'keywords' => ['dom', 'cssom', 'render', 'parse', 'layout', 'paint'],
            ],
            [
                'id' => 'fe-html-seo',
                'title' => 'HTML Semantik & SEO untuk Frontend',
                'objective' => 'Menyusun struktur semantik dengan meta yang benar agar halaman terbaca mesin pencari dan pembaca layar.',
                'prerequisites' => ['fe-browser-core'],
                'track' => 'frontend',
                'topic' => 'fe-core-html',
                'question' => 'Mengapa struktur HTML semantik dan meta tag penting untuk SEO dan aksesibilitas? Beri contoh struktur halaman yang baik.',
                'keywords' => ['semantik', 'seo', 'meta', 'struktur', 'aksesibilitas'],
            ],
            [
                'id' => 'fe-css-anim',
                'title' => 'CSS Layout, Animasi & Responsif',
                'objective' => 'Mengatur layout modern dengan transisi dan animasi yang halus di semua ukuran layar.',
                'prerequisites' => ['fe-html-seo'],
                'track' => 'frontend',
                'topic' => 'fe-core-css',
                'question' => 'Apa perbedaan animasi keyframes dan transitions di CSS? Kapan memakai masing-masing dan bagaimana menjaga performa animasi?',
                'keywords' => ['grid', 'flexbox', 'transisi', 'keyframes', 'animasi', 'responsif'],
            ],
            [
                'id' => 'fe-js-eventloop',
                'title' => 'JavaScript Event Loop & Async',
                'objective' => 'Memahami event loop, Promise, dan closure yang menjadi fondasi JavaScript modern.',
                'prerequisites' => ['fe-css-anim'],
                'track' => 'frontend',
                'topic' => 'fe-core-js',
                'question' => 'Jelaskan cara kerja event loop: mengapa callback dan Promise asynchronous tidak memblokir halaman? Apa peran closure di dalamnya?',
                'keywords' => ['event loop', 'promise', 'async', 'callback', 'closure', 'dom'],
            ],
            [
                'id' => 'fe-ts-types',
                'title' => 'TypeScript: Generics & Type Safety',
                'objective' => 'Memakai generics dan utility types agar komponen dan fungsi aman secara tipe.',
                'prerequisites' => ['fe-js-eventloop'],
                'track' => 'frontend',
                'topic' => 'fe-core-ts',
                'question' => 'Apa itu generics di TypeScript dan mengapa penting? Beri contoh kapan utility types seperti Partial atau Record membuat kode lebih aman.',
                'keywords' => ['generics', 'interface', 'type', 'utility', 'partial', 'aman'],
            ],
            [
                'id' => 'fe-a11y-wcag',
                'title' => 'Aksesibilitas WCAG untuk Frontend',
                'objective' => 'Menerapkan standar WCAG, ARIA, dan navigasi keyboard pada antarmuka.',
                'prerequisites' => ['fe-ts-types'],
                'track' => 'frontend',
                'topic' => 'fe-a11y-wcag',
                'question' => 'Mengapa aksesibilitas penting di frontend? Jelaskan peran ARIA, fokus keyboard, dan standar WCAG dengan contoh nyata.',
                'keywords' => ['wcag', 'aria', 'keyboard', 'fokus', 'screen reader', 'kontras'],
            ],
            [
                'id' => 'fe-perf-vitals',
                'title' => 'Core Web Vitals & Optimasi Performa',
                'objective' => 'Mengukur dan memperbaiki LCP, INP, dan CLS dengan lazy loading dan optimasi aset.',
                'prerequisites' => ['fe-a11y-wcag'],
                'track' => 'frontend',
                'topic' => 'fe-perf-vitals',
                'question' => 'Apa itu LCP, INP, dan CLS pada Core Web Vitals? Sebutkan cara praktis memperbaiki masing-masing metrik.',
                'keywords' => ['lcp', 'inp', 'cls', 'vitals', 'lazy', 'optimasi'],
            ],
        ];
    }

    public static function tracks(): array
    {
        return [
            'web' => [
                'id' => 'web',
                'title' => 'Web Developer Mastery',
                'subtitle' => 'Peta lengkap dari dasar hingga arsitek sistem',
                'chapters' => [
                    [
                        'id' => 'web-fundamental',
                        'number' => 1,
                        'title' => 'Dasar & Fundamental',
                        'subtitle' => 'Pondasi semua jalur web',
                        'topics' => [
                            [
                                'id' => 'web-fund-browser',
                                'title' => 'Cara Kerja Browser & HTTP/DNS',
                                'detail' => 'Rendering Engine, Protokol',
                                'points' => ['Rendering engine', 'DOM & CSSOM', 'Protokol HTTP/DNS'],
                                'brief' => 'Browser mengurai HTML menjadi DOM, CSS menjadi CSSOM, lalu menggabungkannya menjadi halaman; HTTP dan DNS adalah jalur datanya dari server ke layar.',
                            ],
                            [
                                'id' => 'web-fund-html',
                                'title' => 'HTML5 Semantik',
                                'detail' => 'Elemen Semantik, SEO & Struktur',
                                'points' => ['Elemen semantik', 'SEO & struktur dokumen'],
                                'brief' => 'HTML memberi struktur dan makna pada halaman; tag semantik membantu browser, mesin pencari, dan pembaca layar memahami peran tiap bagian.',
                            ],
                            [
                                'id' => 'web-fund-css',
                                'title' => 'CSS3 Grid & Flexbox',
                                'detail' => 'Responsive Design, CSS Variables',
                                'points' => ['Grid & Flexbox', 'Responsive design', 'CSS variables'],
                                'brief' => 'Flexbox menata satu dimensi, Grid menata dua dimensi; keduanya memakai nilai responsif agar layout menyesuaikan lebar layar.',
                            ],
                            [
                                'id' => 'web-fund-js',
                                'title' => 'JavaScript ES6+ & Event Loop',
                                'detail' => 'Async/Await, Promises, DOM',
                                'points' => ['Async/await', 'Promises', 'DOM', 'Event loop'],
                                'brief' => 'JavaScript modern memakai modul, arrow function, dan Promise; event loop mengatur pekerjaan sinkron dan antrian callback agar halaman tetap responsif.',
                            ],
                            [
                                'id' => 'web-fund-ts',
                                'title' => 'TypeScript',
                                'detail' => 'Static Typing, Interfaces, Generics',
                                'points' => ['Static typing', 'Interfaces', 'Generics'],
                                'brief' => 'TypeScript menambahkan tipe statis di atas JavaScript sehingga error tipe tertangkap sebelum runtime dan kode lebih mudah dipelihara.',
                            ],
                            [
                                'id' => 'web-fund-git',
                                'title' => 'Git & GitHub',
                                'detail' => 'Version Control, Branching, Pull Requests',
                                'points' => ['Version control', 'Branching', 'Pull requests'],
                                'brief' => 'Git menyimpan riwayat perubahan per commit; branch dan pull request membuat kolaborasi aman sebelum kode masuk ke production.',
                            ],
                        ],
                    ],
                    [
                        'id' => 'web-frontend-lanjut',
                        'number' => 2,
                        'title' => 'Frontend Lanjut',
                        'subtitle' => 'Membangun antarmuka modern berperforma',
                        'topics' => [
                            ['id' => 'web-fe-react', 'title' => 'React & Next.js (SSR/RSC)', 'detail' => 'Server Components, App Router', 'points' => ['Server Components', 'App Router'], 'brief' => 'React membangun UI dari komponen; Next.js menambah rendering server (SSR/RSC) dan routing berbasis file untuk aplikasi production.'],
                            ['id' => 'web-fe-tailwind', 'title' => 'Tailwind CSS', 'detail' => 'Utility-First, CSS Modules', 'points' => ['Utility-first', 'CSS modules'], 'brief' => 'Tailwind menyediakan kelas utilitas kecil yang disusun langsung di markup, sehingga styling cepat tanpa berpindah file CSS.'],
                            ['id' => 'web-fe-a11y', 'title' => 'Aksesibilitas (WCAG)', 'detail' => 'A11y, ARIA, Keyboard Nav', 'points' => ['A11y', 'ARIA', 'Keyboard navigation'], 'brief' => 'Aksesibilitas memastikan semua pengguna bisa memakai web: fokus keyboard jelas, nama aksesibel, dan kontras yang cukup.'],
                            ['id' => 'web-fe-state', 'title' => 'State Management', 'detail' => 'Zustand, Redux Toolkit, Context API', 'points' => ['Zustand', 'Redux Toolkit', 'Context API'], 'brief' => 'State management memusatkan data UI yang berubah; pilih alat sesuai kompleksitas, dari Context API sampai Zustand atau Redux Toolkit.'],
                            ['id' => 'web-fe-vitals', 'title' => 'Core Web Vitals & Optimasi', 'detail' => 'LCP, INP, CLS, Lazy Loading', 'points' => ['LCP, INP, CLS', 'Lazy loading'], 'brief' => 'Core Web Vitals mengukur pengalaman nyata pengguna: kecepatan muat (LCP), interaktivitas (INP), dan stabilitas layout (CLS).'],
                            ['id' => 'web-fe-pwa', 'title' => 'PWA & WebAssembly', 'detail' => 'Service Workers, Offline, Wasm', 'points' => ['Service workers', 'Offline', 'WebAssembly'], 'brief' => 'PWA memakai service worker dan manifest agar web bisa offline dan terpasang; WebAssembly menjalankan kode berperforma tinggi di browser.'],
                        ],
                    ],
                    [
                        'id' => 'web-backend',
                        'number' => 3,
                        'title' => 'Backend Engineering',
                        'subtitle' => 'Logika server, API, dan data',
                        'topics' => [
                            ['id' => 'web-be-runtime', 'title' => 'Node.js / Rust / Go', 'detail' => 'Runtimes & Bahasa', 'points' => ['Runtimes & bahasa', 'Model konkurensi'], 'brief' => 'Runtime memilih bahasa dan model konkurensi aplikasi server; Node.js, Rust, dan Go punya kekuatan berbeda untuk beban kerja tertentu.'],
                            ['id' => 'web-be-api', 'title' => 'REST API, GraphQL & gRPC', 'detail' => 'Arsitektur API, Query, Schema', 'points' => ['Arsitektur API', 'Query', 'Schema'], 'brief' => 'REST memakai resource dan HTTP method standar; GraphQL memberi query fleksibel; gRPC efisien untuk komunikasi antar-service.'],
                            ['id' => 'web-be-auth', 'title' => 'Autentikasi (OAuth2, JWT, Session)', 'detail' => 'RBAC, Token Management', 'points' => ['OAuth2, JWT, session', 'RBAC', 'Token management'], 'brief' => 'Autentikasi membuktikan identitas (OAuth2, JWT, session) sedangkan otorisasi/RBAC mengatur izin akses per peran.'],
                            ['id' => 'web-be-realtime', 'title' => 'WebSockets & Real-Time', 'detail' => 'SSE, Event-Driven, Socket.io', 'points' => ['SSE', 'Event-driven', 'Socket.io'], 'brief' => 'WebSocket membuka koneksi dua arah persisten; SSE cocok untuk push satu arah dan message queue memisahkan pengirim dari pemroses.'],
                            ['id' => 'web-be-micro', 'title' => 'Microservices & Message Queue', 'detail' => 'RabbitMQ, Kafka, gRPC', 'points' => ['RabbitMQ', 'Kafka', 'gRPC'], 'brief' => 'Microservices memecah sistem menjadi layanan kecil yang deploy mandiri; message queue menjaga alur tetap tahan ketika satu layanan lambat.'],
                        ],
                    ],
                    [
                        'id' => 'web-database',
                        'number' => 4,
                        'title' => 'Database & Storage',
                        'subtitle' => 'Menyimpan data dengan aman dan cepat',
                        'topics' => [
                            ['id' => 'web-db-sql', 'title' => 'SQL (PostgreSQL, MySQL)', 'detail' => 'Relational, Schema, Complex Joins', 'points' => ['Relational', 'Schema', 'Complex joins'], 'brief' => 'Database relasional menyimpan data dalam tabel terstruktur dengan relasi; SQL memakai join kompleks untuk menggabungkan data antar-tabel.'],
                            ['id' => 'web-db-nosql', 'title' => 'NoSQL (MongoDB)', 'detail' => 'Document Store, Key-Value', 'points' => ['Document store', 'Key-value'], 'brief' => 'NoSQL menyimpan dokumen atau key-value tanpa skema kaku, cocok untuk data fleksibel dan skala tulis besar.'],
                            ['id' => 'web-db-cache', 'title' => 'Caching (Redis)', 'detail' => 'In-Memory, Cache Invalidation', 'points' => ['In-memory', 'Cache invalidation'], 'brief' => 'Redis menyimpan data di memori sebagai cache; tantangannya adalah invalidasi agar data lama tidak terus disajikan.'],
                            ['id' => 'web-db-orm', 'title' => 'ORM (Prisma, Drizzle)', 'detail' => 'Migration, Query Builders', 'points' => ['Migration', 'Query builders'], 'brief' => 'ORM memetakan tabel menjadi objek di kode; migration mencatat perubahan skema agar database berevolusi secara terkontrol.'],
                            ['id' => 'web-db-scale', 'title' => 'Indexing, Sharding & Replikasi', 'detail' => 'Scaling, Partitioning', 'points' => ['Scaling', 'Partitioning'], 'brief' => 'Index mempercepat pencarian; sharding membagi data ke banyak node dan replikasi menjaga ketersediaan saat satu node mati.'],
                        ],
                    ],
                    [
                        'id' => 'web-devops',
                        'number' => 5,
                        'title' => 'DevOps & Infrastruktur',
                        'subtitle' => 'Merilis dan mengoperasikan sistem',
                        'topics' => [
                            ['id' => 'web-ops-linux', 'title' => 'Linux & Bash Scripting', 'detail' => 'CLI, SSH, Shell Automation', 'points' => ['CLI', 'SSH', 'Shell automation'], 'brief' => 'Linux dan shell adalah fondasi server: SSH untuk akses aman jarak jauh dan scripting untuk otomasi tugas berulang.'],
                            ['id' => 'web-ops-docker', 'title' => 'Docker & Kubernetes', 'detail' => 'Containerization, K8s Pods', 'points' => ['Containerization', 'K8s pods'], 'brief' => 'Docker membungkus aplikasi dan dependensinya dalam container yang konsisten; Kubernetes mengorkestrasi container dalam skala besar.'],
                            ['id' => 'web-ops-cicd', 'title' => 'CI/CD (GitHub Actions)', 'detail' => 'Automated Test & Deployment', 'points' => ['Automated test', 'Deployment'], 'brief' => 'CI/CD menjalankan build, test, dan deploy otomatis setiap perubahan, sehingga rilis lebih cepat dan lebih aman.'],
                            ['id' => 'web-ops-cloud', 'title' => 'Cloud (AWS, Cloudflare, Vercel)', 'detail' => 'EC2, S3, Edge Hosting', 'points' => ['EC2, S3', 'Edge hosting'], 'brief' => 'Cloud menyediakan komputasi dan storage on-demand (EC2, S3) serta edge hosting agar aplikasi dekat dengan pengguna.'],
                            ['id' => 'web-ops-nginx', 'title' => 'Nginx & Reverse Proxy', 'detail' => 'Load Balancer, SSL Offloading', 'points' => ['Load balancer', 'SSL offloading'], 'brief' => 'Reverse proxy meneruskan request ke server backend, menyeimbangkan beban, dan menangani terminasi SSL di satu titik.'],
                            ['id' => 'web-ops-observe', 'title' => 'Monitoring & Logging', 'detail' => 'Grafana, Prometheus, Sentry', 'points' => ['Grafana', 'Prometheus', 'Sentry'], 'brief' => 'Monitoring dengan metrik dan log (Prometheus, Grafana, Sentry) membuat masalah terdeteksi sebelum pengguna melapor.'],
                        ],
                    ],
                    [
                        'id' => 'web-security',
                        'number' => 6,
                        'title' => 'Keamanan & Testing',
                        'subtitle' => 'Melindungi dan membuktikan kualitas',
                        'topics' => [
                            ['id' => 'web-sec-owasp', 'title' => 'OWASP Top 10', 'detail' => 'Kerentanan Web Utama', 'points' => ['Kerentanan web utama'], 'brief' => 'OWASP Top 10 merangkum kerentanan web paling kritis yang wajib dicegah di setiap aplikasi production.'],
                            ['id' => 'web-sec-prevent', 'title' => 'Pencegahan XSS, CSRF, SQLi', 'detail' => 'Input Sanitization, CSRF Tokens', 'points' => ['Input sanitization', 'CSRF tokens'], 'brief' => 'Sanitasi input dan token CSRF mencegah browser pengguna dipakai menyerang aplikasi dan pengguna lain.'],
                            ['id' => 'web-sec-tls', 'title' => 'SSL/TLS & CORS', 'detail' => 'Enkripsi, Origin Policies', 'points' => ['Enkripsi', 'Origin policies'], 'brief' => 'TLS mengenkripsi lalu lintas antara browser dan server; CORS mengatur origin mana yang boleh mengakses API.'],
                            ['id' => 'web-sec-unit', 'title' => 'Unit & Integration Test (Vitest)', 'detail' => 'Jest, Component Testing', 'points' => ['Jest', 'Component testing'], 'brief' => 'Unit dan integration test memverifikasi fungsi kecil dan gabungannya secara otomatis sebelum perubahan dirilis.'],
                            ['id' => 'web-sec-e2e', 'title' => 'E2E Testing (Playwright)', 'detail' => 'Cypress, Browser Automation', 'points' => ['Cypress', 'Browser automation'], 'brief' => 'E2E testing memainkan alur pengguna nyata di browser untuk menangkap kerusakan antar-fitur secara menyeluruh.'],
                        ],
                    ],
                    [
                        'id' => 'web-architecture',
                        'number' => 7,
                        'title' => 'Arsitektur & System Design',
                        'subtitle' => 'Merancang sistem yang tumbuh',
                        'topics' => [
                            ['id' => 'web-arch-distributed', 'title' => 'Distributed Systems', 'detail' => 'Horizontal Scaling, Microservices', 'points' => ['Horizontal scaling', 'Microservices'], 'brief' => 'Sistem terdistribusi membagi beban ke banyak mesin; konsistensi dan kegagalan jaringan menjadi perhatian utama desainnya.'],
                            ['id' => 'web-arch-lb', 'title' => 'Load Balancing & CDN', 'detail' => 'Nginx, Cloudflare, Anycast', 'points' => ['Nginx', 'Cloudflare', 'Anycast'], 'brief' => 'Load balancer membagi request ke banyak server; CDN menyajikan konten statis dari lokasi terdekat pengguna.'],
                            ['id' => 'web-arch-caching', 'title' => 'Strategi Caching', 'detail' => 'Edge, Redis, Cache Invalidation', 'points' => ['Edge', 'Redis', 'Cache invalidation'], 'brief' => 'Caching di edge, aplikasi, dan database memotong latensi; strategi invalidasi menentukan seberapa segar datanya.'],
                            ['id' => 'web-arch-ha', 'title' => 'High Availability & Scaling', 'detail' => 'Failover, Redundancy, Sharding', 'points' => ['Failover', 'Redundancy', 'Sharding'], 'brief' => 'High availability dicapai dengan redundansi dan failover otomatis agar layanan tetap hidup saat komponen gagal.'],
                            ['id' => 'web-arch-event', 'title' => 'Event-Driven Architecture', 'detail' => 'Pub/Sub, Message Brokers', 'points' => ['Pub/Sub', 'Message brokers'], 'brief' => 'Event-driven architecture bereaksi pada peristiwa lewat pub/sub dan message broker, membuat sistem longgar dan mudah diskalakan.'],
                        ],
                    ],
                    [
                        'id' => 'web-ai',
                        'number' => 8,
                        'title' => 'AI & Web Modern',
                        'subtitle' => 'Aplikasi web generasi terbaru',
                        'topics' => [
                            ['id' => 'web-ai-llm', 'title' => 'Integrasi LLM API', 'detail' => 'OpenAI, Anthropic, API Call', 'points' => ['OpenAI, Anthropic', 'API call'], 'brief' => 'Integrasi LLM API berarti memanggil model bahasa dari server atau browser dengan prompt, kunci API, dan penanganan error yang aman.'],
                            ['id' => 'web-ai-rag', 'title' => 'RAG & Vector Database', 'detail' => 'Pinecone, pgvector, Embeddings', 'points' => ['Pinecone, pgvector', 'Embeddings'], 'brief' => 'RAG mengambil dokumen relevan dari vector database lalu menyertakannya ke prompt agar jawaban AI berpijak pada sumber nyata.'],
                            ['id' => 'web-ai-agents', 'title' => 'AI Agents & Streaming UI', 'detail' => 'Vercel AI SDK, Real-Time Tokens', 'points' => ['Vercel AI SDK', 'Real-time tokens'], 'brief' => 'AI agents memanggil alat dan mengambil keputusan multi-langkah; streaming UI menampilkan token jawaban secara real-time.'],
                            ['id' => 'web-ai-edge', 'title' => 'Edge Computing & Serverless', 'detail' => 'Edge Functions, Cloudflare Workers', 'points' => ['Edge functions', 'Cloudflare Workers'], 'brief' => 'Edge computing menjalankan kode dekat pengguna di jaringan CDN; serverless menghilangkan pengelolaan server sama sekali.'],
                        ],
                    ],
                ],
            ],
            'frontend' => [
                'id' => 'frontend',
                'title' => 'Frontend Developer Mastery',
                'subtitle' => 'Peta lengkap dari dasar hingga arsitek frontend',
                'chapters' => [
                    [
                        'id' => 'fe-core',
                        'number' => 1,
                        'title' => 'Dasar & Web Core',
                        'subtitle' => 'Fondasi browser dan web',
                        'topics' => [
                            ['id' => 'fe-core-browser', 'title' => 'Cara Kerja Browser & DOM/CSSOM', 'detail' => 'Critical Rendering Path, V8', 'points' => ['Critical rendering path', 'V8'], 'brief' => 'Critical rendering path menjelaskan kapan browser menggambar DOM/CSSOM; memahami V8 membantu menghindari pekerjaan berat saat render.'],
                            ['id' => 'fe-core-html', 'title' => 'HTML5 Semantik & SEO', 'detail' => 'Struktur Semantik, Meta Tags, Accessibility', 'points' => ['Struktur semantik', 'Meta tags', 'Accessibility'], 'brief' => 'HTML semantik dan meta tag memberi struktur, membantu SEO, dan membuat konten terbaca oleh semua pengguna termasuk pembaca layar.'],
                            ['id' => 'fe-core-css', 'title' => 'CSS3 Grid, Flexbox & Animasi', 'detail' => 'Layout, Keyframes, Transitions', 'points' => ['Layout', 'Keyframes', 'Transitions'], 'brief' => 'Grid dan Flexbox mengatur layout; animasi dan transisi CSS memberi umpan balik visual tanpa membebani JavaScript.'],
                            ['id' => 'fe-core-js', 'title' => 'JavaScript ES6+ & Event Loop', 'detail' => 'Async/Await, DOM, Promises, Closures', 'points' => ['Async/await', 'DOM', 'Promises', 'Closures'], 'brief' => 'Event loop, Promise, dan closure adalah fondasi JavaScript modern yang membuat kode async dan DOM tetap masuk akal.'],
                            ['id' => 'fe-core-ts', 'title' => 'TypeScript', 'detail' => 'Generics, Utility Types, Type Safety', 'points' => ['Generics', 'Utility types', 'Type safety'], 'brief' => 'Generics dan utility types membuat tipe TypeScript fleksibel namun tetap aman untuk komponen dan fungsi yang dipakai ulang.'],
                        ],
                    ],
                    [
                        'id' => 'fe-styling',
                        'number' => 2,
                        'title' => 'Styling & Design System',
                        'subtitle' => 'Konsistensi visual yang sistematis',
                        'topics' => [
                            ['id' => 'fe-style-tailwind', 'title' => 'Tailwind CSS & CSS Variables', 'detail' => 'Utility-First, Custom Properties', 'points' => ['Utility-first', 'Custom properties'], 'brief' => 'Tailwind utility-first dan CSS variables membuat tema konsisten dan mudah diganti dari satu sumber token.'],
                            ['id' => 'fe-style-responsive', 'title' => 'Responsive & Fluid Typography', 'detail' => 'Media Queries, Clamp, Breakpoints', 'points' => ['Media queries', 'Clamp', 'Breakpoints'], 'brief' => 'Media query, clamp, dan breakpoint membuat tipografi dan layout mengalir mulus dari layar HP sampai desktop.'],
                            ['id' => 'fe-style-tokens', 'title' => 'Design Tokens & Component Library', 'detail' => 'Figma Hand-off, Theme Tokens', 'points' => ['Figma hand-off', 'Theme tokens'], 'brief' => 'Design tokens adalah variabel bernama untuk warna, spasi, dan tipografi yang menjadi jembatan antara Figma dan kode.'],
                            ['id' => 'fe-style-headless', 'title' => 'Radix UI / Shadcn / Headless UI', 'detail' => 'Unstyled & Accessible Components', 'points' => ['Unstyled components', 'Accessible components'], 'brief' => 'Komponen headless seperti Radix menyediakan perilaku aksesibel tanpa gaya, sehingga tim bebas mendesain tampilan.'],
                            ['id' => 'fe-style-motion', 'title' => 'Micro-Interactions & Motion', 'detail' => 'Framer Motion, CSS Transitions', 'points' => ['Framer Motion', 'CSS transitions'], 'brief' => 'Micro-interaction dan motion terarah memberi rasa responsif; Framer Motion dan transisi CSS dipakai sesuai kompleksitasnya.'],
                        ],
                    ],
                    [
                        'id' => 'fe-framework',
                        'number' => 3,
                        'title' => 'Framework & Arsitektur',
                        'subtitle' => 'Membangun aplikasi berskala',
                        'topics' => [
                            ['id' => 'fe-fw-react', 'title' => 'React & Next.js (SSR, SSG, RSC)', 'detail' => 'Server Components, App Router', 'points' => ['Server Components', 'App Router'], 'brief' => 'React dan Next.js menawarkan SSR, SSG, dan RSC: pilih strategi render per halaman agar cepat dan SEO-friendly.'],
                            ['id' => 'fe-fw-state', 'title' => 'State Management', 'detail' => 'Zustand, Redux, Signals, Context API', 'points' => ['Zustand, Redux, Signals', 'Context API'], 'brief' => 'State global seperti Zustand, Redux, Signals, atau Context dipilih berdasarkan seberapa sering data berubah dan dibagikan.'],
                            ['id' => 'fe-fw-data', 'title' => 'Data Fetching', 'detail' => 'TanStack Query, SWR, Mutations', 'points' => ['TanStack Query, SWR', 'Mutations'], 'brief' => 'Data fetching modern memisahkan cache server dari UI dengan library seperti TanStack Query atau SWR, termasuk mutations.'],
                            ['id' => 'fe-fw-routing', 'title' => 'Routing, Caching & Revalidation', 'detail' => 'Nested Routes, ISR, Cache Tagging', 'points' => ['Nested routes', 'ISR', 'Cache tagging'], 'brief' => 'Routing bersarang, ISR, dan cache tagging membuat halaman cepat sekaligus segar tanpa render ulang menyeluruh.'],
                            ['id' => 'fe-fw-micro', 'title' => 'Micro-Frontends & Monorepo', 'detail' => 'Module Federation, Turborepo, Nx', 'points' => ['Module Federation', 'Turborepo, Nx'], 'brief' => 'Micro-frontends dan monorepo memungkinkan banyak tim membangun bagian UI berbeda dalam satu aplikasi yang kohesif.'],
                        ],
                    ],
                    [
                        'id' => 'fe-performance',
                        'number' => 4,
                        'title' => 'Performa & Optimasi',
                        'subtitle' => 'Cepat diukur, bukan dirasa',
                        'topics' => [
                            ['id' => 'fe-perf-vitals', 'title' => 'Core Web Vitals (LCP, INP, CLS)', 'detail' => 'User-Centric Metrics, Performance Budget', 'points' => ['User-centric metrics', 'Performance budget'], 'brief' => 'Core Web Vitals (LCP, INP, CLS) adalah metrik pengalaman pengguna yang diprioritaskan mesin pencari dan browser.'],
                            ['id' => 'fe-perf-split', 'title' => 'Code Splitting & Lazy Loading', 'detail' => 'Dynamic Imports, Suspense', 'points' => ['Dynamic imports', 'Suspense'], 'brief' => 'Code splitting dan lazy loading memuat JavaScript hanya saat dibutuhkan, mempercepat muatan awal.'],
                            ['id' => 'fe-perf-bundle', 'title' => 'Bundle Size & Tree Shaking', 'detail' => 'Webpack, Vite, Rollup Analyzer', 'points' => ['Webpack, Vite', 'Rollup Analyzer'], 'brief' => 'Tree shaking membuang kode tak terpakai; analyzer membantu menemukan dependensi besar yang membengkakkan bundle.'],
                            ['id' => 'fe-perf-memory', 'title' => 'Memory Leaks & Rendering Cycles', 'detail' => 'Profiling, Virtualization, Re-renders', 'points' => ['Profiling', 'Virtualization', 'Re-renders'], 'brief' => 'Profiling menemukan memory leak dan re-render berlebihan; virtualisasi membuat daftar raksasa tetap mulus.'],
                            ['id' => 'fe-perf-assets', 'title' => 'Image, Font & Asset Optimization', 'detail' => 'Next/Image, WebP, Font Preloading', 'points' => ['Next/Image, WebP', 'Font preloading'], 'brief' => 'Optimasi gambar, font preload, dan format modern seperti WebP secara langsung memperbaiki kecepatan halaman.'],
                        ],
                    ],
                    [
                        'id' => 'fe-accessibility',
                        'number' => 5,
                        'title' => 'Aksesibilitas & UX',
                        'subtitle' => 'Untuk semua pengguna, semua perangkat',
                        'topics' => [
                            ['id' => 'fe-a11y-wcag', 'title' => 'Standar WCAG & A11y Audit', 'detail' => 'A, AA, AAA Compliance, Lighthouse', 'points' => ['A, AA, AAA compliance', 'Lighthouse'], 'brief' => 'WCAG menetapkan level A, AA, AAA; audit dengan Lighthouse membantu memastikan kepatuhan dan kenyamanan pengguna.'],
                            ['id' => 'fe-a11y-aria', 'title' => 'ARIA Roles & Semantic Markup', 'detail' => 'Screen Readers, Accessible Names', 'points' => ['Screen readers', 'Accessible names'], 'brief' => 'ARIA roles dan markup semantik memberi nama aksesibel bagi screen reader ketika elemen visual tidak cukup jelas.'],
                            ['id' => 'fe-a11y-keyboard', 'title' => 'Keyboard Navigation & Focus Trap', 'detail' => 'Focus Management, Modals', 'points' => ['Focus management', 'Modals'], 'brief' => 'Navigasi keyboard dan focus trap memastikan modal dan menu bisa dipakai penuh tanpa mouse.'],
                            ['id' => 'fe-a11y-i18n', 'title' => 'Internationalization (i18n & RTL)', 'detail' => 'Localization, RTL Layouts', 'points' => ['Localization', 'RTL layouts'], 'brief' => 'Internasionalisasi memisahkan teks dari kode; layout RTL menyesuaikan arah baca untuk bahasa kanan-ke-kiri.'],
                            ['id' => 'fe-a11y-compat', 'title' => 'Cross-Browser Compatibility', 'detail' => 'Polyfills, Feature Detection', 'points' => ['Polyfills', 'Feature detection'], 'brief' => 'Feature detection dan polyfill selektif memastikan pengalaman konsisten di berbagai browser tanpa memuat kode berlebih.'],
                        ],
                    ],
                    [
                        'id' => 'fe-testing',
                        'number' => 6,
                        'title' => 'Testing & Kualitas Kode',
                        'subtitle' => 'Bukti kode bekerja',
                        'topics' => [
                            ['id' => 'fe-test-unit', 'title' => 'Unit & Component Test (Vitest, RTL)', 'detail' => 'React Testing Library, Mocking', 'points' => ['React Testing Library', 'Mocking'], 'brief' => 'Unit dan component test dengan Vitest dan React Testing Library menangkap regresi kecil sebelum pengguna menemukannya.'],
                            ['id' => 'fe-test-e2e', 'title' => 'E2E Testing (Playwright, Cypress)', 'detail' => 'User Flows, Cross-Browser E2E', 'points' => ['User flows', 'Cross-browser E2E'], 'brief' => 'E2E testing dengan Playwright atau Cypress memainkan alur pengguna lintas browser untuk memvalidasi fitur utuh.'],
                            ['id' => 'fe-test-visual', 'title' => 'Visual Regression & Storybook', 'detail' => 'Snapshot Testing, Isolated UI', 'points' => ['Snapshot testing', 'Isolated UI'], 'brief' => 'Visual regression dan Storybook mendokumentasikan komponen terisolasi dan mendeteksi perubahan tampilan tak disengaja.'],
                            ['id' => 'fe-test-quality', 'title' => 'ESLint, Prettier & Git Hooks', 'detail' => 'Husky, Lint-Staged, Code Standards', 'points' => ['Husky, Lint-Staged', 'Code standards'], 'brief' => 'ESLint, Prettier, dan git hooks menjaga gaya dan aturan kode tetap konsisten otomatis sebelum commit masuk.'],
                            ['id' => 'fe-test-cicd', 'title' => 'CI/CD & Automated Preview', 'detail' => 'Vercel/GitHub Actions Previews', 'points' => ['Vercel/GitHub Actions previews'], 'brief' => 'CI/CD menjalankan test otomatis dan membuat preview deployment untuk setiap perubahan sebelum merge.'],
                        ],
                    ],
                    [
                        'id' => 'fe-security',
                        'number' => 7,
                        'title' => 'Keamanan Frontend',
                        'subtitle' => 'Antarmuka yang tidak bisa dieksploitasi',
                        'topics' => [
                            ['id' => 'fe-sec-xss', 'title' => 'Pencegahan XSS & DOM Sanitization', 'detail' => 'DOMPurify, Escaping, Contexts', 'points' => ['DOMPurify', 'Escaping', 'Contexts'], 'brief' => 'Sanitasi DOM dan escaping sesuai konteks mencegah XSS, saat data pengguna tidak pernah dipercaya mentah-mentah.'],
                            ['id' => 'fe-sec-csrf', 'title' => 'CSRF, CORS & SameSite Cookies', 'detail' => 'Secure Cookies, Origin Policies', 'points' => ['Secure cookies', 'Origin policies'], 'brief' => 'Cookie SameSite, token CSRF, dan kebijakan origin mencegah situs lain menembak request atas nama pengguna.'],
                            ['id' => 'fe-sec-csp', 'title' => 'Content Security Policy (CSP)', 'detail' => 'CSP Headers, Directives', 'points' => ['CSP headers', 'Directives'], 'brief' => 'Content Security Policy membatasi sumber script dan gaya yang boleh dimuat, menambah lapisan pertahanan terhadap injeksi.'],
                            ['id' => 'fe-sec-token', 'title' => 'Token Storage & Auth Flow (OAuth/JWT)', 'detail' => 'HttpOnly, PKCE, Refresh Tokens', 'points' => ['HttpOnly', 'PKCE', 'Refresh tokens'], 'brief' => 'Token disimpan HttpOnly atau di memori dengan alur OAuth/PKCE dan refresh token, bukan di localStorage sembarangan.'],
                            ['id' => 'fe-sec-supply', 'title' => 'Dependency Audit & Supply Chain', 'detail' => 'npm audit, Snyk, Dependency Pinning', 'points' => ['npm audit, Snyk', 'Dependency pinning'], 'brief' => 'Audit dependensi rutin (npm audit, Snyk) dan pinning versi mencegah rantai pasok perangkat lunak yang disusupi.'],
                        ],
                    ],
                    [
                        'id' => 'fe-modern',
                        'number' => 8,
                        'title' => 'Teknologi Modern & AI',
                        'subtitle' => 'Masa depan antarmuka web',
                        'topics' => [
                            ['id' => 'fe-mod-pwa', 'title' => 'Progressive Web Apps (Service Workers)', 'detail' => 'Offline Cache, Manifest, Push', 'points' => ['Offline cache', 'Manifest', 'Push'], 'brief' => 'PWA memakai service worker untuk offline cache, manifest untuk instalasi, dan push notification untuk keterlibatan.'],
                            ['id' => 'fe-mod-realtime', 'title' => 'WebSockets, WebRTC & Real-Time UI', 'detail' => 'Live Updates, Peer-to-Peer', 'points' => ['Live updates', 'Peer-to-peer'], 'brief' => 'WebSocket, WebRTC, dan SSE memungkinkan UI real-time: update langsung, panggilan langsung, tanpa polling berulang.'],
                            ['id' => 'fe-mod-wasm', 'title' => 'WebAssembly (Wasm) & Web Workers', 'detail' => 'Off-Thread Compute, Performance', 'points' => ['Off-thread compute', 'Performance'], 'brief' => 'WebAssembly dan Web Workers menjalankan komputasi berat di luar thread utama agar antarmuka tetap responsif.'],
                            ['id' => 'fe-mod-canvas', 'title' => 'Canvas, WebGL & Three.js', 'detail' => '3D Graphics, Interactive Canvas', 'points' => ['3D graphics', 'Interactive canvas'], 'brief' => 'Canvas, WebGL, dan Three.js membuka grafik interaktif dan 3D langsung di browser untuk game, visualisasi, dan simulasi.'],
                            ['id' => 'fe-mod-ai', 'title' => 'AI UI Integration', 'detail' => 'Streaming UI, Vercel AI SDK, LLM APIs', 'points' => ['Streaming UI', 'Vercel AI SDK', 'LLM APIs'], 'brief' => 'Integrasi AI seperti streaming UI dan Vercel AI SDK menghubungkan LLM ke antarmuka secara real-time dan aman.'],
                        ],
                    ],
                ],
            ],
        ];
    }

    public static function findConcept(string $id): ?array
    {
        foreach (self::concepts() as $concept) {
            if ($concept['id'] === $id) {
                return $concept;
            }
        }
        return null;
    }

    public static function findTrack(string $id): ?array
    {
        return self::tracks()[$id] ?? null;
    }

    public static function findTopic(string $topicId): ?array
    {
        foreach (self::tracks() as $track) {
            foreach ($track['chapters'] as $chapter) {
                foreach ($chapter['topics'] as $topic) {
                    if ($topic['id'] === $topicId) {
                        return ['track' => $track, 'chapter' => $chapter, 'topic' => $topic];
                    }
                }
            }
        }
        return null;
    }
}