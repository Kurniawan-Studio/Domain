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

pub const TRACKS: &[TrackDef] = &[WEB_TRACK, FRONTEND_TRACK];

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
        assert_eq!(TRACKS.len(), 2);
        let mut topic_ids = std::collections::HashSet::new();
        for track in TRACKS {
            assert_eq!(
                track.chapters.len(),
                8,
                "track {} must have 8 chapters",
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
        // Web map: 42 topics. Frontend map: 40 topics.
        assert_eq!(topic_ids.len(), 82);
    }
}
