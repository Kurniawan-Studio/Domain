//! Learning-track catalogs: the two mind maps (Web Developer Mastery and
//! Frontend Developer Mastery) as server-side data.
//!
//! Structure: Track -> Chapter -> Topic. A topic carries a short lesson
//! brief and the sub-topic points from the mind map. Lesson material is only
//! served by the API when the topic is ready (see `learning::get_topic`), so
//! learners never see the whole map dumped at once.

#[derive(Debug, Clone, Copy)]
pub struct TopicDef {
    pub id: &'static str,
    pub title: &'static str,
    pub detail: &'static str,
    pub points: &'static [&'static str],
    pub brief: &'static str,
}

#[derive(Debug, Clone, Copy)]
pub struct ChapterDef {
    pub id: &'static str,
    pub number: u8,
    pub title: &'static str,
    pub subtitle: &'static str,
    pub topics: &'static [TopicDef],
}

#[derive(Debug, Clone, Copy)]
pub struct TrackDef {
    pub id: &'static str,
    pub title: &'static str,
    pub subtitle: &'static str,
    pub chapters: &'static [ChapterDef],
}

const fn t(
    id: &'static str,
    title: &'static str,
    detail: &'static str,
    points: &'static [&'static str],
    brief: &'static str,
) -> TopicDef {
    TopicDef {
        id,
        title,
        detail,
        points,
        brief,
    }
}

const fn ch(
    id: &'static str,
    number: u8,
    title: &'static str,
    subtitle: &'static str,
    topics: &'static [TopicDef],
) -> ChapterDef {
    ChapterDef {
        id,
        number,
        title,
        subtitle,
        topics,
    }
}

pub const WEB_TRACK: TrackDef = TrackDef {
    id: "web",
    title: "Web Developer Mastery",
    subtitle: "Peta lengkap dari dasar hingga arsitek sistem",
    chapters: &[
        ch(
            "web-fundamental",
            1,
            "Dasar & Fundamental",
            "Pondasi semua jalur web",
            &[
                t(
                    "web-fund-browser",
                    "Cara Kerja Browser & HTTP/DNS",
                    "Rendering Engine, Protokol",
                    &["Rendering engine", "DOM & CSSOM", "Protokol HTTP/DNS"],
                    "Browser mengurai HTML menjadi DOM, CSS menjadi CSSOM, lalu menggabungkannya menjadi halaman; HTTP dan DNS adalah jalur datanya dari server ke layar.",
                ),
                t(
                    "web-fund-html",
                    "HTML5 Semantik",
                    "Elemen Semantik, SEO & Struktur",
                    &["Elemen semantik", "SEO & struktur dokumen"],
                    "HTML memberi struktur dan makna pada halaman; tag semantik membantu browser, mesin pencari, dan pembaca layar memahami peran tiap bagian.",
                ),
                t(
                    "web-fund-css",
                    "CSS3 Grid & Flexbox",
                    "Responsive Design, CSS Variables",
                    &["Grid & Flexbox", "Responsive design", "CSS variables"],
                    "Flexbox menata satu dimensi, Grid menata dua dimensi; keduanya memakai nilai responsif agar layout menyesuaikan lebar layar.",
                ),
                t(
                    "web-fund-js",
                    "JavaScript ES6+ & Event Loop",
                    "Async/Await, Promises, DOM",
                    &["Async/await", "Promises", "DOM", "Event loop"],
                    "JavaScript modern memakai modul, arrow function, dan Promise; event loop mengatur pekerjaan sinkron dan antrian callback agar halaman tetap responsif.",
                ),
                t(
                    "web-fund-ts",
                    "TypeScript",
                    "Static Typing, Interfaces, Generics",
                    &["Static typing", "Interfaces", "Generics"],
                    "TypeScript menambahkan tipe statis di atas JavaScript sehingga error tipe tertangkap sebelum runtime dan kode lebih mudah dipelihara.",
                ),
                t(
                    "web-fund-git",
                    "Git & GitHub",
                    "Version Control, Branching, Pull Requests",
                    &["Version control", "Branching", "Pull requests"],
                    "Git menyimpan riwayat perubahan per commit; branch dan pull request membuat kolaborasi aman sebelum kode masuk ke production.",
                ),
            ],
        ),
        ch(
            "web-frontend-lanjut",
            2,
            "Frontend Lanjut",
            "Membangun antarmuka modern berperforma",
            &[
                t(
                    "web-fe-react",
                    "React & Next.js (SSR/RSC)",
                    "Server Components, App Router",
                    &["Server Components", "App Router"],
                    "React membangun UI dari komponen; Next.js menambah rendering server (SSR/RSC) dan routing berbasis file untuk aplikasi production.",
                ),
                t(
                    "web-fe-tailwind",
                    "Tailwind CSS",
                    "Utility-First, CSS Modules",
                    &["Utility-first", "CSS modules"],
                    "Tailwind menyediakan kelas utilitas kecil yang disusun langsung di markup, sehingga styling cepat tanpa berpindah file CSS.",
                ),
                t(
                    "web-fe-a11y",
                    "Aksesibilitas (WCAG)",
                    "A11y, ARIA, Keyboard Nav",
                    &["A11y", "ARIA", "Keyboard navigation"],
                    "Aksesibilitas memastikan semua pengguna bisa memakai web: fokus keyboard jelas, nama aksesibel, dan kontras yang cukup.",
                ),
                t(
                    "web-fe-state",
                    "State Management",
                    "Zustand, Redux Toolkit, Context API",
                    &["Zustand", "Redux Toolkit", "Context API"],
                    "State management memusatkan data UI yang berubah; pilih alat sesuai kompleksitas, dari Context API sampai Zustand atau Redux Toolkit.",
                ),
                t(
                    "web-fe-vitals",
                    "Core Web Vitals & Optimasi",
                    "LCP, INP, CLS, Lazy Loading",
                    &["LCP, INP, CLS", "Lazy loading"],
                    "Core Web Vitals mengukur pengalaman nyata pengguna: kecepatan muat (LCP), interaktivitas (INP), dan stabilitas layout (CLS).",
                ),
                t(
                    "web-fe-pwa",
                    "PWA & WebAssembly",
                    "Service Workers, Offline, Wasm",
                    &["Service workers", "Offline", "WebAssembly"],
                    "PWA memakai service worker dan manifest agar web bisa offline dan terpasang; WebAssembly menjalankan kode berperforma tinggi di browser.",
                ),
            ],
        ),
        ch(
            "web-backend",
            3,
            "Backend Engineering",
            "Logika server, API, dan data",
            &[
                t(
                    "web-be-runtime",
                    "Node.js / Rust / Go",
                    "Runtimes & Bahasa",
                    &["Runtimes & bahasa", "Model konkurensi"],
                    "Runtime memilih bahasa dan model konkurensi aplikasi server; Node.js, Rust, dan Go punya kekuatan berbeda untuk beban kerja tertentu.",
                ),
                t(
                    "web-be-api",
                    "REST API, GraphQL & gRPC",
                    "Arsitektur API, Query, Schema",
                    &["Arsitektur API", "Query", "Schema"],
                    "REST memakai resource dan HTTP method standar; GraphQL memberi query fleksibel; gRPC efisien untuk komunikasi antar-service.",
                ),
                t(
                    "web-be-auth",
                    "Autentikasi (OAuth2, JWT, Session)",
                    "RBAC, Token Management",
                    &["OAuth2, JWT, session", "RBAC", "Token management"],
                    "Autentikasi membuktikan identitas (OAuth2, JWT, session) sedangkan otorisasi/RBAC mengatur izin akses per peran.",
                ),
                t(
                    "web-be-realtime",
                    "WebSockets & Real-Time",
                    "SSE, Event-Driven, Socket.io",
                    &["SSE", "Event-driven", "Socket.io"],
                    "WebSocket membuka koneksi dua arah persisten; SSE cocok untuk push satu arah dan message queue memisahkan pengirim dari pemroses.",
                ),
                t(
                    "web-be-micro",
                    "Microservices & Message Queue",
                    "RabbitMQ, Kafka, gRPC",
                    &["RabbitMQ", "Kafka", "gRPC"],
                    "Microservices memecah sistem menjadi layanan kecil yang deploy mandiri; message queue menjaga alur tetap tahan ketika satu layanan lambat.",
                ),
            ],
        ),
        ch(
            "web-database",
            4,
            "Database & Storage",
            "Menyimpan data dengan aman dan cepat",
            &[
                t(
                    "web-db-sql",
                    "SQL (PostgreSQL, MySQL)",
                    "Relational, Schema, Complex Joins",
                    &["Relational", "Schema", "Complex joins"],
                    "Database relasional menyimpan data dalam tabel terstruktur dengan relasi; SQL memakai join kompleks untuk menggabungkan data antar-tabel.",
                ),
                t(
                    "web-db-nosql",
                    "NoSQL (MongoDB)",
                    "Document Store, Key-Value",
                    &["Document store", "Key-value"],
                    "NoSQL menyimpan dokumen atau key-value tanpa skema kaku, cocok untuk data fleksibel dan skala tulis besar.",
                ),
                t(
                    "web-db-cache",
                    "Caching (Redis)",
                    "In-Memory, Cache Invalidation",
                    &["In-memory", "Cache invalidation"],
                    "Redis menyimpan data di memori sebagai cache; tantangannya adalah invalidasi agar data lama tidak terus disajikan.",
                ),
                t(
                    "web-db-orm",
                    "ORM (Prisma, Drizzle)",
                    "Migration, Query Builders",
                    &["Migration", "Query builders"],
                    "ORM memetakan tabel menjadi objek di kode; migration mencatat perubahan skema agar database berevolusi secara terkontrol.",
                ),
                t(
                    "web-db-scale",
                    "Indexing, Sharding & Replikasi",
                    "Scaling, Partitioning",
                    &["Scaling", "Partitioning"],
                    "Index mempercepat pencarian; sharding membagi data ke banyak node dan replikasi menjaga ketersediaan saat satu node mati.",
                ),
            ],
        ),
        ch(
            "web-devops",
            5,
            "DevOps & Infrastruktur",
            "Merilis dan mengoperasikan sistem",
            &[
                t(
                    "web-ops-linux",
                    "Linux & Bash Scripting",
                    "CLI, SSH, Shell Automation",
                    &["CLI", "SSH", "Shell automation"],
                    "Linux dan shell adalah fondasi server: SSH untuk akses aman jarak jauh dan scripting untuk otomasi tugas berulang.",
                ),
                t(
                    "web-ops-docker",
                    "Docker & Kubernetes",
                    "Containerization, K8s Pods",
                    &["Containerization", "K8s pods"],
                    "Docker membungkus aplikasi dan dependensinya dalam container yang konsisten; Kubernetes mengorkestrasi container dalam skala besar.",
                ),
                t(
                    "web-ops-cicd",
                    "CI/CD (GitHub Actions)",
                    "Automated Test & Deployment",
                    &["Automated test", "Deployment"],
                    "CI/CD menjalankan build, test, dan deploy otomatis setiap perubahan, sehingga rilis lebih cepat dan lebih aman.",
                ),
                t(
                    "web-ops-cloud",
                    "Cloud (AWS, Cloudflare, Vercel)",
                    "EC2, S3, Edge Hosting",
                    &["EC2, S3", "Edge hosting"],
                    "Cloud menyediakan komputasi dan storage on-demand (EC2, S3) serta edge hosting agar aplikasi dekat dengan pengguna.",
                ),
                t(
                    "web-ops-nginx",
                    "Nginx & Reverse Proxy",
                    "Load Balancer, SSL Offloading",
                    &["Load balancer", "SSL offloading"],
                    "Reverse proxy meneruskan request ke server backend, menyeimbangkan beban, dan menangani terminasi SSL di satu titik.",
                ),
                t(
                    "web-ops-observe",
                    "Monitoring & Logging",
                    "Grafana, Prometheus, Sentry",
                    &["Grafana", "Prometheus", "Sentry"],
                    "Monitoring dengan metrik dan log (Prometheus, Grafana, Sentry) membuat masalah terdeteksi sebelum pengguna melapor.",
                ),
            ],
        ),
        ch(
            "web-security",
            6,
            "Keamanan & Testing",
            "Melindungi dan membuktikan kualitas",
            &[
                t(
                    "web-sec-owasp",
                    "OWASP Top 10",
                    "Kerentanan Web Utama",
                    &["Kerentanan web utama"],
                    "OWASP Top 10 merangkum kerentanan web paling kritis yang wajib dicegah di setiap aplikasi production.",
                ),
                t(
                    "web-sec-prevent",
                    "Pencegahan XSS, CSRF, SQLi",
                    "Input Sanitization, CSRF Tokens",
                    &["Input sanitization", "CSRF tokens"],
                    "Sanitasi input dan token CSRF mencegah browser pengguna dipakai menyerang aplikasi dan pengguna lain.",
                ),
                t(
                    "web-sec-tls",
                    "SSL/TLS & CORS",
                    "Enkripsi, Origin Policies",
                    &["Enkripsi", "Origin policies"],
                    "TLS mengenkripsi lalu lintas antara browser dan server; CORS mengatur origin mana yang boleh mengakses API.",
                ),
                t(
                    "web-sec-unit",
                    "Unit & Integration Test (Vitest)",
                    "Jest, Component Testing",
                    &["Jest", "Component testing"],
                    "Unit dan integration test memverifikasi fungsi kecil dan gabungannya secara otomatis sebelum perubahan dirilis.",
                ),
                t(
                    "web-sec-e2e",
                    "E2E Testing (Playwright)",
                    "Cypress, Browser Automation",
                    &["Cypress", "Browser automation"],
                    "E2E testing memainkan alur pengguna nyata di browser untuk menangkap kerusakan antar-fitur secara menyeluruh.",
                ),
            ],
        ),
        ch(
            "web-architecture",
            7,
            "Arsitektur & System Design",
            "Merancang sistem yang tumbuh",
            &[
                t(
                    "web-arch-distributed",
                    "Distributed Systems",
                    "Horizontal Scaling, Microservices",
                    &["Horizontal scaling", "Microservices"],
                    "Sistem terdistribusi membagi beban ke banyak mesin; konsistensi dan kegagalan jaringan menjadi perhatian utama desainnya.",
                ),
                t(
                    "web-arch-lb",
                    "Load Balancing & CDN",
                    "Nginx, Cloudflare, Anycast",
                    &["Nginx", "Cloudflare", "Anycast"],
                    "Load balancer membagi request ke banyak server; CDN menyajikan konten statis dari lokasi terdekat pengguna.",
                ),
                t(
                    "web-arch-caching",
                    "Strategi Caching",
                    "Edge, Redis, Cache Invalidation",
                    &["Edge", "Redis", "Cache invalidation"],
                    "Caching di edge, aplikasi, dan database memotong latensi; strategi invalidasi menentukan seberapa segar datanya.",
                ),
                t(
                    "web-arch-ha",
                    "High Availability & Scaling",
                    "Failover, Redundancy, Sharding",
                    &["Failover", "Redundancy", "Sharding"],
                    "High availability dicapai dengan redundansi dan failover otomatis agar layanan tetap hidup saat komponen gagal.",
                ),
                t(
                    "web-arch-event",
                    "Event-Driven Architecture",
                    "Pub/Sub, Message Brokers",
                    &["Pub/Sub", "Message brokers"],
                    "Event-driven architecture bereaksi pada peristiwa lewat pub/sub dan message broker, membuat sistem longgar dan mudah diskalakan.",
                ),
            ],
        ),
        ch(
            "web-ai",
            8,
            "AI & Web Modern",
            "Aplikasi web generasi terbaru",
            &[
                t(
                    "web-ai-llm",
                    "Integrasi LLM API",
                    "OpenAI, Anthropic, API Call",
                    &["OpenAI, Anthropic", "API call"],
                    "Integrasi LLM API berarti memanggil model bahasa dari server atau browser dengan prompt, kunci API, dan penanganan error yang aman.",
                ),
                t(
                    "web-ai-rag",
                    "RAG & Vector Database",
                    "Pinecone, pgvector, Embeddings",
                    &["Pinecone, pgvector", "Embeddings"],
                    "RAG mengambil dokumen relevan dari vector database lalu menyertakannya ke prompt agar jawaban AI berpijak pada sumber nyata.",
                ),
                t(
                    "web-ai-agents",
                    "AI Agents & Streaming UI",
                    "Vercel AI SDK, Real-Time Tokens",
                    &["Vercel AI SDK", "Real-time tokens"],
                    "AI agents memanggil alat dan mengambil keputusan multi-langkah; streaming UI menampilkan token jawaban secara real-time.",
                ),
                t(
                    "web-ai-edge",
                    "Edge Computing & Serverless",
                    "Edge Functions, Cloudflare Workers",
                    &["Edge functions", "Cloudflare Workers"],
                    "Edge computing menjalankan kode dekat pengguna di jaringan CDN; serverless menghilangkan pengelolaan server sama sekali.",
                ),
            ],
        ),
    ],
};

