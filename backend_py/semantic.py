"""Semantic coaching for Active Recall answers.

This is intentionally *formative*: it gives feedback and a confidence score,
but Rust remains the authority for mastery evidence and SM-2 scheduling.
"""

from __future__ import annotations

from typing import Any

from .text import (
    clauses,
    content_tokens,
    content_stems,
    has_code_like,
    has_example,
    key_terms,
    lexical_diversity,
    normalize,
    sentences,
    term_present,
    tokenize,
)

MAX_ANSWER_CHARS = 4000
MAX_CONTEXT_CHARS = 2000
PASS_THRESHOLD = 60
WEIGHTS = {
    "coverage": 0.42,
    "length": 0.20,
    "explanation": 0.16,
    "example": 0.08,
    "code": 0.04,
    "structure": 0.06,
    "specificity": 0.04,
}


def _clamp(value: float, low: float = 0.0, high: float = 1.0) -> float:
    return max(low, min(high, value))


def _as_text(value: Any, limit: int) -> str:
    if value is None:
        return ""
    return str(value).strip()[:limit]


def _connector_count(text: str) -> int:
    markers = (
        "karena",
        "sehingga",
        "akibatnya",
        "oleh sebab",
        "dengan demikian",
        "jadi",
        "contohnya",
        "misalnya",
        "berbeda dengan",
        "sedangkan",
        "namun",
        "tetapi",
        "because",
        "therefore",
        "which means",
        "for example",
        "in contrast",
        "however",
    )
    value = normalize(text)
    return sum(1 for marker in markers if marker in value)


