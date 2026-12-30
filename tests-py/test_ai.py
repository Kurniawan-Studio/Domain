import json
import unittest

from backend_py.insights import build_insight, build_plan
from backend_py.semantic import PASS_THRESHOLD, grade_answer
from backend_py.text import canonicalize, key_terms, normalize, stem, term_present, tokenize


class TextTests(unittest.TestCase):
    def test_normalize_and_tokenize(self):
        self.assertEqual(normalize("  Variabel  ITU   let! "), "variabel itu let!")
        self.assertEqual(tokenize("const x = 1; // komentar"), ["const", "x", "1", "komentar"])

    def test_stem_strips_common_indonesian_affixes(self):
        self.assertEqual(stem("variabelnya"), "variabel")
        self.assertEqual(stem("mempelajari"), "pelajari")

    def test_synonyms_collapse_to_canonical_family(self):
        self.assertEqual(canonicalize("let"), canonicalize("variabel"))
        self.assertEqual(canonicalize("perulangan"), canonicalize("for"))
        self.assertTrue(term_present("variabel", normalize("pakai let untuk menyimpan nilai"), {"let"}))

    def test_key_terms_are_limited_and_deduplicated(self):
        terms = key_terms(
            title="Variabel",
            objective="Menjelaskan variabel dan tipe data",
            question="Apa itu variabel?",
        )
        self.assertGreaterEqual(len(terms), 2)
        self.assertLessEqual(len(terms), 10)
        self.assertEqual(len(terms), len(set(terms)))


class SemanticTests(unittest.TestCase):
    QUESTION = "Apa itu variabel dan mengapa penting?"
    OBJECTIVE = "Menjelaskan variabel sebagai wadah nilai yang bisa berubah"

    def test_empty_answer_is_rejected(self):
        with self.assertRaises(ValueError):
            grade_answer({"answer": "   "})

    def test_oversized_answer_is_rejected(self):
        with self.assertRaises(ValueError):
            grade_answer({"answer": "a" * 4001})

    def test_strong_answer_scores_higher_than_weak_answer(self):
        strong = grade_answer(
            {
                "question": self.QUESTION,
                "objective": self.OBJECTIVE,
                "title": "Variabel",
                "answer": (
                    "Variabel adalah wadah bernama untuk menyimpan nilai di memori. "
                    "Nilainya bisa berubah selama program berjalan, karena itu kita memakai let atau const "
                    "untuk mendeklarasikannya. Contohnya, let skor = 0 menyimpan skor awal yang nanti bisa diperbarui."
                ),
            }
        )
        weak = grade_answer(
            {
                "question": self.QUESTION,
                "objective": self.OBJECTIVE,
                "title": "Variabel",
                "answer": "tempat nyimpen angka",
            }
        )
        self.assertGreater(strong["score"], weak["score"])
        self.assertGreaterEqual(strong["score"], PASS_THRESHOLD)
        self.assertLess(weak["score"], PASS_THRESHOLD)
        self.assertIn("variabel", strong["matched_terms"])

    def test_synonym_credit(self):
        result = grade_answer(
            {
                "title": "Variabel",
                "objective": "variabel",
                "keywords": ["variabel"],
                "answer": "Pakai let untuk menyimpan nilai yang dapat berubah.",
            }
        )
        self.assertIn("variabel", result["matched_terms"])
        self.assertEqual(result["coverage"], 1.0)

    def test_keyword_stuffing_is_penalized(self):
        result = grade_answer(
            {
                "title": "Variabel",
                "objective": "variabel tipe data nilai",
                "answer": "variabel tipe data nilai",
            }
        )
        self.assertLess(result["score"], PASS_THRESHOLD)

    def test_formative_authority_and_json_contract(self):
        result = grade_answer({"title": "HTTP", "answer": "HTTP adalah protokol untuk meminta dan mengirim data."})
        self.assertEqual(result["authority"], "formative-only")
        self.assertEqual(result["mastery_authority"], "rust-core")
        self.assertIn("breakdown", result)
        self.assertIn("readability", result)
        self.assertEqual(set(result["breakdown"]), set(result["weights"]))
        json.dumps(result)  # must be serialisable

    def test_payload_must_be_object(self):
        with self.assertRaises(ValueError):
            grade_answer([])  # type: ignore[arg-type]