pub const FRONTEND_TRACK: TrackDef = TrackDef {
    id: "frontend",
    title: "Frontend Developer Mastery",
    subtitle: "Peta lengkap dari dasar hingga arsitek frontend",
    chapters: &[
        ch(
            "fe-core",
            1,
            "Dasar & Web Core",
            "Fondasi browser dan web",
            &[
                t(
                    "fe-core-browser",
                    "Cara Kerja Browser & DOM/CSSOM",
                    "Critical Rendering Path, V8",
                    &["Critical rendering path", "V8"],
                    "Critical rendering path menjelaskan kapan browser menggambar DOM/CSSOM; memahami V8 membantu menghindari pekerjaan berat saat render.",
                ),
                t(
                    "fe-core-html",
                    "HTML5 Semantik & SEO",
                    "Struktur Semantik, Meta Tags, Accessibility",
                    &["Struktur semantik", "Meta tags", "Accessibility"],
                    "HTML semantik dan meta tag memberi struktur, membantu SEO, dan membuat konten terbaca oleh semua pengguna termasuk pembaca layar.",
                ),
                t(
                    "fe-core-css",
                    "CSS3 Grid, Flexbox & Animasi",
                    "Layout, Keyframes, Transitions",
                    &["Layout", "Keyframes", "Transitions"],
                    "Grid dan Flexbox mengatur layout; animasi dan transisi CSS memberi umpan balik visual tanpa membebani JavaScript.",
                ),
                t(
                    "fe-core-js",
                    "JavaScript ES6+ & Event Loop",
                    "Async/Await, DOM, Promises, Closures",
                    &["Async/await", "DOM", "Promises", "Closures"],
                    "Event loop, Promise, dan closure adalah fondasi JavaScript modern yang membuat kode async dan DOM tetap masuk akal.",
                ),
                t(
                    "fe-core-ts",
                    "TypeScript",
                    "Generics, Utility Types, Type Safety",
                    &["Generics", "Utility types", "Type safety"],
                    "Generics dan utility types membuat tipe TypeScript fleksibel namun tetap aman untuk komponen dan fungsi yang dipakai ulang.",
                ),
            ],
        ),
        ch(
            "fe-styling",
            2,
            "Styling & Design System",
            "Konsistensi visual yang sistematis",
            &[
                t(
                    "fe-style-tailwind",
                    "Tailwind CSS & CSS Variables",
                    "Utility-First, Custom Properties",
                    &["Utility-first", "Custom properties"],
                    "Tailwind utility-first dan CSS variables membuat tema konsisten dan mudah diganti dari satu sumber token.",
                ),
                t(
                    "fe-style-responsive",
                    "Responsive & Fluid Typography",
                    "Media Queries, Clamp, Breakpoints",
                    &["Media queries", "Clamp", "Breakpoints"],
                    "Media query, clamp, dan breakpoint membuat tipografi dan layout mengalir mulus dari layar HP sampai desktop.",
                ),
                t(
                    "fe-style-tokens",
                    "Design Tokens & Component Library",
                    "Figma Hand-off, Theme Tokens",
                    &["Figma hand-off", "Theme tokens"],
                    "Design tokens adalah variabel bernama untuk warna, spasi, dan tipografi yang menjadi jembatan antara Figma dan kode.",
                ),
                t(
                    "fe-style-headless",
                    "Radix UI / Shadcn / Headless UI",
                    "Unstyled & Accessible Components",
                    &["Unstyled components", "Accessible components"],
                    "Komponen headless seperti Radix menyediakan perilaku aksesibel tanpa gaya, sehingga tim bebas mendesain tampilan.",
                ),
                t(
                    "fe-style-motion",
                    "Micro-Interactions & Motion",
                    "Framer Motion, CSS Transitions",
                    &["Framer Motion", "CSS transitions"],
                    "Micro-interaction dan motion terarah memberi rasa responsif; Framer Motion dan transisi CSS dipakai sesuai kompleksitasnya.",
                ),
            ],
        ),
        ch(
            "fe-framework",
            3,
            "Framework & Arsitektur",
            "Membangun aplikasi berskala",
            &[
                t(
                    "fe-fw-react",
                    "React & Next.js (SSR, SSG, RSC)",
                    "Server Components, App Router",
                    &["Server Components", "App Router"],
                    "React dan Next.js menawarkan SSR, SSG, dan RSC: pilih strategi render per halaman agar cepat dan SEO-friendly.",
                ),
                t(
                    "fe-fw-state",
                    "State Management",
                    "Zustand, Redux, Signals, Context API",
                    &["Zustand, Redux, Signals", "Context API"],
                    "State global seperti Zustand, Redux, Signals, atau Context dipilih berdasarkan seberapa sering data berubah dan dibagikan.",
                ),
                t(
                    "fe-fw-data",
                    "Data Fetching",
                    "TanStack Query, SWR, Mutations",
                    &["TanStack Query, SWR", "Mutations"],
                    "Data fetching modern memisahkan cache server dari UI dengan library seperti TanStack Query atau SWR, termasuk mutations.",
                ),
                t(
                    "fe-fw-routing",
                    "Routing, Caching & Revalidation",
                    "Nested Routes, ISR, Cache Tagging",
                    &["Nested routes", "ISR", "Cache tagging"],
                    "Routing bersarang, ISR, dan cache tagging membuat halaman cepat sekaligus segar tanpa render ulang menyeluruh.",
                ),
                t(
                    "fe-fw-micro",
                    "Micro-Frontends & Monorepo",
                    "Module Federation, Turborepo, Nx",
                    &["Module Federation", "Turborepo, Nx"],
                    "Micro-frontends dan monorepo memungkinkan banyak tim membangun bagian UI berbeda dalam satu aplikasi yang kohesif.",
                ),
            ],
        ),
        ch(
            "fe-performance",
            4,
            "Performa & Optimasi",
            "Cepat diukur, bukan dirasa",
            &[
                t(
                    "fe-perf-vitals",
                    "Core Web Vitals (LCP, INP, CLS)",
                    "User-Centric Metrics, Performance Budget",
                    &["User-centric metrics", "Performance budget"],
                    "Core Web Vitals (LCP, INP, CLS) adalah metrik pengalaman pengguna yang diprioritaskan mesin pencari dan browser.",
                ),
                t(
                    "fe-perf-split",
                    "Code Splitting & Lazy Loading",
                    "Dynamic Imports, Suspense",
                    &["Dynamic imports", "Suspense"],
                    "Code splitting dan lazy loading memuat JavaScript hanya saat dibutuhkan, mempercepat muatan awal.",
                ),
                t(
                    "fe-perf-bundle",
                    "Bundle Size & Tree Shaking",
                    "Webpack, Vite, Rollup Analyzer",
                    &["Webpack, Vite", "Rollup Analyzer"],
                    "Tree shaking membuang kode tak terpakai; analyzer membantu menemukan dependensi besar yang membengkakkan bundle.",
                ),
                t(
                    "fe-perf-memory",
                    "Memory Leaks & Rendering Cycles",
                    "Profiling, Virtualization, Re-renders",
                    &["Profiling", "Virtualization", "Re-renders"],
                    "Profiling menemukan memory leak dan re-render berlebihan; virtualisasi membuat daftar raksasa tetap mulus.",
                ),
                t(
                    "fe-perf-assets",
                    "Image, Font & Asset Optimization",
                    "Next/Image, WebP, Font Preloading",
                    &["Next/Image, WebP", "Font preloading"],
                    "Optimasi gambar, font preload, dan format modern seperti WebP secara langsung memperbaiki kecepatan halaman.",
                ),
            ],
        ),
        ch(
            "fe-accessibility",
            5,
            "Aksesibilitas & UX",
            "Untuk semua pengguna, semua perangkat",
            &[
                t(
                    "fe-a11y-wcag",
                    "Standar WCAG & A11y Audit",
                    "A, AA, AAA Compliance, Lighthouse",
                    &["A, AA, AAA compliance", "Lighthouse"],
                    "WCAG menetapkan level A, AA, AAA; audit dengan Lighthouse membantu memastikan kepatuhan dan kenyamanan pengguna.",
                ),
                t(
                    "fe-a11y-aria",
                    "ARIA Roles & Semantic Markup",
                    "Screen Readers, Accessible Names",
                    &["Screen readers", "Accessible names"],
                    "ARIA roles dan markup semantik memberi nama aksesibel bagi screen reader ketika elemen visual tidak cukup jelas.",
                ),
                t(
                    "fe-a11y-keyboard",
                    "Keyboard Navigation & Focus Trap",
                    "Focus Management, Modals",
                    &["Focus management", "Modals"],
                    "Navigasi keyboard dan focus trap memastikan modal dan menu bisa dipakai penuh tanpa mouse.",
                ),
                t(
                    "fe-a11y-i18n",
                    "Internationalization (i18n & RTL)",
                    "Localization, RTL Layouts",
                    &["Localization", "RTL layouts"],
                    "Internasionalisasi memisahkan teks dari kode; layout RTL menyesuaikan arah baca untuk bahasa kanan-ke-kiri.",
                ),
                t(
                    "fe-a11y-compat",
                    "Cross-Browser Compatibility",
                    "Polyfills, Feature Detection",
                    &["Polyfills", "Feature detection"],
                    "Feature detection dan polyfill selektif memastikan pengalaman konsisten di berbagai browser tanpa memuat kode berlebih.",
                ),
            ],
        ),
        ch(
            "fe-testing",
            6,
            "Testing & Kualitas Kode",
            "Bukti kode bekerja",
            &[
                t(
                    "fe-test-unit",
                    "Unit & Component Test (Vitest, RTL)",
                    "React Testing Library, Mocking",
                    &["React Testing Library", "Mocking"],
                    "Unit dan component test dengan Vitest dan React Testing Library menangkap regresi kecil sebelum pengguna menemukannya.",
                ),
                t(
                    "fe-test-e2e",
                    "E2E Testing (Playwright, Cypress)",
                    "User Flows, Cross-Browser E2E",
                    &["User flows", "Cross-browser E2E"],
                    "E2E testing dengan Playwright atau Cypress memainkan alur pengguna lintas browser untuk memvalidasi fitur utuh.",
                ),
                t(
                    "fe-test-visual",
                    "Visual Regression & Storybook",
                    "Snapshot Testing, Isolated UI",
                    &["Snapshot testing", "Isolated UI"],
                    "Visual regression dan Storybook mendokumentasikan komponen terisolasi dan mendeteksi perubahan tampilan tak disengaja.",
                ),
                t(
                    "fe-test-quality",
                    "ESLint, Prettier & Git Hooks",
                    "Husky, Lint-Staged, Code Standards",
                    &["Husky, Lint-Staged", "Code standards"],
                    "ESLint, Prettier, dan git hooks menjaga gaya dan aturan kode tetap konsisten otomatis sebelum commit masuk.",
                ),
                t(
                    "fe-test-cicd",
                    "CI/CD & Automated Preview",
                    "Vercel/GitHub Actions Previews",
                    &["Vercel/GitHub Actions previews"],
                    "CI/CD menjalankan test otomatis dan membuat preview deployment untuk setiap perubahan sebelum merge.",
                ),
            ],
        ),
        ch(
            "fe-security",
            7,
            "Keamanan Frontend",
            "Antarmuka yang tidak bisa dieksploitasi",
            &[
                t(
                    "fe-sec-xss",
                    "Pencegahan XSS & DOM Sanitization",
                    "DOMPurify, Escaping, Contexts",
                    &["DOMPurify", "Escaping", "Contexts"],
                    "Sanitasi DOM dan escaping sesuai konteks mencegah XSS, saat data pengguna tidak pernah dipercaya mentah-mentah.",
                ),
                t(
                    "fe-sec-csrf",
                    "CSRF, CORS & SameSite Cookies",
                    "Secure Cookies, Origin Policies",
                    &["Secure cookies", "Origin policies"],
                    "Cookie SameSite, token CSRF, dan kebijakan origin mencegah situs lain menembak request atas nama pengguna.",
                ),
                t(
                    "fe-sec-csp",
                    "Content Security Policy (CSP)",
                    "CSP Headers, Directives",
                    &["CSP headers", "Directives"],
                    "Content Security Policy membatasi sumber script dan gaya yang boleh dimuat, menambah lapisan pertahanan terhadap injeksi.",
                ),
                t(
                    "fe-sec-token",
                    "Token Storage & Auth Flow (OAuth/JWT)",
                    "HttpOnly, PKCE, Refresh Tokens",
                    &["HttpOnly", "PKCE", "Refresh tokens"],
                    "Token disimpan HttpOnly atau di memori dengan alur OAuth/PKCE dan refresh token, bukan di localStorage sembarangan.",
                ),
                t(
                    "fe-sec-supply",
                    "Dependency Audit & Supply Chain",
                    "npm audit, Snyk, Dependency Pinning",
                    &["npm audit, Snyk", "Dependency pinning"],
                    "Audit dependensi rutin (npm audit, Snyk) dan pinning versi mencegah rantai pasok perangkat lunak yang disusupi.",
                ),
            ],
        ),
        ch(
            "fe-modern",
            8,
            "Teknologi Modern & AI",
            "Masa depan antarmuka web",
            &[
                t(
                    "fe-mod-pwa",
                    "Progressive Web Apps (Service Workers)",
                    "Offline Cache, Manifest, Push",
                    &["Offline cache", "Manifest", "Push"],
                    "PWA memakai service worker untuk offline cache, manifest untuk instalasi, dan push notification untuk keterlibatan.",
                ),
                t(
                    "fe-mod-realtime",
                    "WebSockets, WebRTC & Real-Time UI",
                    "Live Updates, Peer-to-Peer",
                    &["Live updates", "Peer-to-peer"],
                    "WebSocket, WebRTC, dan SSE memungkinkan UI real-time: update langsung, panggilan langsung, tanpa polling berulang.",
                ),
                t(
                    "fe-mod-wasm",
                    "WebAssembly (Wasm) & Web Workers",
                    "Off-Thread Compute, Performance",
                    &["Off-thread compute", "Performance"],
                    "WebAssembly dan Web Workers menjalankan komputasi berat di luar thread utama agar antarmuka tetap responsif.",
                ),
                t(
                    "fe-mod-canvas",
                    "Canvas, WebGL & Three.js",
                    "3D Graphics, Interactive Canvas",
                    &["3D graphics", "Interactive canvas"],
                    "Canvas, WebGL, dan Three.js membuka grafik interaktif dan 3D langsung di browser untuk game, visualisasi, dan simulasi.",
                ),
                t(
                    "fe-mod-ai",
                    "AI UI Integration",
                    "Streaming UI, Vercel AI SDK, LLM APIs",
                    &["Streaming UI", "Vercel AI SDK", "LLM APIs"],
                    "Integrasi AI seperti streaming UI dan Vercel AI SDK menghubungkan LLM ke antarmuka secara real-time dan aman.",
                ),
            ],
        ),
    ],
};