def grade_answer(payload: dict[str, Any]) -> dict[str, Any]:
    """Return a rich semantic evaluation for one learner answer."""
    if not isinstance(payload, dict):
        raise ValueError("payload harus berupa objek JSON")

    answer = _as_text(payload.get("answer"), MAX_ANSWER_CHARS + 1)
    if not answer:
        raise ValueError("jawaban tidak boleh kosong")
    if len(answer) > MAX_ANSWER_CHARS:
        raise ValueError(f"jawaban maksimal {MAX_ANSWER_CHARS} karakter")

    question = _as_text(payload.get("question"), MAX_CONTEXT_CHARS)
    objective = _as_text(payload.get("objective"), MAX_CONTEXT_CHARS)
    title = _as_text(payload.get("title"), 200)

    raw_keywords = payload.get("keywords")
    keywords: list[str] = []
    if isinstance(raw_keywords, (list, tuple)):
        keywords = [_as_text(item, 80) for item in raw_keywords[:15] if _as_text(item, 80)]

    terms = key_terms(title=title, objective=objective, question=question, keywords=keywords)
    normalized_answer = normalize(answer)
    answer_tokens = tokenize(answer)
    answer_content = content_tokens(answer)
    answer_stems = content_stems(answer)

    matched = [term for term in terms if term_present(term, normalized_answer, answer_stems)]
    missing = [term for term in terms if term not in matched]

    word_count = len(answer_tokens)
    if terms:
        coverage = len(matched) / len(terms)
    else:
        coverage = _clamp(len(answer_stems) / 8.0)

    min_words = min(60, max(10, len(terms) * 3))
    if word_count < 3:
        length_score = 0.0
    else:
        length_score = _clamp((word_count / min_words) ** 0.7)

    connectors = _connector_count(answer) + clauses(answer)
    explanation_score = _clamp(connectors / 3.0)
    example_score = 1.0 if has_example(answer) else 0.0
    code_score = 1.0 if has_code_like(answer) else 0.0

    sentence_list = sentences(answer)
    sentence_count = max(1, len(sentence_list))
    avg_sentence_words = word_count / sentence_count
    structure_score = 1.0
    if word_count < 8:
        structure_score = 0.25
    elif sentence_count == 1 and word_count > 45:
        structure_score = 0.55  # long run-on answer
    if avg_sentence_words > 40:
        structure_score *= 0.75
    if answer.count("\n") >= 1 or answer.lstrip().startswith(("-", "*", "1.")):
        structure_score = min(1.0, structure_score + 0.1)

    diversity = lexical_diversity(answer_content)
    specificity = _clamp(0.65 * diversity + (0.35 if word_count >= 8 else 0.0))

    breakdown = {
        "coverage": coverage,
        "length": length_score,
        "explanation": explanation_score,
        "example": example_score,
        "code": code_score,
        "structure": _clamp(structure_score),
        "specificity": specificity,
    }
    score = round(100 * sum(breakdown[key] * weight for key, weight in WEIGHTS.items()))
    score = int(_clamp(score, 0, 100))
    if word_count < 4:
        score = min(score, 25)

    strengths: list[str] = []
    improvements: list[str] = []

    if coverage >= 0.75:
        strengths.append("Istilah kunci utama sudah tercakup.")
    elif coverage >= 0.4:
        improvements.append("Beberapa istilah kunci belum muncul: " + ", ".join(missing[:4]) + ".")
    else:
        improvements.append("Jawaban belum menyentuh inti konsep. Mulai dari definisi singkat lalu jelaskan cara kerjanya.")

    if word_count >= min_words:
        strengths.append("Panjang jawaban cukup untuk menjelaskan konsep.")
    else:
        improvements.append(f"Tambahkan penjelasan agar mencapai sekitar {min_words} kata; saat ini {word_count} kata.")

    if explanation_score >= 0.66:
        strengths.append("Ada hubungan sebab-akibat atau perbandingan yang menjelaskan 'mengapa'.")
    else:
        improvements.append("Gunakan kata penghubung seperti 'karena', 'sehingga', atau 'berbeda dengan' untuk menjelaskan hubungan antaride.")

    if example_score:
        strengths.append("Kamu memberi contoh konkret.")
    else:
        improvements.append("Sertakan satu contoh nyata atau potongan kode singkat.")

    if code_score and not example_score:
        strengths.append("Ada detail teknis/kode yang memperkuat jawaban.")
    if sentence_count == 1 and word_count > 45:
        improvements.append("Pecah jawaban panjang menjadi beberapa kalimat atau poin.")
    if not terms:
        improvements.append("Konteks soal belum lengkap; jawab dengan istilah teknis yang spesifik.")

    if score >= 80:
        feedback = "Jawaban kuat dan terstruktur. Pertahankan pola ini saat mengulang."
    elif score >= PASS_THRESHOLD:
        feedback = "Jawaban sudah cukup jelas. Tambahkan detail yang masih hilang agar makin kuat."
    elif score >= 40:
        feedback = "Arah jawaban sudah benar, tetapi masih dangkal. Lengkapi istilah kunci dan jelaskan hubungannya."
    else:
        feedback = "Jawaban masih perlu dibangun ulang. Tulis definisi, cara kerja, dan contoh dalam 2-3 kalimat."

    confidence = round(_clamp(0.3 + word_count / 140.0 + coverage * 0.25 + (0.05 if sentence_count >= 2 else 0.0)), 2)

    return {
        "authority": "formative-only",
        "mastery_authority": "rust-core",
        "score": score,
        "passed": score >= PASS_THRESHOLD,
        "confidence": confidence,
        "coverage": round(coverage, 2),
        "matched_terms": matched,
        "missing_terms": missing,
        "feedback": feedback,
        "strengths": strengths[:4],
        "improvements": improvements[:4],
        "breakdown": {key: round(value, 2) for key, value in breakdown.items()},
        "readability": {
            "words": word_count,
            "sentences": sentence_count,
            "avg_sentence_words": round(avg_sentence_words, 1),
            "lexical_diversity": round(diversity, 2),
            "connectors": connectors,
            "has_example": bool(example_score),
            "has_code": bool(code_score),
        },
        "weights": WEIGHTS,
    }