class InsightTests(unittest.TestCase):
    def _payload(self, **overrides):
        payload = {
            "user": {"name": "Ayu", "level": "beginner"},
            "analytics": {
                "total_concepts": 10,
                "mastered": 4,
                "mastery_rate": 0.4,
                "attempts": 12,
                "passes": 8,
                "pass_rate": 0.67,
                "average_score": 74.5,
                "due_reviews": 2,
                "streak_days": 4,
                "weak_concepts": [
                    {
                        "concept_id": "css-layout",
                        "title": "CSS Layout",
                        "state": "needs_review",
                        "attempts": 3,
                        "passes": 1,
                        "best_score": 55,
                        "pass_rate": 0.33,
                    }
                ],
                "activity": [
                    {"date": "2026-12-24", "attempts": 2, "passed": 1},
                    {"date": "2026-12-25", "attempts": 0, "passed": 0},
                    {"date": "2026-12-26", "attempts": 3, "passed": 2},
                    {"date": "2026-12-27", "attempts": 1, "passed": 1},
                    {"date": "2026-12-28", "attempts": 4, "passed": 3},
                    {"date": "2026-12-29", "attempts": 2, "passed": 2},
                    {"date": "2026-12-30", "attempts": 2, "passed": 1},
                ],
            },
            "progress": {"next": {"id": "js-async", "title": "Async JavaScript"}},
            "due_reviews": 2,
        }
        payload.update(overrides)
        return payload

    def test_insight_recommends_review_and_focus(self):
        result = build_insight(self._payload())
        self.assertEqual(result["due_reviews"], 2)
        self.assertEqual(result["retention_risk"], "sedang")
        self.assertEqual(result["momentum"], "kuat")
        self.assertEqual(result["focus_concepts"][0]["concept_id"], "css-layout")
        self.assertEqual(result["next_action"]["type"], "review")
        self.assertEqual(len(result["seven_day_plan"]), 7)
        json.dumps(result)

    def test_high_risk_when_many_due_and_low_pass_rate(self):
        payload = self._payload()
        payload["analytics"]["due_reviews"] = 8
        payload["due_reviews"] = 8
        payload["analytics"]["attempts"] = 20
        payload["analytics"]["pass_rate"] = 0.25
        result = build_insight(payload)
        self.assertEqual(result["retention_risk"], "tinggi")
        self.assertEqual(result["recommendations"][0]["priority"], "tinggi")

    def test_new_learner_gets_onboarding_plan(self):
        payload = {
            "user": {"name": "Baru", "level": "beginner"},
            "analytics": {"total_concepts": 10, "mastered": 0, "attempts": 0},
            "progress": {"next": {"id": "internet-http", "title": "Internet & HTTP"}},
            "due_reviews": 0,
        }
        result = build_insight(payload)
        self.assertLessEqual(result["readiness_score"], 12)
        self.assertEqual(result["seven_day_plan"][0]["minutes"], 15)
        self.assertEqual(result["next_action"]["type"], "learn")

    def test_plan_endpoint_returns_subset(self):
        plan = build_plan(self._payload())
        self.assertEqual(set(plan), {"authority", "headline", "focus_concepts", "next_action", "seven_day_plan", "generated_at"})
        self.assertEqual(len(plan["seven_day_plan"]), 7)

    def test_malformed_payload_is_rejected(self):
        with self.assertRaises(ValueError):
            build_insight([])  # type: ignore[arg-type]

    def test_defensive_against_wrong_types(self):
        result = build_insight({"analytics": "oops", "progress": [], "due_reviews": "x", "user": None})
        self.assertIn("seven_day_plan", result)
        self.assertGreaterEqual(result["readiness_score"], 0)


if __name__ == "__main__":
    unittest.main()


class AuthTests(unittest.TestCase):
    SECRET = "unit-test-secret-at-least-32-characters!"

    def _token(self, payload, secret=None):
        import base64
        import hashlib
        import hmac

        def enc(data):
            return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")

        header = enc(b'{"alg":"HS256","typ":"JWT"}')
        body = enc(json.dumps(payload).encode("utf-8"))
        signing_input = f"{header}.{body}".encode("ascii")
        sig = hmac.new((secret or self.SECRET).encode("utf-8"), signing_input, hashlib.sha256).digest()
        return f"{header}.{body}.{enc(sig)}"

    def test_valid_token_is_accepted(self):
        from backend_py.auth import verify_bearer

        now = 1_800_000_000
        token = self._token(
            {
                "sub": "11111111-1111-4111-8111-111111111111",
                "iss": "domain-api",
                "exp": now + 60,
                "nbf": now,
            }
        )
        payload = verify_bearer(f"Bearer {token}", self.SECRET, now=now)
        self.assertIsNotNone(payload)
        self.assertEqual(payload["sub"], "11111111-1111-4111-8111-111111111111")

    def test_expired_tampered_and_malformed_tokens_are_rejected(self):
        from backend_py.auth import verify_bearer

        now = 1_800_000_000
        good = self._token({"sub": "u", "iss": "domain-api", "exp": now + 60}, self.SECRET)
        expired = self._token({"sub": "u", "iss": "domain-api", "exp": now - 1}, self.SECRET)
        wrong_secret = self._token(
            {"sub": "u", "iss": "domain-api", "exp": now + 60}, "another-secret"
        )
        self.assertIsNone(verify_bearer(f"Bearer {expired}", self.SECRET, now=now))
        self.assertIsNone(verify_bearer(f"Bearer {good}", "different", now=now))
        self.assertIsNone(verify_bearer(f"Bearer {wrong_secret}", self.SECRET, now=now))
        self.assertIsNone(verify_bearer(f"Bearer {good}x", self.SECRET, now=now))
        self.assertIsNone(verify_bearer("Basic abc", self.SECRET, now=now))
        self.assertIsNone(verify_bearer(None, self.SECRET, now=now))
        self.assertIsNone(verify_bearer(f"Bearer {good}", "", now=now))

    def test_tokens_without_expiry_or_wrong_issuer_are_rejected(self):
        from backend_py.auth import verify_bearer

        now = 1_800_000_000
        no_exp = self._token({"sub": "u", "iss": "domain-api"}, self.SECRET)
        wrong_iss = self._token({"sub": "u", "iss": "evil", "exp": now + 60}, self.SECRET)
        no_iss = self._token({"sub": "u", "exp": now + 60}, self.SECRET)
        future_nbf = self._token(
            {"sub": "u", "iss": "domain-api", "exp": now + 3600, "nbf": now + 600}, self.SECRET
        )
        self.assertIsNone(verify_bearer(f"Bearer {no_exp}", self.SECRET, now=now))
        self.assertIsNone(verify_bearer(f"Bearer {wrong_iss}", self.SECRET, now=now))
        self.assertIsNone(verify_bearer(f"Bearer {no_iss}", self.SECRET, now=now))
        self.assertIsNone(verify_bearer(f"Bearer {future_nbf}", self.SECRET, now=now))
