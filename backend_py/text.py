"""Tokenisation, normalisation, and a compact web-development synonym map."""

from __future__ import annotations

import re
import unicodedata
from typing import Iterable

_WORD_RE = re.compile(r"[a-z0-9]+(?:[._#+-][a-z0-9]+)*")
_SENTENCE_RE = re.compile(r"[.!?]+|\n+")
_WHITESPACE_RE = re.compile(r"\s+")

STOPWORDS = frozenset(
    """
    yang dan di ke dari untuk dengan pada dalam ini itu atau juga karena sebagai
    oleh akan sudah belum bisa dapat harus adalah ialah merupakan yaitu yaitu
    saya aku kamu anda dia ia kita kami mereka nya pun lah kah tah
    agar supaya saat ketika jika kalau maka lalu kemudian setelah sebelum
    tidak bukan tanpa sangat lebih paling banyak sedikit semua setiap beberapa
    ada adalah tentang terhadap bagi hingga sampai antara secara seperti
    the a an and or but if then than that this these those of to in on for with
    from by as at is are was were be been being it its it's you your we our they
    their he she his her them can could should would will just also very more
    most some any each every not no nor so such too do does did done have has had
    about into over under again further once here there when where why how what
    which who whom while because before after above below up down out off only
    own same both few other others using use used make makes made get gets got
    """.split()
)

# Each tuple is one concept family. The first form is the canonical stem.
SYNONYM_GROUPS: tuple[tuple[str, ...], ...] = (
    ("variabel", "variable", "let", "const", "var"),
    ("fungsi", "function", "method", "metode", "prosedur"),
    ("perulangan", "loop", "looping", "for", "while", "iterasi"),
    ("kondisi", "condition", "if", "else", "percabangan", "conditional"),
    ("objek", "object", "obyek"),
    ("array", "larik", "list", "daftar"),
    ("database", "basis data", "db", "postgres", "postgresql", "sql"),
    ("api", "endpoint", "rest", "antarmuka pemrograman"),
    ("request", "permintaan", "http request"),
    ("response", "respons", "tanggapan", "http response"),
    ("server", "peladen"),
    ("client", "klien"),
    ("browser", "peramban"),
    ("auth", "autentikasi", "authentication", "login", "otorisasi"),
    ("async", "asynchronous", "asinkron"),
    ("dom", "document object model"),
    ("event", "peristiwa", "event listener"),
    ("selector", "pemilih"),
    ("layout", "tata letak"),
    ("responsive", "responsif", "media query"),
    ("cache", "tembolok", "caching"),
    ("deploy", "deployment", "rilis", "publikasi"),
    ("repository", "repo", "repositori"),
    ("commit", "komit"),
    ("branch", "cabang"),
    ("merge", "gabung", "penggabungan"),
    ("error", "kesalahan", "galat", "bug"),
    ("testing", "pengujian", "test", "uji"),
    ("component", "komponen"),
    ("state", "keadaan", "status"),
    ("props", "properti"),
    ("hook", "kait"),
    ("accessibility", "aksesibilitas", "a11y"),
    ("performance", "performa", "kinerja"),
    ("security", "keamanan", "secure"),
    ("encryption", "enkripsi"),
    ("hashing", "hash"),
    ("token", "token", "jwt"),
    ("session", "sesi"),
    ("query", "kueri"),
    ("index", "indeks"),
    ("primary key", "kunci utama"),
    ("foreign key", "kunci asing"),
    ("normalization", "normalisasi"),
    ("join", "gabungan"),
    ("flexbox", "flex"),
    ("grid", "grid"),
    ("box model", "model kotak", "margin", "padding", "border"),
    ("semantic", "semantik"),
    ("tag", "elemen", "element"),
    ("attribute", "atribut"),
    ("form", "formulir"),
    ("validation", "validasi"),
    ("protocol", "protokol"),
    ("dns", "domain name system"),
    ("https", "tls", "ssl", "sertifikat"),
    ("port", "porta"),
    ("ip", "alamat ip"),
    ("latency", "latensi", "delay"),
    ("throughput", "bandwidth"),
    ("algorithm", "algoritma"),
    ("complexity", "kompleksitas", "big o"),
    ("recursion", "rekursi"),
    ("closure", "closure"),
    ("promise", "janji", "then", "await"),
    ("callback", "panggilan balik"),
    ("immutable", "immutability", "tidak berubah"),
    ("mutable", "mutability", "berubah"),
    ("version control", "kontrol versi", "git"),
    ("pipeline", "ci/cd", "ci cd", "alur otomatis"),
    ("container", "kontainer", "docker"),
    ("virtual machine", "mesin virtual"),
    ("load balancer", "penyeimbang beban"),
    ("rate limit", "pembatasan laju"),
    ("cors", "cross origin resource sharing"),
    ("xss", "cross site scripting"),
    ("csrf", "cross site request forgery"),
    ("sql injection", "injeksi sql"),
)

