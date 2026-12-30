using System.Collections.Immutable;

namespace Domain.Api.Models;

public sealed record TopicDef(
    string Id,
    string Title,
    string Detail,
    ImmutableArray<string> Points,
    string Brief
);

public sealed record ChapterDef(
    string Id,
    byte Number,
    string Title,
    string Subtitle,
    ImmutableArray<TopicDef> Topics
);

public sealed record TrackDef(
    string Id,
    string Title,
    string Subtitle,
    ImmutableArray<ChapterDef> Chapters
);

public sealed record ConceptDef(
    ConceptDto Concept,
    string Question,
    ImmutableArray<string> Keywords
);

public static class Catalog
{
    private static readonly ImmutableArray<ConceptDef> _concepts = BuildConcepts();
    private static readonly ImmutableArray<TrackDef> _tracks = BuildTracks();

    public static IReadOnlyList<ConceptDef> Concepts => _concepts;
    public static IReadOnlyList<TrackDef> Tracks => _tracks;

    public static ConceptDef? FindConcept(string id) => _concepts.FirstOrDefault(c => c.Concept.Id == id);
    public static TrackDef? FindTrack(string id) => _tracks.FirstOrDefault(t => t.Id == id);

    public static (TrackDef Track, ChapterDef Chapter, TopicDef Topic)? FindTopic(string topicId)
    {
        foreach (var track in _tracks)
        {
            foreach (var chapter in track.Chapters)
            {
                var topic = chapter.Topics.FirstOrDefault(t => t.Id == topicId);
                if (topic.Id != null)
                    return (track, chapter, topic);
            }
        }
        return null;
    }

