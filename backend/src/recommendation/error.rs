use std::fmt;

/// Errors returned by the recommendation engine. Callers (usually the
/// HTTP layer) map these to a 422 response; the engine itself never
/// panics on untrusted input.
#[derive(Debug, Clone, PartialEq)]
pub enum RecoError {
    InvalidConfig(String),
    InvalidSignal(String),
    InvalidInput(String),
}

impl fmt::Display for RecoError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            RecoError::InvalidConfig(msg) => write!(f, "invalid ranking config: {msg}"),
            RecoError::InvalidSignal(msg) => write!(f, "invalid signal: {msg}"),
            RecoError::InvalidInput(msg) => write!(f, "invalid input: {msg}"),
        }
    }
}

impl std::error::Error for RecoError {}
