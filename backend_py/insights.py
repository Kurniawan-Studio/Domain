"""Learning coach: turns Rust analytics into an actionable study plan."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any


def _clamp(value: float, low: float = 0.0, high: float = 1.0) -> float:
    return max(low, min(high, value))


def _float(value: Any, default: float = 0.0) -> float:
    try:
        result = float(value)
        return result if result == result else default  # reject NaN
    except (TypeError, ValueError):
        return default


def _int(value: Any, default: int = 0) -> int:
    try:
        return int(value)
    except (TypeError, ValueError):
        return default


def _ratio(value: Any, default: float = 0.0) -> float:
    value = _float(value, default)
    if value > 1.0:
        value /= 100.0
    return _clamp(value)


def _text(value: Any, limit: int = 160) -> str:
    return str(value or "").strip()[:limit]


def _list(value: Any) -> list[Any]:
    return value if isinstance(value, list) else []


def _dict(value: Any) -> dict[str, Any]:
    return value if isinstance(value, dict) else {}


def _activity_window(analytics: dict[str, Any]) -> tuple[int, int]:
    entries = [entry for entry in _list(analytics.get("activity")) if isinstance(entry, dict)]
    entries.sort(key=lambda entry: _text(entry.get("date")))
    recent = entries[-7:]
    attempts = sum(max(0, _int(entry.get("attempts"))) for entry in recent)
    active_days = sum(1 for entry in recent if _int(entry.get("attempts")) > 0)
    return attempts, active_days


def _focus_pool(analytics: dict[str, Any], progress: dict[str, Any]) -> list[dict[str, str]]:
    pool: list[dict[str, str]] = []
    seen: set[str] = set()

    for weak in _list(analytics.get("weak_concepts")):
        if not isinstance(weak, dict):
            continue
        concept_id = _text(weak.get("concept_id"), 100)
        title = _text(weak.get("title") or concept_id, 120)
        if concept_id and concept_id not in seen:
            seen.add(concept_id)
            pool.append({"concept_id": concept_id, "title": title, "reason": "lemah"})

    next_concept = _dict(progress.get("next"))
    next_id = _text(next_concept.get("id"), 100)
    if next_id and next_id not in seen:
        seen.add(next_id)
        pool.append(
            {
                "concept_id": next_id,
                "title": _text(next_concept.get("title") or next_id, 120),
                "reason": "berikutnya",
            }
        )

    return pool


def _plan(analytics: dict[str, Any], focus_pool: list[dict[str, str]], due_reviews: int) -> list[dict[str, Any]]:
    attempts = _int(analytics.get("attempts"))
    first = focus_pool[0]["title"] if focus_pool else "konsep aktifmu"
    second = focus_pool[1]["title"] if len(focus_pool) > 1 else first

    if attempts == 0:
        raw = [
            ("Mulai dari fondasi", "Baca materi konsep pertama lalu tulis jawaban Active Recall pertamamu.", first, 15),
            ("Ulangi tanpa melihat catatan", "Tutup materi, jelaskan konsep yang sama dengan kata-katamu sendiri.", first, 15),
            ("Tambahkan contoh", "Perkuat jawaban dengan satu contoh nyata atau potongan kode.", first, 20),
            ("Kejar konsep berikutnya", "Buka konsep berikutnya setelah prasyaratnya lolos.", second, 20),
            ("Tinjau kesalahan", "Baca ulang jawaban yang belum lolos dan perbaiki istilah kuncinya.", first, 15),
            ("Kuis campuran", "Kerjakan 3 Active Recall dari konsep yang sudah dipelajari.", "campuran", 20),
            ("Refleksi minggu pertama", "Tulis satu hal yang masih membingungkan dan satu yang sudah jelas.", "refleksi", 10),
        ]
    else:
        raw = [
            ("Bersihkan tinjauan", f"Selesaikan {max(1, min(due_reviews, 5))} kartu yang jatuh tempo agar jadwal SM-2 kembali rapi.", "tinjauan jatuh tempo", 15),
            ("Perdalam kelemahan", f"Tulis ulang jawaban untuk {first} dan tambahkan hubungan sebab-akibat.", first, 20),
            ("Tinjauan + variasi", "Ulangi kartu jatuh tempo, lalu kerjakan satu konsep dari sudut pertanyaan berbeda.", "tinjauan campuran", 15),
            ("Kelemahan kedua", f"Fokus pada {second}; bandingkan dengan konsep yang sudah kamu kuasai.", second, 20),
            ("Tinjauan singkat", "Selesaikan kartu jatuh tempo hari ini, jangan menumpuk utang review.", "tinjauan jatuh tempo", 15),
            ("Uji pemahaman", "Ajarkan satu konsep tanpa catatan seolah-olah kepada teman pemula.", first, 25),
            ("Refleksi & istirahat", "Tinjau ringan catatan kelemahan, lalu istirahat agar konsolidasi memori bekerja.", "refleksi", 10),
        ]

    return [
        {"day": index + 1, "theme": theme, "activity": activity, "focus": focus, "minutes": minutes}
        for index, (theme, activity, focus, minutes) in enumerate(raw)
    ]


def build_insight(payload: dict[str, Any]) -> dict[str, Any]:
    """Build a coaching snapshot from Rust analytics/progress payloads."""
    if not isinstance(payload, dict):
        raise ValueError("payload harus berupa objek JSON")

    analytics = _dict(payload.get("analytics"))
    progress = _dict(payload.get("progress"))
    user = _dict(payload.get("user"))

    total_concepts = max(0, _int(analytics.get("total_concepts")))
    mastered = max(0, _int(analytics.get("mastered")))
    attempts = max(0, _int(analytics.get("attempts")))
    passes = max(0, _int(analytics.get("passes")))
    streak = max(0, _int(analytics.get("streak_days")))
    due_reviews = max(0, _int(payload.get("due_reviews", analytics.get("due_reviews"))))
    average_score = _clamp(_float(analytics.get("average_score")) / 100.0)

    mastery_rate = _ratio(analytics.get("mastery_rate"), mastered / total_concepts if total_concepts else 0.0)
    pass_rate = _ratio(analytics.get("pass_rate"), passes / attempts if attempts else 0.0)

    attempts_7d, active_days_7d = _activity_window(analytics)
    consistency = _clamp(active_days_7d / 4.0)
    review_pressure = _clamp(due_reviews / max(3.0, float(mastered + due_reviews)))
    review_health = 1.0 - review_pressure

    readiness = round(
        100
        * (
            0.35 * mastery_rate
            + 0.20 * pass_rate
            + 0.15 * average_score
            + 0.20 * consistency
            + 0.10 * review_health
        )
    )
    readiness = int(_clamp(readiness, 0, 100))
    if attempts == 0:
        readiness = min(readiness, 12)

    if streak >= 3 and active_days_7d >= 3:
        momentum = "kuat"
    elif streak >= 1 or active_days_7d >= 2 or attempts_7d >= 3:
        momentum = "sedang"
    else:
        momentum = "rendah"

    if due_reviews >= max(3, mastered // 2) or (attempts >= 5 and pass_rate < 0.5):
        risk = "tinggi"
    elif due_reviews > 0 or (attempts > 0 and mastery_rate < 0.35):
        risk = "sedang"
    else:
        risk = "rendah"

    focus_pool = _focus_pool(analytics, progress)
    weak = _list(analytics.get("weak_concepts"))
    recommendations: list[dict[str, str]] = []

    if due_reviews > 0:
        recommendations.append(
            {
                "priority": "tinggi",
                "title": f"{due_reviews} konsep jatuh tempo",
                "detail": "Jadwalkan tinjauan hari ini sebelum mempelajari konsep baru. SM-2 memperpanjang interval saat kamu mengulang tepat waktu.",
            }
        )
    if weak:
        titles = ", ".join(_text(item.get("title"), 60) for item in weak[:3] if isinstance(item, dict))
        recommendations.append(
            {
                "priority": "tinggi" if risk == "tinggi" else "sedang",
                "title": "Perkuat konsep lemah",
                "detail": f"Fokus pada {titles}. Tulis ulang jawaban dan tambahkan contoh nyata.",
            }
        )
    elif attempts > 0 and pass_rate >= 0.75 and mastery_rate < 0.8:
        recommendations.append(
            {
                "priority": "sedang",
                "title": "Lanjut ke konsep berikutnya",
                "detail": "Akurasi kamu sudah baik. Tambah tantangan dengan konsep baru daripada mengulang materi yang sama.",
            }
        )

    next_concept = _dict(progress.get("next"))
    if next_concept.get("title"):
        recommendations.append(
            {
                "priority": "sedang",
                "title": "Langkah berikutnya",
                "detail": f"Pelajari {_text(next_concept.get('title'), 120)} lalu buktikan dengan Active Recall.",
            }
        )

    if streak == 0 or active_days_7d == 0:
        recommendations.append(
            {
                "priority": "rendah",
                "title": "Bangun ritme harian",
                "detail": "Mulai dari 10-15 menit per hari. Konsistensi lebih menentukan retensi daripada sesi maraton sekali seminggu.",
            }
        )
    elif streak >= 7:
        recommendations.append(
            {
                "priority": "rendah",
                "title": f"Streak {streak} hari terjaga",
                "detail": "Pertahankan ritme, tetapi jangan ragu mengambil hari istirahat ringan bila lelah.",
            }
        )

    if not recommendations:
        recommendations.append(
            {
                "priority": "rendah",
                "title": "Mulai dari satu konsep",
                "detail": "Pilih jalur, baca materi singkat, lalu tulis jawaban Active Recall pertamamu.",
            }
        )

    if due_reviews > 0:
        next_action = {
            "type": "review",
            "label": "Selesaikan tinjauan jatuh tempo",
            "detail": f"{due_reviews} kartu siap diulang. Mulai dari yang paling terlambat.",
        }
    elif weak and isinstance(weak[0], dict):
        next_action = {
            "type": "practice",
            "label": "Latih ulang konsep terlemah",
            "detail": f"Tulis ulang jawaban {_text(weak[0].get('title'), 120)} tanpa melihat catatan.",
            "concept_id": _text(weak[0].get("concept_id"), 100),
        }
    elif next_concept.get("title"):
        next_action = {
            "type": "learn",
            "label": "Pelajari konsep berikutnya",
            "detail": f"Buka {_text(next_concept.get('title'), 120)} lalu selesaikan Active Recall-nya.",
            "concept_id": _text(next_concept.get("id"), 100),
        }
    else:
        next_action = {
            "type": "maintain",
            "label": "Jaga ritme dengan tinjauan ringan",
            "detail": "Kerjakan satu konsep campuran untuk menjaga retensi.",
        }

    if attempts == 0:
        headline = "Mulai kuat dari satu konsep"
        summary = "Belum ada bukti recall. Langkah pertamamu adalah memahami satu konsep lalu menuliskannya tanpa melihat catatan."
    elif risk == "tinggi":
        headline = "Tinjauan tertunda menumpuk"
        summary = f"{due_reviews} konsep perlu diulang. Bersihkan antrean dulu sebelum menambah materi baru."
    elif momentum == "kuat":
        headline = f"Momentum kuat, {streak} hari berturut-turut"
        summary = f"Penguasaan {round(mastery_rate * 100)}% dengan passes {round(pass_rate * 100)}%. Pertahankan ritme dan fokus pada kelemahan."
    else:
        headline = f"Penguasaan {round(mastery_rate * 100)}%, siap naik level"
        summary = f"Kamu sudah mencoba {attempts} recall. Tingkatkan konsistensi dan tutup celah pada konsep yang belum lolos."

    seven_day_plan = _plan(analytics, focus_pool, due_reviews)

    return {
        "authority": "formative-only",
        "headline": headline,
        "summary": summary,
        "readiness_score": readiness,
        "readiness_label": "tinggi" if readiness >= 70 else "sedang" if readiness >= 40 else "awal",
        "momentum": momentum,
        "retention_risk": risk,
        "streak_days": streak,
        "due_reviews": due_reviews,
        "metrics": {
            "mastery_rate": round(mastery_rate, 2),
            "pass_rate": round(pass_rate, 2),
            "average_score": round(average_score * 100, 1),
            "attempts_7d": attempts_7d,
            "active_days_7d": active_days_7d,
            "readiness_score": readiness,
        },
        "focus_concepts": focus_pool[:4],
        "next_action": next_action,
        "recommendations": recommendations[:5],
        "seven_day_plan": seven_day_plan,
        "learner": {"name": _text(user.get("name"), 100), "level": _text(user.get("level"), 40)},
        "generated_at": datetime.now(timezone.utc).isoformat(),
    }


def build_plan(payload: dict[str, Any]) -> dict[str, Any]:
    insight = build_insight(payload)
    return {
        "authority": "formative-only",
        "headline": insight["headline"],
        "focus_concepts": insight["focus_concepts"],
        "next_action": insight["next_action"],
        "seven_day_plan": insight["seven_day_plan"],
        "generated_at": insight["generated_at"],
    }