    private static ImmutableArray<ConceptDef> BuildConcepts() => ImmutableArray.Create(
        new ConceptDef(
            new ConceptDto("internet-http", "Cara Kerja Internet & HTTP",
                "Menjelaskan alur request-response, peran DNS, dan perbedaan HTTP vs HTTPS.",
                Array.Empty<string>(), "web", "web-fund-browser"),
            "Jelaskan dengan kata-katamu sendiri bagaimana browser meminta halaman web ke server: apa peran DNS, apa itu request/response HTTP, dan mengapa HTTPS lebih aman?",
            ImmutableArray.Create("dns", "request", "response", "http", "https", "server", "browser")
        ),
        new ConceptDef(
            new ConceptDto("html-semantic", "Struktur HTML Semantik",
                "Menyusun halaman dengan tag semantik (header, nav, main, footer) dan form yang aksesibel.",
                new[] { "internet-http" }, "web", "web-fund-html"),
            "Mengapa memakai tag semantik seperti <main> dan <nav> lebih baik daripada hanya <div>? Sebutkan juga peran atribut alt dan label pada form.",
            ImmutableArray.Create("semantik", "main", "nav", "div", "alt", "label", "aksesibel")
        ),
        new ConceptDef(
            new ConceptDto("css-layout", "CSS Layout & Responsive Design",
                "Mengatur layout dengan flexbox/grid dan membuat tampilan responsif untuk HP dan desktop.",
                new[] { "html-semantic" }, "web", "web-fund-css"),
            "Apa perbedaan flexbox dan grid? Bagaimana media query membuat layout menyesuaikan ukuran layar?",
            ImmutableArray.Create("flexbox", "grid", "media query", "responsif", "layout", "layar")
        ),
        new ConceptDef(
            new ConceptDto("js-dom", "JavaScript & DOM",
                "Memilih elemen DOM, menangani event, dan mengubah halaman secara aman dari JavaScript.",
                new[] { "css-layout" }, "web", "web-fund-js"),
            "Bagaimana cara JavaScript menanggapi klik pengguna? Jelaskan peran addEventListener dan mengapa textContent lebih aman daripada innerHTML untuk teks pengguna.",
            ImmutableArray.Create("dom", "event", "addeventlistener", "klik", "textcontent", "innerhtml")
        ),
        new ConceptDef(
            new ConceptDto("js-async", "Async JavaScript (Promise & fetch)",
                "Memahami Promise, async/await, dan cara mengambil data JSON dari API tanpa memblokir halaman.",
                new[] { "js-dom" }, "web", "web-fund-js"),
            "Apa itu Promise? Bagaimana async/await dan fetch bekerja untuk mengambil JSON dari server, dan apa yang terjadi bila jaringan gagal?",
            ImmutableArray.Create("promise", "async", "await", "fetch", "json", "error")
        ),
        new ConceptDef(
            new ConceptDto("http-api", "HTTP API & JSON",
                "Merancang endpoint REST sederhana: method, status code, dan struktur JSON yang konsisten.",
                new[] { "js-async" }, "web", "web-be-api"),
            "Sebutkan fungsi GET, POST, PUT, dan DELETE, contoh status code sukses dan error, dan mengapa response API sebaiknya JSON yang konsisten?",
            ImmutableArray.Create("get", "post", "put", "delete", "status", "json", "rest")
        ),
        new ConceptDef(
            new ConceptDto("sql-basics", "SQL Dasar & Model Data",
                "Menulis query SELECT/INSERT sederhana dan memahami tabel, relasi, dan kunci utama.",
                new[] { "http-api" }, "web", "web-db-sql"),
            "Apa itu tabel dan primary key dalam database relasional? Tuliskan contoh query SELECT dengan WHERE dan jelaskan mengapa parameterized query mencegah SQL injection.",
            ImmutableArray.Create("tabel", "primary key", "select", "where", "relasi", "parameterized", "injection")
        ),
        new ConceptDef(
            new ConceptDto("git-ship", "Git & Deployment Dasar",
                "Menggunakan Git untuk menyimpan perubahan dan memahami alur deploy dari push ke production.",
                new[] { "sql-basics" }, "web", "web-ops-cicd"),
            "Jelaskan alur commit, push, dan deploy. Mengapa perubahan sebaiknya diuji dulu sebelum dirilis ke pengguna?",
            ImmutableArray.Create("git", "commit", "push", "deploy", "uji", "production")
        ),
        // Frontend track concepts
        new ConceptDef(
            new ConceptDto("fe-browser-core", "Browser & Critical Rendering Path",
                "Menjelaskan bagaimana browser mengubah HTML/CSS menjadi halaman yang terlihat (DOM, CSSOM, render).",
                Array.Empty<string>(), "frontend", "fe-core-browser"),
            "Jelaskan critical rendering path: bagaimana HTML dan CSS diproses browser menjadi DOM/CSSOM lalu tampil di layar? Mengapa CSS yang lambat bisa menunda tampilan?",
            ImmutableArray.Create("dom", "cssom", "render", "parse", "layout", "paint")
        ),
        new ConceptDef(
            new ConceptDto("fe-html-seo", "HTML Semantik & SEO untuk Frontend",
                "Menyusun struktur semantik dengan meta yang benar agar halaman terbaca mesin pencari dan pembaca layar.",
                new[] { "fe-browser-core" }, "frontend", "fe-core-html"),
            "Mengapa struktur HTML semantik dan meta tag penting untuk SEO dan aksesibilitas? Beri contoh struktur halaman yang baik.",
            ImmutableArray.Create("semantik", "seo", "meta", "struktur", "aksesibilitas")
        ),
        new ConceptDef(
            new ConceptDto("fe-css-anim", "CSS Layout, Animasi & Responsif",
                "Mengatur layout modern dengan transisi dan animasi yang halus di semua ukuran layar.",
                new[] { "fe-html-seo" }, "frontend", "fe-core-css"),
            "Apa perbedaan animasi keyframes dan transitions di CSS? Kapan memakai masing-masing dan bagaimana menjaga performa animasi?",
            ImmutableArray.Create("grid", "flexbox", "transisi", "keyframes", "animasi", "responsif")
        ),
        new ConceptDef(
            new ConceptDto("fe-js-eventloop", "JavaScript Event Loop & Async",
                "Memahami event loop, Promise, dan closure yang menjadi fondasi JavaScript modern.",
                new[] { "fe-css-anim" }, "frontend", "fe-core-js"),
            "Jelaskan cara kerja event loop: mengapa callback dan Promise asynchronous tidak memblokir halaman? Apa peran closure di dalamnya?",
            ImmutableArray.Create("event loop", "promise", "async", "callback", "closure", "dom")
        ),
        new ConceptDef(
            new ConceptDto("fe-ts-types", "TypeScript: Generics & Type Safety",
                "Memakai generics dan utility types agar komponen dan fungsi aman secara tipe.",
                new[] { "fe-js-eventloop" }, "frontend", "fe-core-ts"),
            "Apa itu generics di TypeScript dan mengapa penting? Beri contoh kapan utility types seperti Partial atau Record membuat kode lebih aman.",
            ImmutableArray.Create("generics", "interface", "type", "utility", "partial", "aman")
        ),
        new ConceptDef(
            new ConceptDto("fe-a11y-wcag", "Aksesibilitas WCAG untuk Frontend",
                "Menerapkan standar WCAG, ARIA, dan navigasi keyboard pada antarmuka.",
                new[] { "fe-ts-types" }, "frontend", "fe-a11y-wcag"),
            "Mengapa aksesibilitas penting di frontend? Jelaskan peran ARIA, fokus keyboard, dan standar WCAG dengan contoh nyata.",
            ImmutableArray.Create("wcag", "aria", "keyboard", "fokus", "screen reader", "kontras")
        ),
        new ConceptDef(
            new ConceptDto("fe-perf-vitals", "Core Web Vitals & Optimasi Performa",
                "Mengukur dan memperbaiki LCP, INP, dan CLS dengan lazy loading dan optimasi aset.",
                new[] { "fe-a11y-wcag" }, "frontend", "fe-perf-vitals"),
            "Apa itu LCP, INP, dan CLS pada Core Web Vitals? Sebutkan cara praktis memperbaiki masing-masing metrik.",
            ImmutableArray.Create("lcp", "inp", "cls", "vitals", "lazy", "optimasi")
        )
    );