pub const BACKEND_TRACK: TrackDef = TrackDef {
    id: "backend",
    title: "Backend Developer Mastery",
    subtitle: "Complete learning pathway: beginner to master",
    chapters: &[
        ch(
            "be-internet-networking",
            1,
            "Internet & Networking",
            "Cara internet bekerja dari browser sampai server • Recommended",
            &[
                t(
                    "be-internet-cara-kerja",
                    "Cara Internet Bekerja",
                    "Browser, server, dan alur data • Recommended",
                    &["Client-server", "Request lintas jaringan", "Response"],
                    "Internet adalah jaringan komputer global yang saling terhubung; browser meminta halaman, server menjawab, dan data mengalir lewat router serta protokol standar dari ujung ke ujung.",
                ),
                t(
                    "be-dns",
                    "DNS & Nama Domain",
                    "Pemetaan nama ke alamat IP",
                    &["DNS resolution", "Domain names", "TTL cache DNS"],
                    "DNS menerjemahkan nama domain menjadi alamat IP agar browser tahu ke server mana harus terhubung; hasilnya di-cache di resolver dan browser sesuai TTL.",
                ),
                t(
                    "be-http-https",
                    "HTTP / HTTPS",
                    "Protokol web dan enkripsi TLS",
                    &["HTTP methods", "Status code", "TLS pada HTTPS"],
                    "HTTP adalah protokol request-response web dengan method dan status code; HTTPS menambahkan TLS sehingga komunikasi terenkripsi dan terautentikasi.",
                ),
                t(
                    "be-browser-client-server",
                    "Browser & Client-Server",
                    "Peran browser dan server • Fundamental",
                    &["Rendering browser", "Client dan server", "Arsitektur web"],
                    "Model client-server membagi peran: browser sebagai klien yang menampilkan antarmuka, server yang menyimpan data dan menjalankan logika aplikasi.",
                ),
                t(
                    "be-tcpip-udp",
                    "TCP/IP & UDP",
                    "Transport data yang andal dan cepat",
                    &["TCP handshake", "UDP tanpa koneksi", "Port dan socket"],
                    "TCP menjamin data sampai urut lewat handshake dan retransmisi, sedangkan UDP mengirim tanpa jaminan namun latensi lebih rendah untuk streaming dan game.",
                ),
                t(
                    "be-ip-ports",
                    "IP Addressing & Ports",
                    "Alamat jaringan dan port layanan",
                    &["IPv4 dan IPv6", "IP privat vs publik", "Port umum"],
                    "Setiap perangkat punya alamat IP dan setiap layanan berjalan di port tertentu; kombinasi IP dan port adalah tujuan akhir koneksi jaringan.",
                ),
            ],
        ),
        ch(
            "be-os-terminal",
            2,
            "Operating Systems & Terminal",
            "Bekerja nyaman di terminal dan sistem operasi • Optional",
            &[
                t(
                    "be-terminal-linux",
                    "Linux/Unix Basics",
                    "Fondasi sistem operasi Linux • Optional",
                    &["Distribusi Linux", "Shell", "Struktur direktori"],
                    "Linux adalah sistem operasi open-source berbasis kernel yang sama dengan fondasi server cloud; shell adalah cara utama berinteraksi dengannya.",
                ),
                t(
                    "be-terminal-commands",
                    "Terminal Commands (bash/zsh)",
                    "Perintah inti sehari-hari",
                    &["Navigasi file", "Manipulasi teks", "I/O redirection"],
                    "Perintah seperti cd, ls, grep, dan pipe memungkinkan navigasi file serta mengolah teks dengan cepat langsung di terminal.",
                ),
                t(
                    "be-process-management",
                    "Process Management",
                    "Proses dan siklus hidupnya",
                    &["ps dan kill", "Background jobs", "Signal proses"],
                    "Manajemen proses mencakup melihat proses berjalan, menghentikan proses bermasalah, dan menjalankan pekerjaan di background dengan job control.",
                ),
                t(
                    "be-file-permissions",
                    "File Systems & Permissions",
                    "Hak akses file dan direktori",
                    &["chmod dan chown", "Permission bits", "Root vs user"],
                    "Permission membaca, menulis, dan mengeksekusi per file dan per pengguna; chmod dan chown mengatur siapa boleh melakukan apa pada file.",
                ),
                t(
                    "be-ssh",
                    "SSH & Port Forwarding",
                    "Akses server jarak jauh yang aman",
                    &["Key-based auth", "Port forwarding", "Tunnel SSH"],
                    "Secure Shell memberi akses terminal terenkripsi ke server jauh; autentikasi kunci publik dan port forwarding membuatnya aman dan fleksibel.",
                ),
                t(
                    "be-package-managers",
                    "Package Managers",
                    "Mengelola paket sistem dan bahasa",
                    &[
                        "apt dan brew",
                        "Manajemen dependensi",
                        "Virtual environment",
                    ],
                    "Package manager menginstal, memperbarui, dan menghapus perangkat lunak beserta dependensinya secara konsisten, misalnya apt di Debian atau brew di macOS.",
                ),
            ],
        ),
        ch(
            "be-version-control",
            3,
            "Version Control & Git",
            "Menyimpan dan berkolaborasi memakai Git",
            &[
                t(
                    "be-git-basics",
                    "Git Basics",
                    "Commit, branch, dan merge",
                    &["Commit", "Branch", "Merge"],
                    "Git mencatat setiap perubahan sebagai commit; branch adalah garis pengembangan paralel dan merge menggabungkannya kembali ke branch utama.",
                ),
                t(
                    "be-github-gitlab",
                    "GitHub / GitLab",
                    "Remote repository dan kolaborasi",
                    &["Remote repository", "Fork dan clone", "Issue dan proyek"],
                    "GitHub dan GitLab adalah rumah remote repository tempat kode disimpan, di-review, dan diintegrasikan lewat pull atau merge request.",
                ),
                t(
                    "be-pr-code-review",
                    "Pull Requests & Code Review",
                    "Meninjau perubahan sebelum merge",
                    &["Review checklist", "Komentar konstruktif", "Approval"],
                    "Pull request membuka perubahan untuk diskusi dan review sebelum digabung, sehingga bug dan masalah desain tertangkap lebih awal.",
                ),
                t(
                    "be-git-workflows",
                    "Git Workflows",
                    "Gitflow dan trunk-based development",
                    &["Gitflow", "Trunk-based development", "Release branch"],
                    "Gitflow memakai branch fitur, release, dan hotfix yang terstruktur, sedangkan trunk-based development mengintegrasikan perubahan kecil langsung ke main.",
                ),
                t(
                    "be-merge-rebase",
                    "Merge vs Rebase",
                    "Dua cara menggabungkan riwayat",
                    &["Merge commit", "Rebase", "Memilih merge atau rebase"],
                    "Merge membuat commit gabungan yang menjaga riwayat apa adanya, sedangkan rebase menulis ulang commit agar riwayat terlihat linear.",
                ),
            ],
        ),
        ch(
            "be-backend-languages",
            4,
            "Backend Programming Languages",
            "Memilih satu bahasa backend untuk didalami",
            &[
                t(
                    "be-lang-node",
                    "Node.js (JavaScript/TypeScript)",
                    "Backend dengan satu bahasa frontend",
                    &["Runtime Node", "TypeScript di backend", "Ecosystem npm"],
                    "Node.js menjalankan JavaScript di sisi server dengan event loop non-blocking; TypeScript menambah keamanan tipe untuk API yang lebih besar.",
                ),
                t(
                    "be-lang-python",
                    "Python (Django & FastAPI)",
                    "Backend Python modern",
                    &["Django", "FastAPI", "Python berbasis async"],
                    "Python mendominasi backend yang berorientasi data; Django memberi framework lengkap, FastAPI memberi API async yang cepat dan terdokumentasi otomatis.",
                ),
                t(
                    "be-lang-go",
                    "Go (Golang)",
                    "Bahasa ringkas dan cepat",
                    &["Goroutine", "Concurrency Go", "Satu binary"],
                    "Go dikenal ringkas dan cepat dengan goroutine untuk konkurensi ringan serta satu binary hasil kompilasi yang mudah di-deploy.",
                ),
                t(
                    "be-lang-rust",
                    "Rust (Axum & Actix)",
                    "Recommended: aman dan cepat",
                    &["Ownership Rust", "Axum", "Actix Web"],
                    "Rust menjamin keamanan memori tanpa garbage collector lewat ownership; framework seperti Axum dan Actix cocok untuk layanan backend berperforma tinggi.",
                ),
                t(
                    "be-lang-csharp",
                    "C# (.NET Core)",
                    "Backend enterprise .NET",
                    &["ASP.NET Core", "Ecosystem .NET", "Tooling Visual Studio"],
                    "C# dengan ASP.NET Core adalah pilihan enterprise yang matang dengan tooling kuat dan ekosistem besar untuk aplikasi bisnis.",
                ),
                t(
                    "be-lang-others",
                    "PHP, Ruby & Java",
                    "Pilihan backend lainnya • Optional",
                    &[
                        "Laravel dan Rails",
                        "Spring Java",
                        "Ecosystem masing-masing",
                    ],
                    "PHP, Ruby, dan Java tetap relevan: Laravel dan Rails cepat untuk produk web, Spring di Java kuat untuk sistem enterprise skala besar.",
                ),
            ],
        ),
        ch(
            "be-relational-databases",
            5,
            "Relational Databases (SQL)",
            "Menyimpan data relasional dengan benar",
            &[
                t(
                    "be-sql-postgres",
                    "PostgreSQL",
                    "Database relasional andalan",
                    &["Fitur PostgreSQL", "UUID dan JSONB", "Ekstensi PostgreSQL"],
                    "PostgreSQL adalah database relasional open-source yang kaya fitur: tipe UUID, JSONB, indeks parsial, dan dukungan transaksi yang kuat.",
                ),
                t(
                    "be-sql-mysql",
                    "MySQL / MariaDB",
                    "Database web klasik",
                    &["InnoDB", "Replikasi dasar", "Perbandingan PostgreSQL"],
                    "MySQL dan MariaDB adalah database web klasik yang cepat dan populer; MariaDB adalah fork open-source yang kompatibel dengan MySQL.",
                ),
                t(
                    "be-sql-queries",
                    "SQL Queries & Joins",
                    "Mengambil data dengan tepat",
                    &["SELECT dan WHERE", "JOIN", "GROUP BY dan agregasi"],
                    "Query yang baik memilih kolom seperlunya, memfilter di database, dan memakai JOIN dengan benar agar data terambil akurat dalam satu perjalanan.",
                ),
                t(
                    "be-sql-indexes",
                    "Indexes & Query Optimization",
                    "Membaca EXPLAIN ANALYZE",
                    &["B-tree index", "Composite index", "Masalah N+1 query"],
                    "Index B-tree membuat pencarian seperti membaca buku lewat daftar isi; EXPLAIN ANALYZE menunjukkan rencana query dan biaya nyatanya.",
                ),
                t(
                    "be-sql-acid",
                    "ACID Transactions",
                    "Transaksi yang konsisten",
                    &["Atomicity", "Isolation level", "Rollback transaksi"],
                    "Transaksi ACID menjamin semua perubahan berhasil atau semua dibatalkan, terisolasi dari transaksi lain, dan tahan terhadap kerusakan sistem.",
                ),
                t(
                    "be-sql-normalization",
                    "Database Normalization",
                    "Menghilangkan redundansi data",
                    &[
                        "Bentuk normal 1NF sampai 3NF",
                        "Anomali update",
                        "Denormalisasi sadar",
                    ],
                    "Normalisasi menyusun tabel agar setiap fakta disimpan sekali, menghilangkan duplikasi dan anomali saat data diperbarui atau dihapus.",
                ),
                t(
                    "be-sql-migrations",
                    "Migrations",
                    "Skema berversi dan aman",
                    &["File migrasi", "Rollback migrasi", "Migrasi zero-downtime"],
                    "Migrasi adalah perubahan skema berversi yang bisa diulang dan di-rollback, sehingga struktur database ikut tercatat di version control.",
                ),
            ],
        ),
        ch(
            "be-nosql-caching",
            6,
            "NoSQL & Caching",
            "Di luar tabel: dokumen, kunci-nilai, dan cache",
            &[
                t(
                    "be-nosql-redis",
                    "Redis (In-Memory Caching)",
                    "Cache supercepat di memori",
                    &["Struktur data Redis", "TTL cache", "Pub/sub Redis"],
                    "Redis menyimpan data di memori dengan struktur string, hash, list, dan set; aksesnya sangat cepat sehingga ideal sebagai cache dan session store.",
                ),
                t(
                    "be-nosql-mongodb",
                    "MongoDB (Document)",
                    "Database dokumen fleksibel",
                    &[
                        "Collection dan document",
                        "Aggregation pipeline",
                        "Skema fleksibel",
                    ],
                    "MongoDB menyimpan dokumen JSON-like yang fleksibel per koleksi; cocok untuk skema yang berkembang cepat tanpa migrasi tabel yang kaku.",
                ),
                t(
                    "be-nosql-stores",
                    "Key-Value & Document Stores",
                    "Kapan NoSQL lebih cocok",
                    &[
                        "Konsistensi vs fleksibilitas",
                        "Embedding vs reference",
                        "Skala tulis",
                    ],
                    "Key-value store mengambil dan menyimpan data berdasarkan kunci secara langsung, document store menyimpan struktur bertingkat yang kaya.",
                ),
                t(
                    "be-cache-strategies",
                    "Cache Strategies",
                    "Write-through dan eviction",
                    &["Write-through", "Cache-aside", "Kebijakan eviction"],
                    "Cache-aside membaca dari cache dan mengisinya dari database saat miss, write-through menulis ke cache dan database sekaligus untuk data selalu segar.",
                ),
                t(
                    "be-elasticsearch",
                    "Search Engines (Elasticsearch)",
                    "Pencarian teks penuh",
                    &["Inverted index", "Analisis teks", "Relevance scoring"],
                    "Elasticsearch mengindeks dokumen menjadi inverted index sehingga pencarian teks penuh, filter, dan agregasi berjalan sangat cepat pada skala besar.",
                ),
            ],
        ),
        ch(
            "be-apis-communication",
            7,
            "APIs & Communication Protocols",
            "Merancang dan menghubungkan API",
            &[
                t(
                    "be-api-rest",
                    "RESTful APIs",
                    "Desain API berbasis resource",
                    &[
                        "Resource dan method HTTP",
                        "Versioning API",
                        "Desain endpoint",
                    ],
                    "REST memodelkan API sebagai resource yang diakses dengan method HTTP standar dan status code yang konsisten, mudah dipahami dan di-cache.",
                ),
                t(
                    "be-api-graphql",
                    "GraphQL",
                    "Query fleksibel di klien",
                    &[
                        "Schema dan resolver",
                        "Query vs mutation",
                        "Mengatasi over-fetching",
                    ],
                    "GraphQL memberi klien satu endpoint dengan skema berbahasa query, sehingga klien meminta persis field yang dibutuhkan tanpa over-fetching.",
                ),
                t(
                    "be-api-grpc",
                    "gRPC & Protocol Buffers",
                    "Komunikasi cepat antar layanan",
                    &["Protocol Buffers", "Streaming RPC", "Kontrak layanan"],
                    "gRPC memakai Protocol Buffers biner dengan kontrak layanan yang ketat, menghasilkan komunikasi antar layanan yang cepat dan hemat bandwidth.",
                ),
                t(
                    "be-api-websockets",
                    "WebSockets & SSE",
                    "Komunikasi real-time dua arah",
                    &[
                        "Handshake WebSocket",
                        "Server-Sent Events",
                        "Heartbeat koneksi",
                    ],
                    "WebSocket membuka koneksi dua arah persisten, sedangkan Server-Sent Events mengalirkan event satu arah dari server ke browser secara efisien.",
                ),
                t(
                    "be-api-webhooks",
                    "Webhooks",
                    "Notifikasi antar sistem",
                    &[
                        "Payload event",
                        "Retry dan idempotency",
                        "Verifikasi signature",
                    ],
                    "Webhook mengirim HTTP POST berisi event saat sesuatu terjadi, misalnya pembayaran berhasil, dengan retry dan verifikasi signature agar andal.",
                ),
                t(
                    "be-api-design",
                    "API Design Best Practices",
                    "API yang enak dan aman dipakai",
                    &["Status code konsisten", "Bentuk error", "Rate limiting API"],
                    "API yang baik konsisten di penamaan, status code, dan bentuk error, memakai versioning, dan melindungi diri dengan autentikasi serta rate limiting.",
                ),
            ],
        ),
        ch(
            "be-auth-security",
            8,
            "Authentication & Security",
            "Autentikasi aman dan permukaan serangan",
            &[
                t(
                    "be-auth-jwt-session",
                    "JWT & Session Auth",
                    "Token stateless vs session",
                    &[
                        "Struktur JWT",
                        "Rotasi refresh token",
                        "Penyimpanan token aman",
                    ],
                    "Session klasik menyimpan state di server, JWT membawa klaim yang ditandatangani di klien; refresh token yang dirotasi menyamankan JWT yang berumur panjang.",
                ),
                t(
                    "be-auth-oauth",
                    "OAuth 2.0 & OIDC",
                    "Login lewat provider tepercaya",
                    &[
                        "Authorization code flow",
                        "ID token OIDC",
                        "Scope dan consent",
                    ],
                    "OAuth 2.0 dan OpenID Connect mendelegasikan login ke provider tepercaya lewat alur authorization code, sehingga aplikasi tidak menyimpan password pengguna provider.",
                ),
                t(
                    "be-auth-hashing",
                    "Hashing (bcrypt & Argon2)",
                    "Menyimpan password dengan aman",
                    &[
                        "Salt dan cost factor",
                        "Argon2id",
                        "Perbandingan timing-safe",
                    ],
                    "Password tidak boleh disimpan polos atau dengan hash cepat; bcrypt dan Argon2 memakai salt dan biaya komputasi tinggi untuk memperlambat brute force.",
                ),
                t(
                    "be-auth-owasp",
                    "OWASP Top 10",
                    "Risiko aplikasi web terbesar",
                    &["Injection", "Broken access control", "SSRF"],
                    "OWASP Top 10 adalah daftar risiko aplikasi web paling kritis seperti injection, broken access control, dan kegagalan kriptografi, beserta cara mitigasinya.",
                ),
                t(
                    "be-auth-web-attacks",
                    "CORS, CSRF & XSS Prevention",
                    "Menangkal serangan browser",
                    &["Kebijakan CORS", "Token CSRF", "Encoding output anti-XSS"],
                    "CORS mengatur origin mana yang boleh memanggil API, token CSRF mencegah request palsu antar situs, dan encoding output mencegah XSS.",
                ),
                t(
                    "be-auth-rate-limit",
                    "Rate Limiting & Throttling",
                    "Menahan brute force dan abuse",
                    &["Fixed window", "Token bucket", "Kuota per pengguna"],
                    "Rate limiting membatasi jumlah request per jendela waktu atau token bucket, melindungi login dari brute force dan API dari abuse.",
                ),
                t(
                    "be-auth-tls",
                    "SSL/TLS Certificates",
                    "Enkripsi di lapisan transport",
                    &[
                        "Sertifikat dan CA",
                        "Handshake TLS",
                        "Pembaruan otomatis sertifikat",
                    ],
                    "Sertifikat TLS membuktikan identitas server lewat certificate authority; handshake-nya menegosiasikan enkripsi agar data tidak dapat disadap di tengah jalan.",
                ),
            ],
        ),
        ch(
            "be-testing-quality",
            9,
            "Testing & Quality",
            "Membuktikan kode bekerja",
            &[
                t(
                    "be-test-unit",
                    "Unit Testing",
                    "Uji unit terkecil dengan cepat",
                    &["Arrange-act-assert", "Isolasi unit", "Mocking dependensi"],
                    "Unit test memeriksa satu fungsi secara terisolasi dengan arrange-act-assert dan mock dependensinya, berjalan cepat dan sering di pipeline.",
                ),
                t(
                    "be-test-integration",
                    "Integration Testing",
                    "Uji antar komponen nyata",
                    &["Database test", "Kontrak API", "Testcontainers"],
                    "Integration test menjalankan beberapa komponen nyata bersama, seperti API dengan database uji, untuk memastikan kontrak antar komponen benar.",
                ),
                t(
                    "be-test-e2e",
                    "E2E Testing",
                    "Uji alur pengguna ujung ke ujung",
                    &[
                        "Browser automation",
                        "Skenario kritis",
                        "Memerangi flaky test",
                    ],
                    "End-to-end test menggerakkan browser seperti pengguna sungguhan melewati alur kritis; jumlahnya sedikit tetapi menangkap kegagalan nyata antar sistem.",
                ),
                t(
                    "be-test-tdd",
                    "TDD (Test-Driven Development)",
                    "Red, green, refactor",
                    &["Test terlebih dahulu", "Refactor aman", "Desain dari test"],
                    "TDD bekerja dengan menulis test yang gagal, membuat kode lulus seminimal mungkin, lalu merapikan kode sambil test tetap hijau.",
                ),
                t(
                    "be-test-quality",
                    "Code Coverage & Linting",
                    "Menjaga kualitas kode konsisten",
                    &["Coverage yang berarti", "Formatter kode", "Analisis statis"],
                    "Coverage menunjukkan baris yang belum teruji, formatter dan linter menjaga gaya kode konsisten, dan keduanya menjadi gerbang kualitas di CI.",
                ),
            ],
        ),
        ch(
            "be-devops-cicd",
            10,
            "DevOps, Containers & CI/CD",
            "Mengirim kode ke production secara aman",
            &[
                t(
                    "be-docker",
                    "Docker & Containerization",
                    "Aplikasi dalam kontainer",
                    &[
                        "Image dan layer",
                        "Container lifecycle",
                        "Container registry",
                    ],
                    "Docker mengemas aplikasi dan dependensinya ke dalam image; kontainer berjalan konsisten di mesin mana pun tanpa konflik lingkungan.",
                ),
                t(
                    "be-docker-multistage",
                    "Multi-Stage Builds",
                    "Image akhir yang ramping",
                    &["Build stage", "Runtime stage", "Ukuran image kecil"],
                    "Multi-stage build memakai satu stage untuk kompilasi dan stage akhir hanya berisi hasil akhir, sehingga image production kecil dan aman.",
                ),
                t(
                    "be-docker-compose",
                    "Docker Compose",
                    "Menjalankan banyak layanan lokal",
                    &["Service dan network", "Volume data", "Environment lokal"],
                    "Docker Compose mendefinisikan beberapa layanan dalam satu file YAML dan menjalankannya bersama dengan network dan volume yang terhubung.",
                ),
                t(
                    "be-cicd",
                    "CI/CD Pipelines",
                    "GitHub Actions dan GitLab CI",
                    &["Workflow pipeline", "Test otomatis", "Deploy ke staging"],
                    "Pipeline CI/CD menjalankan test otomatis pada setiap push dan mengantarkan build yang lulus ke staging atau production secara berurutan dan aman.",
                ),
                t(
                    "be-artifact-registries",
                    "Artifact Registries",
                    "Menyimpan artefak build",
                    &[
                        "Versioning artefak",
                        "Retensi artefak",
                        "Keamanan supply chain",
                    ],
                    "Registry menyimpan artefak build seperti image Docker dengan versi dan retensi jelas, menjadi sumber tunggal yang aman untuk deployment.",
                ),
            ],
        ),
        ch(
            "be-system-design",
            11,
            "System Design & Architecture",
            "Merancang sistem yang bisa tumbuh",
            &[
                t(
                    "be-arch-monolith-micro",
                    "Monolith vs Microservices",
                    "Memilih bentuk arsitektur • Optional",
                    &[
                        "Trade-off monolith",
                        "Kapan microservice perlu",
                        "Modular monolith",
                    ],
                    "Monolith adalah satu aplikasi utuh yang sederhana di awal, microservices memecahnya menjadi layanan kecil yang mandiri dengan biaya koordinasi lebih tinggi.",
                ),
                t(
                    "be-arch-brokers",
                    "Message Brokers",
                    "Kafka dan RabbitMQ",
                    &[
                        "Queue dan topic",
                        "Jaminan delivery",
                        "Backpressure antrean",
                    ],
                    "Message broker seperti Kafka dan RabbitMQ meneruskan pesan antar layanan sehingga produsen dan konsumen terpisah waktu dan tidak saling menunggu.",
                ),
                t(
                    "be-arch-event-driven",
                    "Event-Driven Architecture",
                    "Sistem bereaksi pada event",
                    &[
                        "Event choreography",
                        "Konsumen idempotent",
                        "Event store dasar",
                    ],
                    "Arsitektur event-driven bereaksi pada kejadian bisnis sebagai event, memungkinkan layanan berkomunikasi longgar sekaligus tercatat riwayatnya.",
                ),
                t(
                    "be-arch-load-balancing",
                    "Load Balancing",
                    "Membagi beban antar instans",
                    &["Nginx dan HAProxy", "Algoritma round-robin", "Health check"],
                    "Load balancer menyebar request ke banyak instans dengan algoritma seperti round-robin dan health check, sehingga satu instans mati tidak mematikan layanan.",
                ),
                t(
                    "be-arch-reverse-proxy",
                    "Reverse Proxies",
                    "Gerbang di depan layanan",
                    &["Terminasi TLS", "Routing request", "Caching proxy"],
                    "Reverse proxy berdiri di depan server, mengakhiri TLS, mengarahkan request berdasarkan path, dan dapat menyimpan cache untuk mengurangi beban origin.",
                ),
                t(
                    "be-arch-api-gateway",
                    "API Gateways",
                    "Satu pintu masuk API",
                    &[
                        "Autentikasi terpusat",
                        "Rate limiting di tepi",
                        "Routing API",
                    ],
                    "API gateway adalah satu pintu masuk yang menangani autentikasi, rate limiting, dan routing ke layanan di belakangnya.",
                ),
                t(
                    "be-arch-patterns",
                    "Design Patterns",
                    "Pola arsitektur yang terbukti",
                    &["Repository pattern", "Circuit breaker", "Idempotency key"],
                    "Pola seperti repository, circuit breaker, dan idempotency key adalah solusi terbukti untuk masalah berulang pada sistem terdistribusi.",
                ),
            ],
        ),
        ch(
            "be-infrastructure-cloud",
            12,
            "Infrastructure & Cloud",
            "Menjalankan beban kerja di cloud",
            &[
                t(
                    "be-cloud-providers",
                    "AWS / GCP / Azure",
                    "Memilih cloud provider",
                    &[
                        "Compute dan storage cloud",
                        "Region dan availability zone",
                        "Model harga cloud",
                    ],
                    "AWS, GCP, dan Azure menyediakan compute, storage, dan layanan terkelola di region berbeda dengan model harga bayar per pemakaian.",
                ),
                t(
                    "be-cloud-kubernetes",
                    "Kubernetes (K8s)",
                    "Orkestrasi kontainer skala besar",
                    &[
                        "Pod dan deployment",
                        "Service dan ingress",
                        "Autoscaling Kubernetes",
                    ],
                    "Kubernetes mengorkestrasi kontainer dengan deployment, service, dan ingress, menskalakan replika otomatis dan memulihkan diri dari kegagalan pod.",
                ),
                t(
                    "be-cloud-iac",
                    "Infrastructure as Code",
                    "Terraform untuk cloud yang reproducible",
                    &[
                        "State Terraform",
                        "Modul Terraform",
                        "Review plan infrastruktur",
                    ],
                    "Infrastructure as Code seperti Terraform mendefinisikan infrastruktur dalam file, sehingga environment bisa dibuat ulang dan di-review seperti kode.",
                ),
                t(
                    "be-cloud-serverless",
                    "Serverless (AWS Lambda)",
                    "Kode tanpa server kelola",
                    &["Function dan event", "Cold start", "Batas eksekusi Lambda"],
                    "Serverless seperti AWS Lambda menjalankan fungsi sebagai respons terhadap event tanpa mengelola server, dibayar per request dan durasi eksekusi.",
                ),
                t(
                    "be-cloud-cdn-edge",
                    "CDN & Edge Computing",
                    "Konten dekat pengguna",
                    &["Cache edge CDN", "Origin shielding", "Edge functions"],
                    "CDN menyimpan salinan konten di edge terdekat pengguna sehingga halaman dimuat cepat, sementara edge computing menjalankan kode dekat lokasi pengguna.",
                ),
            ],
        ),
        ch(
            "be-observability-scaling",
            13,
            "Observability, Scaling & Master Level",
            "Mengamati, menskalakan, dan mengoperasikan",
            &[
                t(
                    "be-observability-logging",
                    "Logging & Monitoring",
                    "Prometheus dan Grafana",
                    &["Log terstruktur", "Metrik RED", "Dashboard dan alert"],
                    "Log terstruktur, metrik, dan dashboard seperti Prometheus dan Grafana memberi visibilitas ke kesehatan layanan dan memicu alert sebelum pengguna terdampak.",
                ),
                t(
                    "be-observability-tracing",
                    "Distributed Tracing",
                    "Jaeger dan OpenTelemetry",
                    &["Trace dan span", "Korelasi antar layanan", "Sampling trace"],
                    "Distributed tracing mencatat span setiap langkah request lintas layanan dengan OpenTelemetry, memudahkan mencari sumber latensi dan error.",
                ),
                t(
                    "be-scaling-strategies",
                    "Horizontal vs Vertical Scaling",
                    "Tumbuh ke samping atau ke atas",
                    &[
                        "Scaling horizontal",
                        "Batas scaling vertikal",
                        "Autoscaling",
                    ],
                    "Scaling vertikal menambah ukuran satu mesin, scaling horizontal menambah jumlah instans; horizontal butuh layanan stateless agar beban benar-benar menyebar.",
                ),
                t(
                    "be-database-scaling",
                    "Database Sharding & Replication",
                    "Skala data di banyak node",
                    &[
                        "Replikasi database",
                        "Kunci sharding",
                        "Konsistensi eventual",
                    ],
                    "Replikasi menggandakan data untuk baca dan ketahanan, sedangkan sharding membagi data ke banyak node berdasarkan kunci agar kapasitas tumbuh.",
                ),
                t(
                    "be-ha-ft",
                    "High Availability & Fault Tolerance",
                    "Tetap hidup saat gagal",
                    &[
                        "Redundansi sistem",
                        "Failover otomatis",
                        "Timeout dan retry",
                    ],
                    "High availability dicapai dengan redundansi dan failover otomatis; fault tolerance menambahkan timeout, retry, dan circuit breaker agar kegagalan tidak merambat.",
                ),
                t(
                    "be-chaos",
                    "Chaos Engineering",
                    "Menguji ketahanan dengan sengaja",
                    &[
                        "Hipotesis steady-state",
                        "Eksperimen terkendali",
                        "Blast radius",
                    ],
                    "Chaos engineering sengaja menyuntikkan kegagalan terkendali berdasarkan hipotesis steady-state untuk membuktikan sistem tetap tangguh di production.",
                ),
            ],
        ),
    ],
};
pub const AI_TRACK: TrackDef = TrackDef {
    id: "ai-engineering",
    title: "AI Engineer Mastery",
    subtitle: "Complete learning pathway: beginner to advanced master level",
    chapters: &[
        ch(
            "ai-programming-math",
            1,
            "Programming & Math Foundations",
            "Python dan matematika di balik AI • Essential",
            &[
                t(
                    "ai-python",
                    "Python (Async, OOP, Type Hinting)",
                    "Bahasa utama ekosistem AI",
                    &["Asyncio Python", "OOP dan dataclass", "Type hints Python"],
                    "Python adalah bahasa utama AI dengan dukungan async, paradigma OOP, dan type hints yang membuat pipeline data dan model lebih aman dibaca dan dirawat.",
                ),
                t(
                    "ai-rust-ts-tooling",
                    "Rust & TypeScript untuk AI Tooling",
                    "Tooling AI yang cepat dan aman",
                    &[
                        "Rust untuk performa",
                        "TypeScript untuk produk AI",
                        "Tooling LLM",
                    ],
                    "Rust memberi kecepatan dan keamanan untuk tooling AI, TypeScript menghubungkan produk dan antarmuka LLM, keduanya melengkapi Python di stack modern.",
                ),
                t(
                    "ai-linear-algebra",
                    "Linear Algebra",
                    "Vektor, matriks, dan SVD",
                    &["Vektor dan matriks", "Dekomposisi SVD", "Ruang vektor"],
                    "Linear algebra adalah bahasa AI: data dan bobot model direpresentasikan sebagai vektor dan matriks yang dioperasikan lintas ruang fitur.",
                ),
                t(
                    "ai-calculus",
                    "Calculus (Gradients & Backpropagation)",
                    "Gradien dan backpropagation",
                    &["Gradien fungsi", "Aturan rantai", "Backpropagation"],
                    "Gradien menunjukkan arah perubahan loss terhadap parameter; backpropagation menghitungnya efisien lewat aturan rantai untuk melatih jaringan saraf.",
                ),
                t(
                    "ai-probability",
                    "Probability & Statistics",
                    "Bayes dan distribusi",
                    &[
                        "Aturan Bayes",
                        "Distribusi probabilitas",
                        "Estimasi statistik",
                    ],
                    "Statistik dan probabilitas memberi kerangka berpikir untuk ketidakpastian data, inferensi Bayes, dan distribusi yang mendasari model probabilistik.",
                ),
            ],
        ),
        ch(
            "ai-data-engineering",
            2,
            "Data Engineering & Processing",
            "Data bersih sebagai bahan baku model • Essential",
            &[
                t(
                    "ai-pandas-polars",
                    "Pandas & Polars (Dataframes)",
                    "Mengolah data tabular",
                    &[
                        "Operasi DataFrame",
                        "Eksekusi lazy Polars",
                        "Transformasi tabel",
                    ],
                    "Pandas dan Polars adalah alat utama mengolah data tabular; Polars mengeksekusi secara lazy dan paralel sehingga dataset besar tetap cepat diproses.",
                ),
                t(
                    "ai-sql-nosql",
                    "SQL & NoSQL Databases",
                    "Menyimpan dan mengambil data latih",
                    &[
                        "Query SQL untuk data",
                        "Document store",
                        "Database siap vektor",
                    ],
                    "SQL memberi query relasional yang presisi untuk data terstruktur, sedangkan NoSQL dan database vektor menyimpan data dokumen dan embedding untuk retrieval.",
                ),
                t(
                    "ai-data-cleaning",
                    "Data Cleaning & Preprocessing",
                    "Membersihkan data mentah",
                    &["Nilai hilang", "Outlier data", "Normalisasi teks"],
                    "Data mentah hampir selalu kotor; membersihkan nilai hilang, outlier, dan inkonsistensi teks menentukan kualitas model lebih dari algoritmanya.",
                ),
                t(
                    "ai-feature-engineering",
                    "Feature Engineering & Scaling",
                    "Fitur yang membuat model belajar",
                    &["Encoding kategorikal", "Scaling fitur", "Seleksi fitur"],
                    "Fitur yang direkayasa dengan baik, di-encoding dan di-scaling dengan benar, sering memberi kenaikan performa terbesar pada model klasik.",
                ),
                t(
                    "ai-data-pipelines",
                    "Data Pipelines & ETL",
                    "Airflow dan Mage",
                    &["ETL pipeline", "Pipeline idempotent", "Lineage data"],
                    "Pipeline ETL dan orkestrator seperti Airflow dan Mage menjadwalkan, mencatat lineage, dan membuat alur data bisa diulang dengan aman.",
                ),
            ],
        ),
        ch(
            "ai-ml-dl",
            3,
            "Machine Learning & Deep Learning",
            "Inti machine learning dan deep learning • Essential",
            &[
                t(
                    "ai-sklearn",
                    "Scikit-Learn",
                    "Regresi, klasifikasi, clustering",
                    &["Train-test split", "Model scikit-learn", "Metrik evaluasi"],
                    "Scikit-learn adalah kotak perkakas machine learning klasik untuk regresi, klasifikasi, dan clustering dengan API yang konsisten serta metrik evaluasi bawaan.",
                ),
                t(
                    "ai-pytorch-tf",
                    "PyTorch & TensorFlow Foundations",
                    "Framework deep learning",
                    &["Tensor dan autograd", "Training loop", "GPU training"],
                    "PyTorch dan TensorFlow menyediakan abstraksi tensor, autograd, dan training loop untuk membangun dan melatih model deep learning di GPU.",
                ),
                t(
                    "ai-neural-networks",
                    "Neural Networks & Backprop",
                    "Neuron dan pelatihannya",
                    &["Forward pass", "Fungsi loss", "Optimizer"],
                    "Jaringan saraf belajar dengan forward pass menghitung prediksi, loss mengukur kesalahan, dan optimizer menurunkan loss langkah demi langkah.",
                ),
                t(
                    "ai-cnn-rnn",
                    "CNN, RNN & Sequence Models",
                    "Arsitektur untuk urutan dan gambar",
                    &[
                        "Convolution CNN",
                        "Jaringan recurrent RNN",
                        "Perhatian dasar",
                    ],
                    "CNN mengenali pola spasial pada gambar lewat konvolusi, sedangkan RNN dan variannya memproses data urutan seperti teks dari waktu ke waktu.",
                ),
                t(
                    "ai-transformers",
                    "Transformer Architecture",
                    "Self-attention dan multi-head",
                    &[
                        "Mekanisme attention",
                        "Positional encoding",
                        "Arsitektur transformer",
                    ],
                    "Transformer memakai self-attention agar setiap token mempertimbangkan seluruh konteks secara paralel, menggantikan RNN dan menjadi fondasi LLM modern.",
                ),
            ],
        ),
        ch(
            "ai-llms-prompting",
            4,
            "Large Language Models (LLMs) & Prompting",
            "Bekerja dengan model bahasa besar • Recommended",
            &[
                t(
                    "ai-prompt-engineering",
                    "Prompt Engineering",
                    "Chain-of-thought dan few-shot",
                    &[
                        "Zero-shot vs few-shot",
                        "Chain-of-thought",
                        "Prompt yang jelas",
                    ],
                    "Prompt engineering merancang instruksi, contoh few-shot, dan chain-of-thought agar LLM menghasilkan jawaban yang akurat, konsisten, dan mudah dievaluasi.",
                ),
                t(
                    "ai-tokenization",
                    "Tokenization & Context Windows",
                    "Token dan batas konteks",
                    &["Tokenizer teks", "Context window", "Biaya per token"],
                    "Tokenizer memecah teks menjadi token yang diproses model; jumlah token menentukan biaya dan harus muat dalam context window model.",
                ),
                t(
                    "ai-structured-outputs",
                    "Structured Outputs",
                    "JSON dan Pydantic",
                    &["Validasi skema", "Mode JSON", "Parsing output aman"],
                    "Output terstruktur memaksa model menjawab dalam skema JSON yang divalidasi Pydantic, sehingga hasil LLM aman dipakai program lain tanpa parsing rapuh.",
                ),
                t(
                    "ai-function-calling",
                    "Function Calling & Tool Bindings",
                    "Model memanggil fungsi",
                    &["Definisi tool", "Loop function calling", "Validasi argumen"],
                    "Function calling memungkinkan LLM mengusulkan pemanggilan fungsi dengan argumen terstruktur, dan aplikasi menjalankan lalu mengembalikan hasilnya ke model.",
                ),
                t(
                    "ai-llm-apis",
                    "Open-Source vs Commercial APIs",
                    "OpenAI, Anthropic, Llama",
                    &[
                        "API model komersial",
                        "Model open-source",
                        "Memilih model LLM",
                    ],
                    "API komersial seperti OpenAI dan Anthropic menawarkan model siap pakai, model open-source seperti Llama dapat di-host sendiri dengan kontrol penuh.",
                ),
            ],
        ),
        ch(
            "ai-embeddings-vectors",
            5,
            "Embeddings & Vector Databases",
            "Representasi makna sebagai vektor • Recommended",
            &[
                t(
                    "ai-embedding-models",
                    "Embedding Models",
                    "text-embedding dan Cohere",
                    &["Model embedding teks", "Vektor embedding", "Dimensi vektor"],
                    "Model embedding mengubah teks menjadi vektor yang menangkap makna; teks mirip secara semantik berakhir berdekatan di ruang vektor.",
                ),
                t(
                    "ai-vector-dbs",
                    "Vector Databases",
                    "Qdrant, Pinecone, pgvector, Milvus",
                    &["Indeks vektor", "Filter metadata", "pgvector di PostgreSQL"],
                    "Vector database menyimpan embedding dan melakukan pencarian kemiripan cepat dengan filter metadata; pgvector membawa kemampuan ini ke PostgreSQL.",
                ),
                t(
                    "ai-chunking",
                    "Chunking Strategies",
                    "Chunking semantik dan rekursif",
                    &[
                        "Recursive splitter",
                        "Chunking semantik",
                        "Overlap antar chunk",
                    ],
                    "Chunking memecah dokumen menjadi potongan yang bisa di-retrieve; strategi semantik dan rekursif menjaga konteks tetap utuh per potongan.",
                ),
                t(
                    "ai-similarity-search",
                    "Similarity Search",
                    "Cosine, inner product, HNSW",
                    &["Cosine similarity", "Indeks HNSW", "Retrieval top-k"],
                    "Similarity search mengukur kedekatan vektor dengan cosine atau inner product; indeks HNSW membuat pencarian top-k tetap cepat pada jutaan vektor.",
                ),
                t(
                    "ai-vector-indexing",
                    "Indexing & Dimensionality Reduction",
                    "Indeks dan reduksi dimensi",
                    &["Indeks ANN", "Reduksi PCA", "Trade-off akurasi kecepatan"],
                    "Indeks ANN seperti HNSW menukar sedikit akurasi dengan kecepatan besar, dan reduksi dimensi seperti PCA memperkecil vektor tanpa kehilangan makna utama.",
                ),
            ],
        ),
        ch(
            "ai-rag-retrieval",
            6,
            "RAG Systems & Knowledge Retrieval",
            "Retrieval untuk jawaban yang grounded • Advanced",
            &[
                t(
                    "ai-rag-naive-advanced",
                    "Naive RAG vs Advanced RAG",
                    "Evolusi retrieval-augmented generation",
                    &["Pipeline RAG dasar", "Kelemahan naive RAG", "Advanced RAG"],
                    "RAG naif mengambil chunk terdekat lalu menjawab, sering gagal pada query kompleks; advanced RAG menambah rewriting, hybrid search, dan reranking.",
                ),
                t(
                    "ai-hybrid-search",
                    "Hybrid Search",
                    "Dense dan sparse BM25",
                    &[
                        "BM25 untuk sparse",
                        "Pencarian dense vektor",
                        "Fusi hasil hybrid",
                    ],
                    "Hybrid search menggabungkan skor BM25 yang kuat pada kata kunci persis dengan pencarian dense berbasis makna, lalu melebur hasilnya menjadi peringkat akhir.",
                ),
                t(
                    "ai-reranking",
                    "Reranking Models",
                    "Cohere dan BGE reranker",
                    &[
                        "Cross-encoder reranker",
                        "Rerank top-k",
                        "Presisi retrieval",
                    ],
                    "Reranker seperti cross-encoder menilai ulang pasangan query dan dokumen satu per satu, memperbaiki peringkat hasil retrieval awal secara signifikan.",
                ),
                t(
                    "ai-graphrag",
                    "GraphRAG",
                    "Knowledge graphs dan Neo4j",
                    &[
                        "Knowledge graph",
                        "Ringkasan komunitas",
                        "Retrieval multi-hop",
                    ],
                    "GraphRAG membangun knowledge graph dari dokumen dan menjawab pertanyaan multi-hop dengan ringkasan komunitas, menangkap struktur yang hilang pada RAG biasa.",
                ),
                t(
                    "ai-citation-grounding",
                    "Citation, Grounding & Provenance",
                    "Jawaban yang bisa dilacak sumbernya",
                    &["Kutipan sumber", "Grounding jawaban", "Provenance data"],
                    "Jawaban yang grounded menyertakan kutipan ke sumber aslinya dan provenance yang jelas, sehingga klaim model bisa diverifikasi pengguna dan auditor.",
                ),
                t(
                    "ai-query-rewriting",
                    "Query Rewriting & Expansion",
                    "Memperbaiki query sebelum retrieval",
                    &["HyDE", "Multi-query expansion", "Rewriting query"],
                    "Query rewriting dan expansion menulis ulang pertanyaan pengguna menjadi beberapa query yang lebih baik untuk retrieval, termasuk teknik HyDE.",
                ),
            ],
        ),
        ch(
            "ai-agents",
            7,
            "AI Agents & Orchestration",
            "Agen otonom dan orkestrasi tool • Advanced",
            &[
                t(
                    "ai-agent-frameworks",
                    "LangGraph, CrewAI & AutoGen",
                    "Framework orkestrasi agen",
                    &["State LangGraph", "Peran agen CrewAI", "Percakapan AutoGen"],
                    "LangGraph memodelkan agen sebagai graf berstate, CrewAI membagi peran antar agen, dan AutoGen mengatur percakapan antar agen otonom.",
                ),
                t(
                    "ai-agentic-patterns",
                    "Agentic Design Patterns",
                    "ReAct dan planning",
                    &["Loop ReAct", "Planning dan refleksi", "Evaluasi agen"],
                    "Pola ReAct menggabungkan penalaran dan aksi bergantian, pola planning memecah tujuan besar menjadi langkah, dan refleksi membantu agen memperbaiki diri.",
                ),
                t(
                    "ai-tool-use",
                    "Tool Use & Function Execution",
                    "Agen memakai tool",
                    &[
                        "Registrasi tool",
                        "Eksekusi tool aman",
                        "Error handling tool",
                    ],
                    "Agen yang baik memakai tool lewat registri dengan skema jelas, eksekusi yang aman, dan penanganan error agar kegagalan tool tidak merusak alur.",
                ),
                t(
                    "ai-agent-memory",
                    "Memory Management",
                    "Memori jangka pendek dan panjang",
                    &[
                        "Memori jangka pendek",
                        "Memori jangka panjang",
                        "Memori vektor",
                    ],
                    "Memori jangka pendek menyimpan konteks percakapan berjalan, memori jangka panjang di vector store mengingat fakta lintas sesi dari pengguna.",
                ),
                t(
                    "ai-mcp",
                    "Model Context Protocol (MCP)",
                    "Standar koneksi tool ke model",
                    &["Server MCP", "Klien MCP", "Resource dan tool MCP"],
                    "Model Context Protocol adalah standar terbuka yang menghubungkan model ke tool dan resource eksternal melalui server MCP yang bisa dipakai ulang.",
                ),
                t(
                    "ai-multi-agent",
                    "Multi-Agent Collaboration",
                    "Kolaborasi banyak agen",
                    &[
                        "Pola orchestrator-worker",
                        "Handoff antar agen",
                        "Koordinasi hasil agen",
                    ],
                    "Kolaborasi multi-agen membagi pekerjaan ke agen spesialis yang dikoordinasikan orchestrator, dengan handoff terstruktur antar agen.",
                ),
            ],
        ),
        ch(
            "ai-finetuning",
            8,
            "Model Fine-Tuning & Optimization",
            "Menyesuaikan dan mempercepat model • Advanced",
            &[
                t(
                    "ai-peft-lora",
                    "PEFT: LoRA & QLoRA",
                    "Fine-tuning yang efisien",
                    &[
                        "Adapter LoRA",
                        "QLoRA terkuantisasi",
                        "Parameter yang dilatih",
                    ],
                    "LoRA melatih adapter kecil di samping bobot beku, QLoRA menggabungkannya dengan kuantisasi 4-bit agar fine-tuning model besar hemat memori.",
                ),
                t(
                    "ai-alignment",
                    "Alignment (SFT, DPO, RLHF)",
                    "Menyelaraskan model dengan manusia",
                    &["Supervised fine-tuning", "DPO", "RLHF"],
                    "SFT mengajarkan format dan perilaku, DPO dan RLHF menyelaraskan model dengan preferensi manusia agar lebih membantu dan aman.",
                ),
                t(
                    "ai-quantization",
                    "Quantization",
                    "AWQ, GPTQ, GGUF",
                    &["Kuantisasi AWQ GPTQ", "Format GGUF", "Kompresi bobot model"],
                    "Kuantisasi AWQ dan GPTQ memampatkan bobot model, format GGUF membuatnya bisa berjalan lokal, dengan penurunan kualitas yang terkendali.",
                ),
                t(
                    "ai-inference-engines",
                    "Inference Engines",
                    "vLLM, TensorRT-LLM, Ollama",
                    &["Serving vLLM", "TensorRT-LLM", "Ollama lokal"],
                    "vLLM dan TensorRT-LLM melayani inferensi bervolume tinggi dengan batching kontinu, sedangkan Ollama memudahkan menjalankan model lokal untuk pengembangan.",
                ),
                t(
                    "ai-datasets-ft",
                    "Dataset Preparation & Synthetic Data",
                    "Data latih dan data sintetik",
                    &["Kurasi dataset", "Data sintetik", "Deduplikasi data"],
                    "Dataset berkualitas, deduplikasi, dan data sintetik yang terkurasi menentukan hasil fine-tuning lebih besar daripada ukuran modelnya.",
                ),
            ],
        ),
        ch(
            "ai-backend-apis",
            9,
            "AI Backend & APIs",
            "Menyajikan AI sebagai API production • Advanced",
            &[
                t(
                    "ai-backend-frameworks",
                    "FastAPI & Rust Axum",
                    "Backend untuk layanan AI",
                    &[
                        "FastAPI berbasis async",
                        "Axum untuk AI backend",
                        "Streaming response API",
                    ],
                    "FastAPI memberi API async Python yang cepat dibangun, Axum memberi backend Rust berperforma tinggi untuk jalur inferensi yang sensitif latensi.",
                ),
                t(
                    "ai-streaming",
                    "Streaming Responses",
                    "SSE dan WebSockets untuk LLM",
                    &[
                        "Streaming token",
                        "Server-Sent Events",
                        "Backpressure stream",
                    ],
                    "Streaming SSE dan WebSocket mengirim token LLM saat dihasilkan, membuat jawaban terasa instan dan memungkinkan kontrol aliran dua arah.",
                ),
                t(
                    "ai-async-queues",
                    "Async Queues & Background Tasks",
                    "Celery untuk pekerjaan berat",
                    &["Worker Celery", "Antrean job", "Retry task AI"],
                    "Pekerjaan AI yang berat, seperti generasi batch atau indexing, dijalankan antrean async dengan Celery agar request pengguna tidak menunggu lama.",
                ),
                t(
                    "ai-rate-limiting-token",
                    "Rate Limiting & Token Budgeting",
                    "Mengendalikan biaya dan abuse",
                    &[
                        "Token bucket API",
                        "Budget token per pengguna",
                        "Rate limiting LLM",
                    ],
                    "Rate limiting per pengguna dan budget token mencegah biaya LLM meledak dan melindungi layanan dari abuse oleh klien yang tidak bertanggung jawab.",
                ),
                t(
                    "ai-llm-caching",
                    "Caching LLM Responses",
                    "Redis dan GPTCache",
                    &["Semantic cache", "Invalidasi cache", "Hit rate cache"],
                    "Cache semantik seperti GPTCache di Redis memakai ulang jawaban untuk query yang mirip, memangkas biaya dan latensi tanpa mengorbankan relevansi.",
                ),
                t(
                    "ai-concurrency",
                    "Concurrent Request Handling",
                    "Melayani banyak request paralel",
                    &["Konkurensi async", "Connection pooling", "Batching request"],
                    "Konkurensi async, pooling koneksi, dan batching request memungkinkan satu layanan AI melayani banyak panggilan model secara paralel dengan efisien.",
                ),
            ],
        ),
        ch(
            "ai-evaluation-safety",
            10,
            "Evaluation, Safety & Guardrails",
            "Mengukur kualitas dan menjaga keamanan AI • Master",
            &[
                t(
                    "ai-llm-judge",
                    "LLM-as-Judge",
                    "Ragas dan TruLens",
                    &["Evaluasi otomatis LLM", "Metrik Ragas", "Tracing TruLens"],
                    "LLM-as-judge memakai model kuat untuk menilai jawaban secara otomatis; Ragas dan TruLens memberi metrik retrieval dan tracing khusus aplikasi LLM.",
                ),
                t(
                    "ai-hallucination",
                    "Hallucination Detection",
                    "Mendeteksi jawaban mengarang",
                    &[
                        "Pemeriksaan grounding",
                        "Faktualitas jawaban",
                        "Abstain saat ragu",
                    ],
                    "Halusinasi adalah klaim model yang tidak didukung sumber; deteksinya membandingkan jawaban dengan konteks dan mengajarkan model untuk abstain saat ragu.",
                ),
                t(
                    "ai-guardrails",
                    "Guardrails",
                    "NeMo dan Llama Guard",
                    &["Guard input", "Guard output", "Llama Guard"],
                    "Guardrail NeMo dan Llama Guard menyaring input dan output yang berbahaya sebelum dan sesudah model menjawab, sebagai lapisan keamanan terakhir.",
                ),
                t(
                    "ai-prompt-injection",
                    "Prompt Injection & Jailbreak Defense",
                    "Menangkal injeksi prompt",
                    &[
                        "Injeksi tidak langsung",
                        "Sanitasi input prompt",
                        "Sandbox tool",
                    ],
                    "Prompt injection menyusupkan instruksi jahat lewat input atau dokumen; pertahanannya sanitasi input, pemisahan instruksi-data, dan tool sandbox.",
                ),
                t(
                    "ai-red-teaming",
                    "Red Teaming & Safety Alignment",
                    "Uji keamanan model",
                    &[
                        "Skenario serangan",
                        "Keselarasan keamanan",
                        "Evaluasi red team",
                    ],
                    "Red teaming secara sistematis menyerang model dengan skenario jailbreak dan penyalahgunaan untuk menemukan kelemahan sebelum disalahgunakan sungguhan.",
                ),
                t(
                    "ai-bias-auditing",
                    "Bias & Toxicity Auditing",
                    "Audit bias dan toksisitas",
                    &["Metrik bias model", "Audit toksisitas", "Mitigasi bias"],
                    "Audit bias dan toksisitas mengukur bagaimana model memperlakukan kelompok berbeda secara tidak adil, lalu memandu mitigasi sebelum rilis.",
                ),
            ],
        ),
        ch(
            "ai-llmops",
            11,
            "LLMOps, Deployment & Scaling",
            "Mengoperasikan AI di production • Master",
            &[
                t(
                    "ai-containerization",
                    "Containerization",
                    "Docker dan Kubernetes untuk AI",
                    &[
                        "Image Docker model",
                        "Serving di Kubernetes",
                        "Penjadwalan GPU",
                    ],
                    "Aplikasi AI dikemas dalam image Docker dan diorkestrasi Kubernetes dengan penjadwalan GPU agar deployment konsisten dari laptop ke cluster.",
                ),
                t(
                    "ai-gpu-cloud",
                    "GPU Orchestration & Cloud",
                    "AWS, RunPod, Modal",
                    &["GPU di cloud", "Serverless GPU", "Biaya GPU"],
                    "GPU cloud di AWS, RunPod, atau Modal menyediakan komputasi akselerator elastis; pemilihan dan penghentian otomatis menentukan biaya per inferensi.",
                ),
                t(
                    "ai-llm-observability",
                    "Observability & Tracing",
                    "Langfuse, Phoenix, Arize",
                    &[
                        "Tracing panggilan LLM",
                        "Token dan latensi",
                        "Dashboard kualitas AI",
                    ],
                    "Tracing Langfuse, Phoenix, dan Arize mencatat setiap panggilan LLM beserta token, latensi, dan kualitas, membuat perilaku model bisa diaudit di production.",
                ),
                t(
                    "ai-cost-latency",
                    "Cost & Latency Optimization",
                    "Token dan latensi yang efisien",
                    &["Routing model", "Prompt caching", "Optimasi latensi LLM"],
                    "Routing ke model yang tepat per kompleksitas tugas, prompt caching, dan optimasi konteks menekan biaya token dan latensi tanpa mengorbankan kualitas.",
                ),
                t(
                    "ai-model-registries",
                    "Model Registries & CI/CD for AI",
                    "Versi model dan pipeline AI",
                    &["Registry model", "CI untuk prompt", "Rollback versi model"],
                    "Registry model menyimpan versi model dan prompt dengan CI khusus AI, sehingga perubahan bisa diuji, dibandingkan, dan di-rollback seperti kode.",
                ),
                t(
                    "ai-drift-monitoring",
                    "Continuous Monitoring & Drift",
                    "Memantau drift di production",
                    &["Data drift", "Concept drift", "Alert kualitas model"],
                    "Drift berarti distribusi data atau kualitas model berubah terhadap waktu dari data latih; monitoring kontinu mendeteksinya sebelum pengguna terdampak.",
                ),
            ],
        ),
    ],
};
pub const TRACKS: &[TrackDef] = &[WEB_TRACK, FRONTEND_TRACK, BACKEND_TRACK, AI_TRACK];

