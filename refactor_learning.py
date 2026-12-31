#!/usr/bin/env python3
"""Refactor learning.rs to replace panicking unwraps/expects with proper error handling."""
from pathlib import Path

p = Path('backend/src/learning.rs')
s = p.read_text()

# ============================================
# 1. chapter_ready: change signature to Result<bool, EngineError>
# ============================================
old = """    fn chapter_ready(user: &UserProgress, track: &TrackDef, chapter_idx: usize) -> bool {"""
new = """    fn chapter_ready(user: &UserProgress, track: &TrackDef, chapter_idx: usize) -> Result<bool, EngineError> {"""
assert old in s
s = s.replace(old, new, 1)

# ============================================
# 2. chapter_ready body: replace expect/unwrap with ?
# ============================================
old_chapter_body = """    fn chapter_ready(user: &UserProgress, track: &TrackDef, chapter_idx: usize) -> bool {
        if chapter_idx == 0 {
            return true;
        }
        track.chapters[..chapter_idx]
            .iter()
            .filter(|c| c.topics.iter().any(|t| Self::graded_topic(c, t).is_some()))
            .all(|prev| {
                let last_topic = prev
                    .topics
                    .iter()
                    .rev()
                    .find(|t| Self::graded_topic(prev, t).is_some())
                    .expect("filtered above");
                let concept_id = Self::graded_topic(prev, last_topic).unwrap();
                matches!(
                    Self::progress_of(user, concept_id).state,
                    KnowledgeState::Tentative | KnowledgeState::Mastered
                )
            })
    }"""

new_chapter_body = """    fn chapter_ready(user: &UserProgress, track: &TrackDef, chapter_idx: usize) -> Result<bool, EngineError> {
        if chapter_idx == 0 {
            return Ok(true);
        }
        for prev in track.chapters[..chapter_idx]
            .iter()
            .filter(|c| c.topics.iter().any(|t| Self::graded_topic(c, t).is_some()))
        {
            let last_topic = prev
                .topics
                .iter()
                .rev()
                .find(|t| Self::graded_topic(prev, t).is_some())
                .ok_or_else(|| EngineError::Validation("chapter readiness logic error: filtered topic missing".into()))?;
            let concept_id = Self::graded_topic(prev, last_topic)
                .ok_or_else(|| EngineError::Validation("chapter readiness logic error: graded topic missing".into()))?;
            let state = Self::progress_of(user, concept_id).state;
            if !matches!(state, KnowledgeState::Tentative | KnowledgeState::Mastered) {
                return Ok(false);
            }
        }
        Ok(true)
    }"""

assert old_chapter_body in s
s = s.replace(old_chapter_body, new_chapter_body, 1)

# ============================================
# 3. topic_ready: change signature to Result<bool, EngineError>
# ============================================
old = """    fn topic_ready(
        user: &UserProgress,
        track: &TrackDef,
        chapter_idx: usize,
        topic_idx: usize,
    ) -> bool {"""
new = """    fn topic_ready(
        user: &UserProgress,
        track: &TrackDef,
        chapter_idx: usize,
        topic_idx: usize,
    ) -> Result<bool, EngineError> {"""
assert old in s
s = s.replace(old, new, 1)

# topic_ready body: replace expect with ?
old = """            let def = Self::find(concept_id).expect("catalog concept exists");"""
new = """            let def = Self::find(concept_id)?;"""
assert s.count(old) >= 1
s = s.replace(old, new, 1)

# The closure in .all() needs to return Result
old_all = """        chapter.topics[..topic_idx]
            .iter()
            .filter_map(|t| Self::graded_topic(chapter, t))
            .all(|cid| {
                let def = Self::find(cid).expect("catalog concept exists");
                Self::is_ready(user, def)
                    || Self::progress_of(user, cid).state != KnowledgeState::NotStarted
            })"""
new_all = """        chapter.topics[..topic_idx]
            .iter()
            .filter_map(|t| Self::graded_topic(chapter, t))
            .try_fold(true, |acc, cid| {
                let def = Self::find(cid)?;
                let ready = Self::is_ready(user, &def)
                    || Self::progress_of(user, cid).state != KnowledgeState::NotStarted;
                Ok(acc && ready)
            })"""
assert old_all in s
s = s.replace(old_all, new_all, 1)

# ============================================
# 4. get_topic: fix position() unwrap
# ============================================
old_get = """        let ci = track
            .chapters
            .iter()
            .position(|c| c.id == chapter.id)
            .unwrap();
        let ti = chapter
            .topics
            .iter()
            .position(|t| t.id == topic.id)
            .unwrap();"""
new_get = """        let ci = track
            .chapters
            .iter()
            .position(|c| c.id == chapter.id)
            .ok_or_else(|| EngineError::Validation("catalog chapter index missing".into()))?;
        let ti = chapter
            .topics
            .iter()
            .position(|t| t.id == topic.id)
            .ok_or_else(|| EngineError::Validation("catalog topic index missing".into()))?"""
assert old_get in s
s = s.replace(old_get, new_get, 1)

# ============================================
# Write the file
# ============================================
Path('backend/src/learning.rs').write_text(s)
print('learning.rs refactor applied')