    private static ImmutableArray<TrackDef> BuildTracks() => ImmutableArray.Create(
        new TrackDef("web", "Web Developer Mastery", "Peta lengkap dari dasar hingga arsitek sistem", BuildWebChapters()),
        new TrackDef("frontend", "Frontend Developer Mastery", "Peta lengkap dari dasar hingga arsitek frontend", BuildFrontendChapters())
    );

    private static ImmutableArray<ChapterDef> BuildWebChapters() => ImmutableArray.Create(
        new ChapterDef("web-fundamental", 1, "Dasar & Fundamental", "Pondasi semua jalur web", ImmutableArray.Create(
            new TopicDef("web-fund-browser", "Cara Kerja Browser & HTTP/DNS", "Rendering Engine, Protokol",
                ImmutableArray.Create("Rendering engine", "DOM & CSSOM", "Protokol HTTP/DNS"),
                "Browser mengurai HTML menjadi DOM, CSS menjadi CSSOM, lalu menggabungkannya menjadi halaman; HTTP dan DNS adalah jalur datanya dari server ke layar."),
            new TopicDef("web-fund-html", "HTML5 Semantik", "Elemen Semantik, SEO & Struktur",
                ImmutableArray.Create("Elemen semantik", "SEO & struktur dokumen"),
                "HTML memberi struktur dan makna pada halaman; tag semantik membantu browser, mesin pencari, dan pembaca layar memahami peran tiap bagian."),
            new TopicDef("web-fund-css", "CSS3 Grid & Flexbox", "Responsive Design, CSS Variables",
                ImmutableArray.Create("Grid & Flexbox", "Responsive design", "CSS variables"),
                "Flexbox menata satu dimensi, Grid menata dua dimensi; keduanya memakai nilai responsif agar layout menyesuaikan lebar layar."),
            new TopicDef("web-fund-js", "JavaScript ES6+ & Event Loop", "Async/Await, Promises, DOM",
                ImmutableArray.Create("Async/await", "Promises", "DOM", "Event loop"),
                "JavaScript modern memakai modul, arrow function, dan Promise; event loop mengatur pekerjaan sinkron dan antrian callback agar halaman tetap responsif."),
            new TopicDef("web-fund-ts", "TypeScript", "Static Typing, Interfaces, Generics",
                ImmutableArray.Create("Static typing", "Interfaces", "Generics"),
                "TypeScript menambahkan tipe statis di atas JavaScript sehingga error tipe tertangkap sebelum runtime dan kode lebih mudah dipelihara."),
            new TopicDef("web-fund-git", "Git & GitHub", "Version Control, Branching, Pull Requests",
                ImmutableArray.Create("Version control", "Branching", "Pull requests"),
                "Git menyimpan riwayat perubahan per commit; branch dan pull request membuat kolaborasi aman sebelum kode masuk ke production.")
        )),
        new ChapterDef("web-frontend-lanjut", 2, "Frontend Lanjut", "Membangun antarmuka modern berperforma", ImmutableArray.Create(
            new TopicDef("web-fe-react", "React & Next.js (SSR/RSC)", "Server Components, App Router",
                ImmutableArray.Create("Server Components", "App Router"),
                "React membangun UI dari komponen; Next.js menambah rendering server (SSR/RSC) dan routing berbasis file untuk aplikasi production."),
            new TopicDef("web-fe-tailwind", "Tailwind CSS", "Utility-First, CSS Modules",
                ImmutableArray.Create("Utility-first", "CSS modules"),
                "Tailwind menyediakan kelas utilitas kecil yang disusun langsung di markup, sehingga styling cepat tanpa berpindah file CSS."),
            new TopicDef("web-fe-a11y", "Aksesibilitas (WCAG)", "A11y, ARIA, Keyboard Nav",
                ImmutableArray.Create("A11y", "ARIA", "Keyboard navigation"),
                "Aksesibilitas memastikan semua pengguna bisa memakai web: fokus keyboard jelas, nama aksesibel, dan kontras yang cukup."),
            new TopicDef("web-fe-state", "State Management", "Zustand, Redux Toolkit, Context API",
                ImmutableArray.Create("Zustand", "Redux Toolkit", "Context API"),
                "State management memusatkan data UI yang berubah; pilih alat sesuai kompleksitas, dari Context API sampai Zustand atau Redux Toolkit."),
            new TopicDef("web-fe-vitals", "Core Web Vitals & Optimasi", "LCP, INP, CLS, Lazy Loading",
                ImmutableArray.Create("LCP, INP, CLS", "Lazy loading"),
                "Core Web Vitals mengukur pengalaman nyata pengguna: kecepatan muat (LCP), interaktivitas (INP), dan stabilitas layout (CLS)."),
            new TopicDef("web-fe-pwa", "PWA & WebAssembly", "Service Workers, Offline, Wasm",
                ImmutableArray.Create("Service workers", "Offline", "WebAssembly"),
                "PWA memakai service worker dan manifest agar web bisa offline dan terpasang; WebAssembly menjalankan kode berperforma tinggi di browser.")
        )),
        new ChapterDef("web-backend", 3, "Backend Engineering", "Logika server, API, dan data", ImmutableArray.Create(
            new TopicDef("web-be-runtime", "Node.js / Rust / Go", "Runtimes & Bahasa",
                ImmutableArray.Create("Runtimes & bahasa", "Model konkurensi"),
                "Runtime memilih bahasa dan model konkurensi aplikasi server; Node.js, Rust, dan Go punya kekuatan berbeda untuk beban kerja tertentu."),
            new TopicDef("web-be-api", "REST API, GraphQL & gRPC", "Arsitektur API, Query, Schema",
                ImmutableArray.Create("Arsitektur API", "Query", "Schema"),
                "REST memakai resource dan HTTP method standar; GraphQL memberi query fleksibel; gRPC efisien untuk komunikasi antar-service."),
            new TopicDef("web-be-auth", "Autentikasi (OAuth2, JWT, Session)", "RBAC, Token Management",
                ImmutableArray.Create("OAuth2, JWT, session", "RBAC", "Token management"),
                "Autentikasi membuktikan identitas (OAuth2, JWT, session) sedangkan otorisasi/RBAC mengatur izin akses per peran."),
            new TopicDef("web-be-realtime", "WebSockets & Real-Time", "SSE, Event-Driven, Socket.io",
                ImmutableArray.Create("SSE", "Event-driven", "Socket.io"),
                "WebSocket membuka koneksi dua arah persisten; SSE cocok untuk push satu arah dan message queue memisahkan pengirim dari pemroses."),
            new TopicDef("web-be-micro", "Microservices & Message Queue", "RabbitMQ, Kafka, gRPC",
                ImmutableArray.Create("RabbitMQ", "Kafka", "gRPC"),
                "Microservices memecah sistem menjadi layanan kecil yang deploy mandiri; message queue menjaga alur tetap tahan ketika satu layanan lambat.")
        )),
        new ChapterDef("web-database", 4, "Database & Storage", "Menyimpan data dengan aman dan cepat", ImmutableArray.Create(
            new TopicDef("web-db-sql", "SQL (PostgreSQL, MySQL)", "Relational, Schema, Complex Joins",
                ImmutableArray.Create("Relational", "Schema", "Complex joins"),
                "Database relasional menyimpan data dalam tabel terstruktur dengan relasi; SQL memakai join kompleks untuk menggabungkan data antar-tabel."),
            new TopicDef("web-db-nosql", "NoSQL (MongoDB)", "Document Store, Key-Value",
                ImmutableArray.Create("Document store", "Key-value"),
                "NoSQL menyimpan dokumen atau key-value tanpa skema kaku, cocok untuk data fleksibel dan skala tulis besar."),
            new TopicDef("web-db-cache", "Caching (Redis)", "In-Memory, Cache Invalidation",
                ImmutableArray.Create("In-memory", "Cache invalidation"),
                "Redis menyimpan data di memori sebagai cache; tantangannya adalah invalidasi agar data lama tidak terus disajikan."),
            new TopicDef("web-db-orm", "ORM (Prisma, Drizzle)", "Migration, Query Builders",
                ImmutableArray.Create("Migration", "Query builders"),
                "ORM memetakan tabel menjadi objek di kode; migration mencatat perubahan skema agar database berevolusi secara terkontrol."),
            new TopicDef("web-db-scale", "Indexing, Sharding & Replikasi", "Scaling, Partitioning",
                ImmutableArray.Create("Scaling", "Partitioning"),
                "Index mempercepat pencarian; sharding membagi data ke banyak node dan replikasi menjaga ketersediaan saat satu node mati.")
        )),
        new ChapterDef("web-devops", 5, "DevOps & Infrastruktur", "Merilis dan mengoperasikan sistem", ImmutableArray.Create(
            new TopicDef("web-ops-linux", "Linux & Bash Scripting", "CLI, SSH, Shell Automation",
                ImmutableArray.Create("CLI", "SSH", "Shell automation"),
                "Linux dan shell adalah fondasi server: SSH untuk akses aman jarak jauh dan scripting untuk otomasi tugas berulang."),
            new TopicDef("web-ops-docker", "Docker & Kubernetes", "Containerization, K8s Pods",
                ImmutableArray.Create("Containerization", "K8s pods"),
                "Docker membungkus aplikasi dan dependensinya dalam container yang konsisten; Kubernetes mengorkestrasi container dalam skala besar."),
            new TopicDef("web-ops-cicd", "CI/CD (GitHub Actions)", "Automated Test & Deployment",
                ImmutableArray.Create("Automated test", "Deployment"),
                "CI/CD menjalankan build, test, dan deploy otomatis setiap perubahan, sehingga rilis lebih cepat dan lebih aman."),
            new TopicDef("web-ops-cloud", "Cloud (AWS, Cloudflare, Vercel)", "EC2, S3, Edge Hosting",
                ImmutableArray.Create("EC2, S3", "Edge hosting"),
                "Cloud menyediakan komputasi dan storage on-demand (EC2, S3) serta edge hosting agar aplikasi dekat dengan pengguna."),
            new TopicDef("web-ops-nginx", "Nginx & Reverse Proxy", "Load Balancer, SSL Offloading",
                ImmutableArray.Create("Load balancer", "SSL offloading"),
                "Reverse proxy meneruskan request ke server backend, menyeimbangkan beban, dan menangani terminasi SSL di satu titik."),
            new TopicDef("web-ops-observe", "Monitoring & Logging", "Grafana, Prometheus, Sentry",
                ImmutableArray.Create("Grafana", "Prometheus", "Sentry"),
                "Monitoring dengan metrik dan log (Prometheus, Grafana, Sentry) membuat masalah terdeteksi sebelum pengguna melapor.")
        )),
        new ChapterDef("web-security", 6, "Keamanan & Testing", "Melindungi dan membuktikan kualitas", ImmutableArray.Create(
            new TopicDef("web-sec-owasp", "OWASP Top 10", "Kerentanan Web Utama",
                ImmutableArray.Create("Kerentanan web utama"),
                "OWASP Top 10 merangkum kerentanan web paling kritis yang wajib dicegah di setiap aplikasi production."),
            new TopicDef("web-sec-prevent", "Pencegahan XSS, CSRF, SQLi", "Input Sanitization, CSRF Tokens",
                ImmutableArray.Create("Input sanitization", "CSRF tokens"),
                "Sanitasi input dan token CSRF mencegah browser pengguna dipakai menyerang aplikasi dan pengguna lain."),
            new TopicDef("web-sec-tls", "SSL/TLS & CORS", "Enkripsi, Origin Policies",
                ImmutableArray.Create("Enkripsi", "Origin policies"),
                "TLS mengenkripsi lalu lintas antara browser dan server; CORS mengatur origin mana yang boleh mengakses API."),
            new TopicDef("web-sec-unit", "Unit & Integration Test (Vitest)", "Jest, Component Testing",
                ImmutableArray.Create("Jest", "Component testing"),
                "Unit dan integration test memverifikasi fungsi kecil dan gabungannya secara otomatis sebelum perubahan dirilis."),
            new TopicDef("web-sec-e2e", "E2E Testing (Playwright)", "Cypress, Browser Automation",
                ImmutableArray.Create("Cypress", "Browser automation"),
                "E2E testing memainkan alur pengguna nyata di browser untuk menangkap kerusakan antar-fitur secara menyeluruh.")
        )),
        new ChapterDef("web-architecture", 7, "Arsitektur & System Design", "Merancang sistem yang tumbuh", ImmutableArray.Create(
            new TopicDef("web-arch-distributed", "Distributed Systems", "Horizontal Scaling, Microservices",
                ImmutableArray.Create("Horizontal scaling", "Microservices"),
                "Sistem terdistribusi membagi beban ke banyak mesin; konsistensi dan kegagalan jaringan menjadi perhatian utama desainnya."),
            new TopicDef("web-arch-lb", "Load Balancing & CDN", "Nginx, Cloudflare, Anycast",
                ImmutableArray.Create("Nginx", "Cloudflare", "Anycast"),
                "Load balancer membagi request ke banyak server; CDN menyajikan konten statis dari lokasi terdekat pengguna."),
            new TopicDef("web-arch-caching", "Strategi Caching", "Edge, Redis, Cache Invalidation",
                ImmutableArray.Create("Edge", "Redis", "Cache invalidation"),
                "Caching di edge, aplikasi, dan database memotong latensi; strategi invalidasi menentukan seberapa segar datanya."),
            new TopicDef("web-arch-ha", "High Availability & Scaling", "Failover, Redundancy, Sharding",
                ImmutableArray.Create("Failover", "Redundancy", "Sharding"),
                "High availability dicapai dengan redundansi dan failover otomatis agar layanan tetap hidup saat komponen gagal."),
            new TopicDef("web-arch-event", "Event-Driven Architecture", "Pub/Sub, Message Brokers",
                ImmutableArray.Create("Pub/Sub", "Message brokers"),
                "Event-driven architecture bereaksi pada peristiwa lewat pub/sub dan message broker, membuat sistem longgar dan mudah diskalakan.")
        )),
        new ChapterDef("web-ai", 8, "AI & Web Modern", "Aplikasi web generasi terbaru", ImmutableArray.Create(
            new TopicDef("web-ai-llm", "Integrasi LLM API", "OpenAI, Anthropic, API Call",
                ImmutableArray.Create("OpenAI, Anthropic", "API call"),
                "Integrasi LLM API berarti memanggil model bahasa dari server atau browser dengan prompt, kunci API, dan penanganan error yang aman."),
            new TopicDef("web-ai-rag", "RAG & Vector Database", "Pinecone, pgvector, Embeddings",
                ImmutableArray.Create("Pinecone, pgvector", "Embeddings"),
                "RAG mengambil dokumen relevan dari vector database lalu menyertakannya ke prompt agar jawaban AI berpijak pada sumber nyata."),
            new TopicDef("web-ai-agents", "AI Agents & Streaming UI", "Vercel AI SDK, Real-Time Tokens",
                ImmutableArray.Create("Vercel AI SDK", "Real-time tokens"),
                "AI agents memanggil alat dan mengambil keputusan multi-langkah; streaming UI menampilkan token jawaban secara real-time."),
            new TopicDef("web-ai-edge", "Edge Computing & Serverless", "Edge Functions, Cloudflare Workers",
                ImmutableArray.Create("Edge functions", "Cloudflare Workers"),
                "Edge computing menjalankan kode dekat pengguna di jaringan CDN; serverless menghilangkan pengelolaan server sama sekali.")
        ))
    );

