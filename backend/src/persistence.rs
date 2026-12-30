use crate::domain::{AttemptRecord, ConceptProgress, KnowledgeState};
use crate::learning::EngineError;
use sqlx::{PgPool, Row};
use uuid::Uuid;

#[derive(Clone)]
pub struct PostgresRepo {
    pool: PgPool,
}

impl PostgresRepo {
    pub fn new(pool: PgPool) -> Self {
        Self { pool }
    }

    pub async fn migrate(&self) -> Result<(), sqlx::Error> {
        sqlx::migrate!("./migrations").run(&self.pool).await?;
        Ok(())
    }

    // Users
    pub async fn find_user_by_email(&self, email: &str) -> Result<Option<UserRow>, EngineError> {
        let row = sqlx::query_as::<_, UserRow>(
            r#"SELECT id, name, email, password_hash, level, topics, last_login_at, created_at, updated_at
               FROM users WHERE email = $1"#
        )
        .bind(email)
        .fetch_optional(&self.pool)
        .await
        .map_err(|e| EngineError::Validation(e.to_string()))?;
        Ok(row)
    }

    pub async fn find_user_by_id(&self, id: Uuid) -> Result<Option<UserRow>, EngineError> {
        let row = sqlx::query_as::<_, UserRow>(
            r#"SELECT id, name, email, password_hash, level, topics, last_login_at, created_at, updated_at
               FROM users WHERE id = $1"#
        )
        .bind(id)
        .fetch_optional(&self.pool)
        .await
        .map_err(|e| EngineError::Validation(e.to_string()))?;
        Ok(row)
    }

    pub async fn create_user(&self, user: &NewUser) -> Result<UserRow, EngineError> {
        let row = sqlx::query_as::<_, UserRow>(
            r#"INSERT INTO users (id, name, email, password_hash, level, topics)
               VALUES ($1, $2, $3, $4, $5, $6)
               RETURNING id, name, email, password_hash, level, topics, last_login_at, created_at, updated_at"#
        )
        .bind(user.id)
        .bind(user.name.clone())
        .bind(user.email.clone())
        .bind(user.password_hash.clone())
        .bind(user.level.clone())
        .bind(&user.topics)
        .fetch_one(&self.pool)
        .await
        .map_err(|e| EngineError::Validation(e.to_string()))?;
        Ok(row)
    }

    pub async fn update_last_login(&self, id: Uuid) -> Result<(), EngineError> {
        sqlx::query("UPDATE users SET last_login_at = NOW() WHERE id = $1")
            .bind(id)
            .execute(&self.pool)
            .await
            .map_err(|e| EngineError::Validation(e.to_string()))?;
        Ok(())
    }

