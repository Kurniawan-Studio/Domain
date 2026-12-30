use crate::domain::{Concept, ConceptProgress, KnowledgeState};
use serde::Serialize;
use std::collections::{HashMap, HashSet};

#[derive(Debug, Clone, Serialize)]
pub struct GraphNode {
    pub id: String,
    pub title: String,
    pub track: String,
    pub state: KnowledgeState,
    pub ready: bool,
    pub blocked_by: Vec<String>,
}

#[derive(Debug, Clone, Serialize)]
pub struct GraphEdge {
    pub from: String,
    pub to: String,
    pub kind: &'static str,
}

fn state_of(progress: &HashMap<String, ConceptProgress>, id: &str) -> KnowledgeState {
    progress
        .get(id)
        .map(|p| p.state)
        .unwrap_or(KnowledgeState::NotStarted)
}

pub fn snapshot(
    concepts: &[Concept],
    progress: &HashMap<String, ConceptProgress>,
) -> (Vec<GraphNode>, Vec<GraphEdge>) {
    let mut edges = Vec::new();
    let mut nodes = Vec::with_capacity(concepts.len());

    for concept in concepts {
        let mut blocked_by = Vec::new();
        for pre in concept.prerequisites {
            edges.push(GraphEdge {
                from: (*pre).to_string(),
                to: concept.id.to_string(),
                kind: "prerequisite",
            });
            if !matches!(
                state_of(progress, pre),
                KnowledgeState::Tentative | KnowledgeState::Mastered
            ) {
                blocked_by.push((*pre).to_string());
            }
        }
        nodes.push(GraphNode {
            id: concept.id.to_string(),
            title: concept.title.to_string(),
            track: concept.track.to_string(),
            state: state_of(progress, concept.id),
            ready: blocked_by.is_empty(),
            blocked_by,
        });
    }

    (nodes, edges)
}

/// Topological prerequisite path to a target concept, excluding concepts the
/// learner has already mastered. Cycles are guarded against defensively.
pub fn learning_path(
    concepts: &[Concept],
    mastered: &HashSet<String>,
    target: &str,
) -> Option<Vec<String>> {
    let by_id: HashMap<&str, &Concept> = concepts.iter().map(|c| (c.id, c)).collect();
    if !by_id.contains_key(target) {
        return None;
    }

    fn visit(
        id: &str,
        by_id: &HashMap<&str, &Concept>,
        mastered: &HashSet<String>,
        visited: &mut HashSet<String>,
        stack: &mut HashSet<String>,
        out: &mut Vec<String>,
    ) {
        if visited.contains(id) || stack.contains(id) {
            return;
        }
        stack.insert(id.to_string());
        if let Some(concept) = by_id.get(id) {
            for pre in concept.prerequisites {
                visit(pre, by_id, mastered, visited, stack, out);
            }
        }
        stack.remove(id);
        visited.insert(id.to_string());
        if !mastered.contains(id) {
            out.push(id.to_string());
        }
    }

    let mut out = Vec::new();
    visit(
        target,
        &by_id,
        mastered,
        &mut HashSet::new(),
        &mut HashSet::new(),
        &mut out,
    );
    Some(out)
}