    private static ImmutableArray<ChapterDef> BuildFrontendChapters() => ImmutableArray.Create(
        new ChapterDef("fe-core", 1, "Dasar & Web Core", "Fondasi browser dan web", ImmutableArray.Create(
            new TopicDef("fe-core-browser", "Cara Kerja Browser & DOM/CSSOM", "Critical Rendering Path, V8",
                ImmutableArray.Create("Critical rendering path", "V8"),
                "Critical rendering path menjelaskan kapan browser menggambar DOM/CSSOM; memahami V8 membantu menghindari pekerjaan berat saat render."),
            new TopicDef("fe-core-html", "HTML5 Semantik & SEO", "Struktur Semantik, Meta Tags, Accessibility",
                ImmutableArray.Create("Struktur semantik", "Meta tags", "Accessibility"),
                "HTML semantik dan meta tag memberi struktur, membantu SEO, dan membuat konten terbaca oleh semua pengguna termasuk pembaca layar."),
            new TopicDef("fe-core-css", "CSS3 Grid, Flexbox & Animasi", "Layout, Keyframes, Transitions",
                ImmutableArray.Create("Layout", "Keyframes", "Transitions"),
                "Grid dan Flexbox mengatur layout; animasi dan transisi CSS memberi umpan balik visual tanpa membebani JavaScript."),
            new TopicDef("fe-core-js", "JavaScript ES6+ & Event Loop", "Async/Await, DOM, Promises, Closures",
                ImmutableArray.Create("Async/await", "DOM", "Promises", "Closures"),
                "Event loop, Promise, dan closure adalah fondasi JavaScript modern yang membuat kode async dan DOM tetap masuk akal."),
            new TopicDef("fe-core-ts", "TypeScript", "Generics, Utility Types, Type Safety",
                ImmutableArray.Create("Generics", "Utility types", "Type safety"),
                "Generics dan utility types membuat tipe TypeScript fleksibel namun tetap aman untuk komponen dan fungsi yang dipakai ulang.")
        )),
        new ChapterDef("fe-styling", 2, "Styling & Design System", "Konsistensi visual yang sistematis", ImmutableArray.Create(
            new TopicDef("fe-style-tailwind", "Tailwind CSS & CSS Variables", "Utility-First, Custom Properties",
                ImmutableArray.Create("Utility-first", "Custom properties"),
                "Tailwind utility-first dan CSS variables membuat tema konsisten dan mudah diganti dari satu sumber token."),
            new TopicDef("fe-style-responsive", "Responsive & Fluid Typography", "Media Queries, Clamp, Breakpoints",
                ImmutableArray.Create("Media queries", "Clamp", "Breakpoints"),
                "Media query, clamp, dan breakpoint membuat tipografi dan layout mengalir mulus dari layar HP sampai desktop."),
            new TopicDef("fe-style-tokens", "Design Tokens & Component Library", "Figma Hand-off, Theme Tokens",
                ImmutableArray.Create("Figma hand-off", "Theme tokens"),
                "Design tokens adalah variabel bernama untuk warna, spasi, dan tipografi yang menjadi jembatan antara Figma dan kode."),
            new TopicDef("fe-style-headless", "Radix UI / Shadcn / Headless UI", "Unstyled & Accessible Components",
                ImmutableArray.Create("Unstyled components", "Accessible components"),
                "Komponen headless seperti Radix menyediakan perilaku aksesibel tanpa gaya, sehingga tim bebas mendesain tampilan."),
            new TopicDef("fe-style-motion", "Micro-Interactions & Motion", "Framer Motion, CSS Transitions",
                ImmutableArray.Create("Framer Motion", "CSS transitions"),
                "Micro-interaction dan motion terarah memberi rasa responsif; Framer Motion dan transisi CSS dipakai sesuai kompleksitasnya.")
        )),
        new ChapterDef("fe-framework", 3, "Framework & Arsitektur", "Membangun aplikasi berskala", ImmutableArray.Create(
            new TopicDef("fe-fw-react", "React & Next.js (SSR, SSG, RSC)", "Server Components, App Router",
                ImmutableArray.Create("Server Components", "App Router"),
                "React dan Next.js menawarkan SSR, SSG, dan RSC: pilih strategi render per halaman agar cepat dan SEO-friendly."),
            new TopicDef("fe-fw-state", "State Management", "Zustand, Redux, Signals, Context API",
                ImmutableArray.Create("Zustand, Redux, Signals", "Context API"),
                "State global seperti Zustand, Redux, Signals, atau Context dipilih berdasarkan seberapa sering data berubah dan dibagikan."),
            new TopicDef("fe-fw-data", "Data Fetching", "TanStack Query, SWR, Mutations",
                ImmutableArray.Create("TanStack Query, SWR", "Mutations"),
                "Data fetching modern memisahkan cache server dari UI dengan library seperti TanStack Query atau SWR, termasuk mutations."),
            new TopicDef("fe-fw-routing", "Routing, Caching & Revalidation", "Nested Routes, ISR, Cache Tagging",
                ImmutableArray.Create("Nested routes", "ISR", "Cache tagging"),
                "Routing bersarang, ISR, dan cache tagging membuat halaman cepat sekaligus segar tanpa render ulang menyeluruh."),
            new TopicDef("fe-fw-micro", "Micro-Frontends & Monorepo", "Module Federation, Turborepo, Nx",
                ImmutableArray.Create("Module Federation", "Turborepo, Nx"),
                "Micro-frontends dan monorepo memungkinkan banyak tim membangun bagian UI berbeda dalam satu aplikasi yang kohesif.")
        )),
        new ChapterDef("fe-performance", 4, "Performa & Optimasi", "Cepat diukur, bukan dirasa", ImmutableArray.Create(
            new TopicDef("fe-perf-vitals", "Core Web Vitals (LCP, INP, CLS)", "User-Centric Metrics, Performance Budget",
                ImmutableArray.Create("User-centric metrics", "Performance budget"),
                "Core Web Vitals (LCP, INP, CLS) adalah metrik pengalaman pengguna yang diprioritaskan mesin pencari dan browser."),
            new TopicDef("fe-perf-split", "Code Splitting & Lazy Loading", "Dynamic Imports, Suspense",
                ImmutableArray.Create("Dynamic imports", "Suspense"),
                "Code splitting dan lazy loading memuat JavaScript hanya saat dibutuhkan, mempercepat muatan awal."),
            new TopicDef("fe-perf-bundle", "Bundle Size & Tree Shaking", "Webpack, Vite, Rollup Analyzer",
                ImmutableArray.Create("Webpack, Vite", "Rollup Analyzer"),
                "Tree shaking membuang kode tak terpakai; analyzer membantu menemukan dependensi besar yang membengkakkan bundle."),
            new TopicDef("fe-perf-memory", "Memory Leaks & Rendering Cycles", "Profiling, Virtualization, Re-renders",
                ImmutableArray.Create("Profiling", "Virtualization", "Re-renders"),
                "Profiling menemukan memory leak dan re-render berlebihan; virtualisasi membuat daftar raksasa tetap mulus."),
            new TopicDef("fe-perf-assets", "Image, Font & Asset Optimization", "Next/Image, WebP, Font Preloading",
                ImmutableArray.Create("Next/Image, WebP", "Font preloading"),
                "Optimasi gambar, font preload, dan format modern seperti WebP secara langsung memperbaiki kecepatan halaman.")
        )),
        new ChapterDef("fe-accessibility", 5, "Aksesibilitas & UX", "Untuk semua pengguna, semua perangkat", ImmutableArray.Create(
            new TopicDef("fe-a11y-wcag", "Standar WCAG & A11y Audit", "A, AA, AAA Compliance, Lighthouse",
                ImmutableArray.Create("A, AA, AAA compliance", "Lighthouse"),
                "WCAG menetapkan level A, AA, AAA; audit dengan Lighthouse membantu memastikan kepatuhan dan kenyamanan pengguna."),
            new TopicDef("fe-a11y-aria", "ARIA Roles & Semantic Markup", "Screen Readers, Accessible Names",
                ImmutableArray.Create("Screen readers", "Accessible names"),
                "ARIA roles dan markup semantik memberi nama aksesibel bagi screen reader ketika elemen visual tidak cukup jelas."),
            new TopicDef("fe-a11y-keyboard", "Keyboard Navigation & Focus Trap", "Focus Management, Modals",
                ImmutableArray.Create("Focus management", "Modals"),
                "Navigasi keyboard dan focus trap memastikan modal dan menu bisa dipakai penuh tanpa mouse."),
            new TopicDef("fe-a11y-i18n", "Internationalization (i18n & RTL)", "Localization, RTL Layouts",
                ImmutableArray.Create("Localization", "RTL layouts"),
                "Internasionalisasi memisahkan teks dari kode; layout RTL menyesuaikan arah baca untuk bahasa kanan-ke-kiri."),
            new TopicDef("fe-a11y-compat", "Cross-Browser Compatibility", "Polyfills, Feature Detection",
                ImmutableArray.Create("Polyfills", "Feature detection"),
                "Feature detection dan polyfill selektif memastikan pengalaman konsisten di berbagai browser tanpa memuat kode berlebih.")
        )),
        new ChapterDef("fe-testing", 6, "Testing & Kualitas Kode", "Bukti kode bekerja", ImmutableArray.Create(
            new TopicDef("fe-test-unit", "Unit & Component Test (Vitest, RTL)", "React Testing Library, Mocking",
                ImmutableArray.Create("React Testing Library", "Mocking"),
                "Unit dan component test dengan Vitest dan React Testing Library menangkap regresi kecil sebelum pengguna menemukannya."),
            new TopicDef("fe-test-e2e", "E2E Testing (Playwright, Cypress)", "User Flows, Cross-Browser E2E",
                ImmutableArray.Create("User flows", "Cross-browser E2E"),
                "E2E testing dengan Playwright atau Cypress memainkan alur pengguna lintas browser untuk memvalidasi fitur utuh."),
            new TopicDef("fe-test-visual", "Visual Regression & Storybook", "Snapshot Testing, Isolated UI",
                ImmutableArray.Create("Snapshot testing", "Isolated UI"),
                "Visual regression dan Storybook mendokumentasikan komponen terisolasi dan mendeteksi perubahan tampilan tak disengaja."),
            new TopicDef("fe-test-quality", "ESLint, Prettier & Git Hooks", "Husky, Lint-Staged, Code Standards",
                ImmutableArray.Create("Husky, Lint-Staged", "Code standards"),
                "ESLint, Prettier, dan git hooks menjaga gaya dan aturan kode tetap konsisten otomatis sebelum commit masuk."),
            new TopicDef("fe-test-cicd", "CI/CD & Automated Preview", "Vercel/GitHub Actions Previews",
                ImmutableArray.Create("Vercel/GitHub Actions previews"),
                "CI/CD menjalankan test otomatis dan membuat preview deployment untuk setiap perubahan sebelum merge.")
        )),
        new ChapterDef("fe-security", 7, "Keamanan Frontend", "Antarmuka yang tidak bisa dieksploitasi", ImmutableArray.Create(
            new TopicDef("fe-sec-xss", "Pencegahan XSS & DOM Sanitization", "DOMPurify, Escaping, Contexts",
                ImmutableArray.Create("DOMPurify", "Escaping", "Contexts"),
                "Sanitasi DOM dan escaping sesuai konteks mencegah XSS, saat data pengguna tidak pernah dipercaya mentah-mentah."),
            new TopicDef("fe-sec-csrf", "CSRF, CORS & SameSite Cookies", "Secure Cookies, Origin Policies",
                ImmutableArray.Create("Secure cookies", "Origin policies"),
                "Cookie SameSite, token CSRF, dan kebijakan origin mencegah situs lain menembak request atas nama pengguna."),
            new TopicDef("fe-sec-csp", "Content Security Policy (CSP)", "CSP Headers, Directives",
                ImmutableArray.Create("CSP headers", "Directives"),
                "Content Security Policy membatasi sumber script dan gaya yang boleh dimuat, menambah lapisan pertahanan terhadap injeksi."),
            new TopicDef("fe-sec-token", "Token Storage & Auth Flow (OAuth/JWT)", "HttpOnly, PKCE, Refresh Tokens",
                ImmutableArray.Create("HttpOnly", "PKCE", "Refresh tokens"),
                "Token disimpan HttpOnly atau di memori dengan alur OAuth/PKCE dan refresh token, bukan di localStorage sembarangan."),
            new TopicDef("fe-sec-supply", "Dependency Audit & Supply Chain", "npm audit, Snyk, Dependency Pinning",
                ImmutableArray.Create("npm audit, Snyk", "Dependency pinning"),
                "Audit dependensi rutin (npm audit, Snyk) dan pinning versi mencegah rantai pasok perangkat lunak yang disusupi.")
        )),
        new ChapterDef("fe-modern", 8, "Teknologi Modern & AI", "Masa depan antarmuka web", ImmutableArray.Create(
            new TopicDef("fe-mod-pwa", "Progressive Web Apps (Service Workers)", "Offline Cache, Manifest, Push",
                ImmutableArray.Create("Offline cache", "Manifest", "Push"),
                "PWA memakai service worker untuk offline cache, manifest untuk instalasi, dan push notification untuk keterlibatan."),
            new TopicDef("fe-mod-realtime", "WebSockets, WebRTC & Real-Time UI", "Live Updates, Peer-to-Peer",
                ImmutableArray.Create("Live updates", "Peer-to-peer"),
                "WebSocket, WebRTC, dan SSE memungkinkan UI real-time: update langsung, panggilan langsung, tanpa polling berulang."),
            new TopicDef("fe-mod-wasm", "WebAssembly (Wasm) & Web Workers", "Off-Thread Compute, Performance",
                ImmutableArray.Create("Off-thread compute", "Performance"),
                "WebAssembly dan Web Workers menjalankan komputasi berat di luar thread utama agar antarmuka tetap responsif."),
            new TopicDef("fe-mod-canvas", "Canvas, WebGL & Three.js", "3D Graphics, Interactive Canvas",
                ImmutableArray.Create("3D graphics", "Interactive canvas"),
                "Canvas, WebGL, dan Three.js membuka grafik interaktif dan 3D langsung di browser untuk game, visualisasi, dan simulasi."),
            new TopicDef("fe-mod-ai", "AI UI Integration", "Streaming UI, Vercel AI SDK, LLM APIs",
                ImmutableArray.Create("Streaming UI", "Vercel AI SDK", "LLM APIs"),
                "Integrasi AI seperti streaming UI dan Vercel AI SDK menghubungkan LLM ke antarmuka secara real-time dan aman.")
        ))
    );
}