    // Refresh Tokens
    pub async fn create_refresh_token(&self, token: &RefreshTokenRow) -> Result<(), EngineError> {
        sqlx::query(r#"INSERT INTO refresh_tokens (id, user_id, token, expires_at)
               VALUES ($1, $2, $3, $4)"#)
            .bind(token.id)
            .bind(token.user_id)
            .bind(token.token.clone())
            .bind(token.expires_at)
            .execute(&self.pool)
            .await
            .map_err(|e| EngineError::Validation(e.to_string()))?;
        Ok(())
    }

    pub async fn find_refresh_token(&self, token: &str) -> Result<Option<RefreshTokenRow>, EngineError> {
        let row = sqlx::query_as::<_, RefreshTokenRow>(
            r#"SELECT id, user_id, token, expires_at, revoked_at, replaced_by_token, created_at
               FROM refresh_tokens WHERE token = $1"#
        )
        .bind(token)
        .fetch_optional(&self.pool)
        .await
        .map_err(|e| EngineError::Validation(e.to_string()))?;
        Ok(row)
    }

    pub async fn revoke_refresh_token(&self, token: &str, replaced_by: Option<&str>) -> Result<(), EngineError> {
        sqlx::query(r#"UPDATE refresh_tokens SET revoked_at = NOW(), replaced_by_token = $2 WHERE token = $1"#)
            .bind(token)
            .bind(replaced_by)
            .execute(&self.pool)
            .await
            .map_err(|e| EngineError::Validation(e.to_string()))?;
        Ok(())
    }

    pub async fn cleanup_old_refresh_tokens(&self, user_id: Uuid, keep: i64) -> Result<(), EngineError> {
        sqlx::query(r#"UPDATE refresh_tokens
               SET revoked_at = NOW()
               WHERE user_id = $1 AND revoked_at IS NULL AND expires_at > NOW()
               AND id NOT IN (
                   SELECT id FROM refresh_tokens
                   WHERE user_id = $1 AND revoked_at IS NULL
                   ORDER BY created_at DESC
                   LIMIT $2
               )"#)
            .bind(user_id)
            .bind(keep)
            .execute(&self.pool)
            .await
            .map_err(|e| EngineError::Validation(e.to_string()))?;
        Ok(())
    }

    // Concept Progress
    pub async fn get_concept_progress(&self, user_id: Uuid, concept_id: &str) -> Result<Option<ConceptProgressRow>, EngineError> {
        let row = sqlx::query_as::<_, ConceptProgressRow>(
            r#"SELECT user_id, concept_id, state as "state: _", attempts, passes, best_score, last_evaluated_at, created_at, updated_at
               FROM user_concept_progress WHERE user_id = $1 AND concept_id = $2"#
        )
        .bind(user_id)
        .bind(concept_id)
        .fetch_optional(&self.pool)
        .await
        .map_err(|e| EngineError::Validation(e.to_string()))?;
        Ok(row)
    }

    pub async fn upsert_concept_progress(&self, user_id: Uuid, progress: &ConceptProgress) -> Result<(), EngineError> {
        sqlx::query(r#"INSERT INTO user_concept_progress (user_id, concept_id, state, attempts, passes, best_score, last_evaluated_at)
               VALUES ($1, $2, $3, $4, $5, $6, $7)
               ON CONFLICT (user_id, concept_id) DO UPDATE SET
                   state = EXCLUDED.state,
                   attempts = EXCLUDED.attempts,
                   passes = EXCLUDED.passes,
                   best_score = EXCLUDED.best_score,
                   last_evaluated_at = EXCLUDED.last_evaluated_at,
                   updated_at = NOW()"#)
            .bind(user_id)
            .bind(progress.concept_id.clone())
            .bind(progress.state.as_str())
            .bind(progress.attempts as i32)
            .bind(progress.passes as i32)
            .bind(progress.best_score as i32)
            .bind(progress.last_evaluated_at)
            .execute(&self.pool)
            .await
            .map_err(|e| EngineError::Validation(e.to_string()))?;
        Ok(())
    }

    pub async fn list_concept_progress(&self, user_id: Uuid) -> Result<Vec<ConceptProgressRow>, EngineError> {
        let rows = sqlx::query_as::<_, ConceptProgressRow>(
            r#"SELECT user_id, concept_id, state as "state: _", attempts, passes, best_score, last_evaluated_at, created_at, updated_at
               FROM user_concept_progress WHERE user_id = $1"#
        )
        .bind(user_id)
        .fetch_all(&self.pool)
        .await
        .map_err(|e| EngineError::Validation(e.to_string()))?;
        Ok(rows)
    }

    // Attempts
    pub async fn create_attempt(&self, attempt: &AttemptRecord) -> Result<(), EngineError> {
        sqlx::query(r#"INSERT INTO user_attempts (id, user_id, concept_id, question, answer, score, passed, evaluated_at)
               VALUES ($1, $2, $3, $4, $5, $6, $7, $8)"#)
            .bind(Uuid::new_v4())
            .bind(attempt.user_id)
            .bind(attempt.concept_id.clone())
            .bind(attempt.question.clone())
            .bind(attempt.answer.clone())
            .bind(attempt.score as i32)
            .bind(attempt.passed)
            .bind(attempt.evaluated_at)
            .execute(&self.pool)
            .await
            .map_err(|e| EngineError::Validation(e.to_string()))?;
        Ok(())
    }

    pub async fn count_attempts(&self, user_id: Uuid) -> Result<i64, EngineError> {
        let row = sqlx::query("SELECT COUNT(*) as count FROM user_attempts WHERE user_id = $1")
            .bind(user_id)
            .fetch_one(&self.pool)
            .await
            .map_err(|e| EngineError::Validation(e.to_string()))?;
        Ok(row.get::<Option<i64>, _>("count").unwrap_or(0))
    }

    // Goals
    pub async fn upsert_goal(&self, user_id: Uuid, objective: &str) -> Result<(), EngineError> {
        sqlx::query(r#"INSERT INTO user_goals (user_id, objective) VALUES ($1, $2)
               ON CONFLICT (user_id) DO UPDATE SET objective = EXCLUDED.objective, updated_at = NOW()"#)
            .bind(user_id)
            .bind(objective)
            .execute(&self.pool)
            .await
            .map_err(|e| EngineError::Validation(e.to_string()))?;
        Ok(())
    }

    pub async fn get_goal(&self, user_id: Uuid) -> Result<Option<String>, EngineError> {
        let row = sqlx::query("SELECT objective FROM user_goals WHERE user_id = $1")
            .bind(user_id)
            .fetch_optional(&self.pool)
            .await
            .map_err(|e| EngineError::Validation(e.to_string()))?;
        Ok(row.map(|r| r.get("objective")))
    }

    // Tracks
    pub async fn upsert_track(&self, user_id: Uuid, track_id: &str) -> Result<(), EngineError> {
        sqlx::query(r#"INSERT INTO user_tracks (user_id, track_id) VALUES ($1, $2)
               ON CONFLICT (user_id) DO UPDATE SET track_id = EXCLUDED.track_id, selected_at = NOW()"#)
            .bind(user_id)
            .bind(track_id)
            .execute(&self.pool)
            .await
            .map_err(|e| EngineError::Validation(e.to_string()))?;
        Ok(())
    }

    pub async fn get_track(&self, user_id: Uuid) -> Result<Option<String>, EngineError> {
        let row = sqlx::query("SELECT track_id FROM user_tracks WHERE user_id = $1")
            .bind(user_id)
            .fetch_optional(&self.pool)
            .await
            .map_err(|e| EngineError::Validation(e.to_string()))?;
        Ok(row.map(|r| r.get("track_id")))
    }
}

// Row structs
#[derive(Debug, sqlx::FromRow)]
pub struct UserRow {
    pub id: Uuid,
    pub name: String,
    pub email: String,
    pub password_hash: String,
    pub level: String,
    pub topics: Vec<String>,
    pub last_login_at: Option<chrono::DateTime<chrono::Utc>>,
    pub created_at: chrono::DateTime<chrono::Utc>,
    pub updated_at: chrono::DateTime<chrono::Utc>,
}

#[derive(Debug)]
pub struct NewUser {
    pub id: Uuid,
    pub name: String,
    pub email: String,
    pub password_hash: String,
    pub level: String,
    pub topics: Vec<String>,
}

#[derive(Debug, sqlx::FromRow)]
pub struct RefreshTokenRow {
    pub id: Uuid,
    pub user_id: Uuid,
    pub token: String,
    pub expires_at: chrono::DateTime<chrono::Utc>,
    pub revoked_at: Option<chrono::DateTime<chrono::Utc>>,
    pub replaced_by_token: Option<String>,
    pub created_at: chrono::DateTime<chrono::Utc>,
}

#[derive(Debug, sqlx::FromRow)]
pub struct ConceptProgressRow {
    pub user_id: Uuid,
    pub concept_id: String,
    #[sqlx(rename = "state")]
    pub state: String,
    pub attempts: i32,
    pub passes: i32,
    pub best_score: i32,
    pub last_evaluated_at: Option<chrono::DateTime<chrono::Utc>>,
    pub created_at: chrono::DateTime<chrono::Utc>,
    pub updated_at: chrono::DateTime<chrono::Utc>,
}