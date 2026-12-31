#!/usr/bin/env python3
"""Complete refactor of learning.rs - single pass."""
import re
from pathlib import Path

p = Path('backend/src/learning.rs')
s = p.read_text()

# 1. chapter_ready: signature + body
s = s.replace(
    '''    fn chapter_ready(user: &UserProgress, track: &TrackDef, chapter_idx: usize) -> bool {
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
    }''',
    '''    fn chapter_ready(user: &UserProgress, track: &TrackDef, chapter_idx: usize) -> Result<bool, EngineError> {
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
    }''')

# 2. topic_ready: signature
s = s.replace(
    '''    fn topic_ready(
        user: &UserProgress,
        track: &TrackDef,
        chapter_idx: usize,
        topic_idx: usize,
    ) -> bool {''',
    '''    fn topic_ready(
        user: &UserProgress,
        track: &TrackDef,
        chapter_idx: usize,
        topic_idx: usize,
    ) -> Result<bool, EngineError> {'''
)

# topic_ready body: early returns
s = s.replace(
    '''        if !Self::chapter_ready(user, track, chapter_idx) {
            return false;
        }''',
    '''        if !Self::chapter_ready(user, track, chapter_idx)? {
            return Ok(false);
        }'''
)

# topic_ready: Self::find expect -> ?
s = s.replace(
    '''            let def = Self::find(concept_id).expect("catalog concept exists");''',
    '''            let def = Self::find(concept_id)?;'''
)

# topic_ready: second expect
s = s.replace(
    '''                let def = Self::find(cid).expect("catalog concept exists");''',
    '''                let def = Self::find(cid)?;'''
)

# topic_ready: .all() -> try_fold
s = s.replace(
    '''        chapter.topics[..topic_idx]
            .iter()
            .filter_map(|t| Self::graded_topic(chapter, t))
            .all(|cid| {
                let def = Self::find(cid).expect("catalog concept exists");
                Self::is_ready(user, def)
                    || Self::progress_of(user, cid).state != KnowledgeState::NotStarted
            })''',
    '''        chapter.topics[..topic_idx]
            .iter()
            .filter_map(|t| Self::graded_topic(chapter, t))
            .try_fold(true, |acc, cid| {
                let def = Self::find(cid)?;
                let ready = Self::is_ready(user, &def)
                    || Self::progress_of(user, cid).state != KnowledgeState::NotStarted;
                Ok(acc && ready)
            })'''
)

# 3. get_topic: position() unwrap
s = s.replace(
'''        let ci = track
            .chapters
            .iter()
            .position(|c| c.id == chapter.id)
            .unwrap();
        let ti = chapter
            .topics
            .iter()
            .position(|t| t.id == topic.id)
            .unwrap();''',
'''        let ci = track
            .chapters
            .iter()
            .position(|c| c.id == chapter.id)
            .ok_or_else(|| EngineError::Validation("catalog chapter index missing".into()))?;
        let ti = chapter
            .topics
            .iter()
            .position(|t| t.id == topic.id)
            .ok_or_else(|| EngineError::Validation("catalog topic index missing".into()))?;''')

# 4. topic_ready early returns: return false -> Ok(false)
# First one in topic_ready
Path('backend/src/learning.rs').write_text(s)
print('Part 1 done')