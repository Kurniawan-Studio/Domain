#!/usr/bin/env python3
"""Refactor learning.rs using regex for more robust matching."""
import re
from pathlib import Path

p = Path('backend/src/learning.rs')
s = p.read_text()

# ============================================
# 1. chapter_ready: change signature
# ============================================
s = re.sub(
    r'fn chapter_ready\(user: &UserProgress, track: &TrackDef, chapter_idx: usize\) -> bool \{',
    'fn chapter_ready(user: &UserProgress, track: &TrackDef, chapter_idx: usize) -> Result<bool, EngineError> {',
    s
)

# Replace chapter_ready body - use a more targeted regex
# Find the function from "fn chapter_ready" to the closing "    }" before "fn graded_topic"
chapter_ready_pattern = re.compile(
    r'(fn chapter_ready\(user: &UserProgress, track: &TrackDef, chapter_idx: usize\) -> bool \{[\s\S]*?\n    \})',
    re.MULTILINE
)

def replace_chapter_ready(match):
    old_func = match.group(1)
    # Replace signature
    new_func = old_func.replace(
        'fn chapter_ready(user: &UserProgress, track: &TrackDef, chapter_idx: usize) -> bool {',
        'fn chapter_ready(user: &UserProgress, track: &TrackDef, chapter_idx: usize) -> Result<bool, EngineError> {'
    )
    # Replace the body - use a more surgical approach
    new_func = new_func.replace(
        '''        track.chapters[..chapter_idx]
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
            })''',
        '''        for prev in track.chapters[..chapter_idx]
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
        Ok(true)''')
    # Also change the signature
    new_func = new_func.replace(
        'fn chapter_ready(user: &UserProgress, track: &TrackDef, chapter_idx: usize) -> bool {',
        'fn chapter_ready(user: &UserProgress, track: &TrackDef, chapter_idx: usize) -> Result<bool, EngineError> {'
    )
    # Change the return statements
    new_func = new_func.replace('return true;', 'return Ok(true);')
    new_func = new_func.replace('return false;', 'return Ok(false);')
    return new_func

s = re.sub(
    r'fn chapter_ready\(user: &UserProgress, track: &TrackDef, chapter_idx: usize\) -> bool \{[\s\S]*?\n    \}',
    replace_chapter_ready,
    s,
    flags=re.DOTALL
)

print("chapter_ready done")

# Now fix topic_ready signature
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

# Replace expect with ?
s = s.replace(
    'let def = Self::find(concept_id).expect("catalog concept exists");',
    'let def = Self::find(concept_id)?;'
)

# Replace the .all() closure with try_fold
old_all = '''.all(|cid| {
                let def = Self::find(cid).expect("catalog concept exists");
                Self::is_ready(user, def)
                    || Self::progress_of(user, cid).state != KnowledgeState::NotStarted
            })'''

new_all = '''.try_fold(true, |acc, cid| {
                let def = Self::find(cid)?;
                let ready = Self::is_ready(user, &def)
                    || Self::progress_of(user, cid).state != KnowledgeState::NotStarted;
                Ok(acc && ready)
            })'''

import re
s = s.replace(
    '''.all(|cid| {
                let def = Self::find(cid).expect("catalog concept exists");
                Self::is_ready(user, def)
                    || Self::progress_of(user, cid).state != KnowledgeState::NotStarted
            })''',
    '''.try_fold(true, |acc, cid| {
                let def = Self::find(cid)?;
                let ready = Self::is_ready(user, &def)
                    || Self::progress_of(user, cid).state != KnowledgeState::NotStarted;
                Ok(acc && ready)
            })'''
)

# Fix get_topic position() unwrap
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

# Write the file
Path('backend/src/learning.rs').write_text(s)
print('learning.rs refactor applied')