pub fn find_track(id: &str) -> Option<&'static TrackDef> {
    TRACKS.iter().find(|t| t.id == id)
}

/// Locate a topic: (track, chapter, topic).
pub fn find_topic(
    topic_id: &str,
) -> Option<(&'static TrackDef, &'static ChapterDef, &'static TopicDef)> {
    for track in TRACKS {
        for chapter in track.chapters {
            for topic in chapter.topics {
                if topic.id == topic_id {
                    return Some((track, chapter, topic));
                }
            }
        }
    }
    None
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn tracks_cover_both_mind_maps_completely() {
        assert_eq!(TRACKS.len(), 4);
        let mut topic_ids = std::collections::HashSet::new();
        for track in TRACKS {
            let expected_chapters = match track.id {
                "web" | "frontend" => 8,
                "backend" => 13,
                "ai-engineering" => 11,
                other => panic!("unexpected track {other}"),
            };
            assert_eq!(
                track.chapters.len(),
                expected_chapters,
                "track {} chapter count drifted",
                track.id
            );
            for (i, chapter) in track.chapters.iter().enumerate() {
                assert_eq!(chapter.number as usize, i + 1);
                assert!(!chapter.topics.is_empty());
                for topic in chapter.topics {
                    assert!(topic_ids.insert(topic.id), "duplicate topic {}", topic.id);
                    assert!(!topic.brief.is_empty(), "topic {} needs a brief", topic.id);
                    assert!(!topic.points.is_empty(), "topic {} needs points", topic.id);
                    assert!(!topic.title.is_empty());
                }
            }
        }
        // Web 42 + Frontend 40 + Backend 76 + AI Engineering 60 topics.
        assert_eq!(topic_ids.len(), 218);
    }
}