SYNONYM_LOOKUP: dict[str, set[str]] = {}
SYNONYM_CANONICAL: dict[str, str] = {}
for group in SYNONYM_GROUPS:
    canonical = _WHITESPACE_RE.sub(" ", group[0].lower().strip())
    for variant in group:
        SYNONYM_LOOKUP.setdefault(variant, set()).update(group)
        SYNONYM_CANONICAL.setdefault(variant, canonical)


def normalize(text: object) -> str:
    raw = unicodedata.normalize("NFKC", str(text or "")).lower()
    raw = raw.replace("’", "'").replace("“", '"').replace("”", '"')
    return _WHITESPACE_RE.sub(" ", raw).strip()


def tokenize(text: object) -> list[str]:
    return _WORD_RE.findall(normalize(text))


def stem(token: str) -> str:
    """Small, predictable Indonesian/English stemmer for matching only."""
    word = token.lower()
    if len(word) <= 4:
        return word
    for suffix in ("nya", "lah", "kah", "pun", "kan", "an"):
        if len(word) - len(suffix) >= 4 and word.endswith(suffix):
            word = word[: -len(suffix)]
            break
    for prefix in ("meng", "meny", "mem", "men", "me", "peng", "peny", "pem", "pen", "pe", "ber", "be", "ter", "di", "ke", "se"):
        if len(word) - len(prefix) >= 4 and word.startswith(prefix):
            word = word[len(prefix) :]
            break
    return word


def content_tokens(text: object) -> list[str]:
    tokens = tokenize(text)
    return [t for t in tokens if len(t) > 1 and t not in STOPWORDS]


def content_stems(text: object) -> set[str]:
    return {stem(t) for t in content_tokens(text)}


def sentences(text: object) -> list[str]:
    parts = [part.strip() for part in _SENTENCE_RE.split(str(text or "")) if part.strip()]
    return parts


def key_terms(*, title: str = "", objective: str = "", question: str = "", keywords: Iterable[object] = ()) -> list[str]:
    """Pick the concepts an answer should cover, de-duplicated and ordered."""
    candidates: list[str] = []
    for raw in keywords:
        term = normalize(raw)
        if term and term not in STOPWORDS:
            candidates.append(term)

    for source in (title, objective, question):
        for token in content_tokens(source):
            if len(token) >= 3 and token not in candidates:
                candidates.append(token)

    chosen: list[str] = []
    seen_canonical: set[str] = set()
    for term in candidates:
        canonical = canonicalize(term)
        if canonical in seen_canonical:
            continue
        chosen.append(term)
        seen_canonical.add(canonical)
        if len(chosen) >= 10:
            break
    return chosen


def canonicalize(term: str) -> str:
    norm = normalize(term)
    if norm in SYNONYM_CANONICAL:
        return SYNONYM_CANONICAL[norm]
    stemmed = stem(norm)
    if stemmed in SYNONYM_CANONICAL:
        return SYNONYM_CANONICAL[stemmed]
    return stemmed


def variants(term: str) -> set[str]:
    norm = normalize(term)
    out = {norm}
    family = SYNONYM_LOOKUP.get(norm)
    if family:
        out.update(family)
    # Try each token stem as a lookup key as well.
    for token in norm.split():
        out.add(stem(token))
        family = SYNONYM_LOOKUP.get(stem(token))
        if family:
            out.update(family)
    return {item for item in out if item}


def term_present(term: str, normalized_answer: str, answer_stems: set[str]) -> bool:
    for variant in variants(term):
        if " " in variant:
            if variant in normalized_answer:
                return True
        elif variant in answer_stems or variant in normalized_answer.split():
            return True
    return False


def lexical_diversity(tokens: list[str]) -> float:
    if not tokens:
        return 0.0
    return len(set(tokens)) / len(tokens)


def clauses(text: object) -> int:
    """Rough clause count via punctuation, newlines, and conjunctions."""
    value = normalize(text)
    punctuation = len(re.findall(r"[,;:\n]", value))
    connectors = len(re.findall(r"\b(karena|sehingga|tetapi|namun|sedangkan|sementara|jika|ketika|agar|supaya|because|while|whereas|therefore|however)\b", value))
    return punctuation + connectors


def has_code_like(text: object) -> bool:
    raw = str(text or "")
    return bool(re.search(r"`[^`]+`|[a-zA-Z_]\w*\(\)|\{|\}|=>|</?[a-zA-Z][^>]*>|;\s*$", raw, re.MULTILINE))


def has_example(text: object) -> bool:
    value = normalize(text)
    return any(marker in value for marker in ("contoh", "misalnya", "seperti", "example", "e.g", "for example", "such as", "seperti halnya"))
