#!/usr/bin/env python3
"""Fix callers of chapter_ready and topic_ready to handle Result<bool, EngineError>."""
import re
from pathlib import Path

p = Path('backend/src/learning.rs')
s = p.read_text()

# Fix line 919: topic_ready calls chapter_ready
s = s.replace(
    'if !Self::chapter_ready(user, track, chapter_idx) {',
    'if !Self::chapter_ready(user, track, chapter_idx)? {'
)

# Fix line 1034: list_tracks calls chapter_ready
s = s.replace(
    'let ready = Self::chapter_ready(&user, track, ci);',
    'let ready = Self::chapter_ready(&user, track, ci)?;'
)

# Fix line 1049: list_tracks calls topic_ready
# This is inside a TrackDetail construction, need to handle Result
# The context is: ready: Self::topic_ready(&user, track, ci, ti),
# We need to await it or use ? but it's not async
# Since list_tracks is not async but returns Result, we can use ?
s = s.replace(
    'ready: Self::topic_ready(&user, track, ci, ti),',
    'ready: Self::topic_ready(&user, track, ci, ti)?,'
)

# Fix line 1106: get_topic calls topic_ready
s = s.replace(
    'if !Self::topic_ready(&user, track, ci, ti) {',
    'if !Self::topic_ready(&user, track, ci, ti)? {'
)

# Also check topic_state - it uses topic_ready logic internally but doesn't call it directly
# Actually topic_state uses CATALOG.iter().find() which is fine

Path('backend/src/learning.rs').write_text(s)
print('callers fixed')