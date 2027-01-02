use crate::domain::{AttemptRecord, CodeProgress, ConceptProgress};
use crate::learning::EngineError;
use chrono::{DateTime, Utc};
use sqlx::{PgPool, Row};
use uuid::Uuid;

fn epoch_to_datetime(secs: i64) -> Option<DateTime<Utc>> {
    if secs <= 0 {
        None
    } else {
        DateTime::<Utc>::from_timestamp(secs, 0)
    }
}

#[derive(Clone)]
pub struct PostgresRepo {
    pool: PgPool,
}

impl PostgresRepo {
    pub fn new(pool: PgPool) -> Self {
        Self { pool }
    }

    pub async fn migrate(&self) -> Result<(), sqlx::Error> {
        // Only run migrations if explicitly enabled (not on Vercel serverless cold starts)
        if std::env::var("RUN_MIGRATIONS").ok().as_deref() == Some("1") {
            sqlx::migrate!("./migrations").run(&self.pool).await?;
        }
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
        .map_err(EngineError::from)?;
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
        .map_err(EngineError::from)?;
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
        .map_err(EngineError::from)?;
        Ok(row)
    }

    pub async fn update_last_login(&self, id: Uuid) -> Result<(), EngineError> {
        sqlx::query("UPDATE users SET last_login_at = NOW() WHERE id = $1")
            .bind(id)
            .execute(&self.pool)
            .await
            .map_err(EngineError::from)?;
        Ok(())
    }

    // Refresh Tokens
    pub async fn create_refresh_token(&self, token: &RefreshTokenRow) -> Result<(), EngineError> {
        sqlx::query(
            r#"INSERT INTO refresh_tokens (id, user_id, token, expires_at)
               VALUES ($1, $2, $3, $4)"#,
        )
        .bind(token.id)
        .bind(token.user_id)
        .bind(token.token.clone())
        .bind(token.expires_at)
        .execute(&self.pool)
        .await
        .map_err(EngineError::from)?;
        Ok(())
    }

    pub async fn find_refresh_token(
        &self,
        token: &str,
    ) -> Result<Option<RefreshTokenRow>, EngineError> {
        let row = sqlx::query_as::<_, RefreshTokenRow>(
            r#"SELECT id, user_id, token, expires_at, revoked_at, replaced_by_token, created_at
               FROM refresh_tokens WHERE token = $1"#,
        )
        .bind(token)
        .fetch_optional(&self.pool)
        .await
        .map_err(EngineError::from)?;
        Ok(row)
    }

    pub async fn revoke_refresh_token(
        &self,
        token: &str,
        replaced_by: Option<&str>,
    ) -> Result<(), EngineError> {
        sqlx::query(r#"UPDATE refresh_tokens SET revoked_at = NOW(), replaced_by_token = $2 WHERE token = $1"#)
            .bind(token)
            .bind(replaced_by)
            .execute(&self.pool)
            .await
            .map_err(EngineError::from)?;
        Ok(())
    }

    pub async fn cleanup_old_refresh_tokens(
        &self,
        user_id: Uuid,
        keep: i64,
    ) -> Result<(), EngineError> {
        sqlx::query(
            r#"UPDATE refresh_tokens
               SET revoked_at = NOW()
               WHERE user_id = $1 AND revoked_at IS NULL AND expires_at > NOW()
               AND id NOT IN (
                   SELECT id FROM refresh_tokens
                   WHERE user_id = $1 AND revoked_at IS NULL
                   ORDER BY created_at DESC
                   LIMIT $2
               )"#,
        )
        .bind(user_id)
        .bind(keep)
        .execute(&self.pool)
        .await
        .map_err(EngineError::from)?;
        Ok(())
    }

    // Concept Progress
    pub async fn get_concept_progress(
        &self,
        user_id: Uuid,
        concept_id: &str,
    ) -> Result<Option<ConceptProgressRow>, EngineError> {
        let row = sqlx::query_as::<_, ConceptProgressRow>(
            r#"SELECT user_id, concept_id, state::text AS state, attempts, passes, best_score, last_evaluated_at, interval_minutes, ease_factor, repetitions, last_reviewed, created_at, updated_at
               FROM user_concept_progress WHERE user_id = $1 AND concept_id = $2"#
        )
        .bind(user_id)
        .bind(concept_id)
        .fetch_optional(&self.pool)
        .await
        .map_err(EngineError::from)?;
        Ok(row)
    }

    pub async fn upsert_concept_progress(
        &self,
        user_id: Uuid,
        progress: &ConceptProgress,
    ) -> Result<(), EngineError> {
        sqlx::query(r#"INSERT INTO user_concept_progress (user_id, concept_id, state, attempts, passes, best_score, last_evaluated_at, interval_minutes, ease_factor, repetitions, last_reviewed)
               VALUES ($1, $2, $3::knowledge_state, $4, $5, $6, $7, $8, $9, $10, $11)
               ON CONFLICT (user_id, concept_id) DO UPDATE SET
                   state = EXCLUDED.state,
                   attempts = EXCLUDED.attempts,
                   passes = EXCLUDED.passes,
                   best_score = EXCLUDED.best_score,
                   last_evaluated_at = EXCLUDED.last_evaluated_at,
                   interval_minutes = EXCLUDED.interval_minutes,
                   ease_factor = EXCLUDED.ease_factor,
                   repetitions = EXCLUDED.repetitions,
                   last_reviewed = EXCLUDED.last_reviewed,
                   updated_at = NOW()"#)
            .bind(user_id)
            .bind(progress.concept_id.clone())
            .bind(progress.state.as_str())
            .bind(progress.attempts as i32)
            .bind(progress.passes as i32)
            .bind(progress.best_score as i32)
            .bind(epoch_to_datetime(progress.last_evaluated_at))
            .bind(progress.interval_minutes)
            .bind(progress.ease_factor)
            .bind(progress.repetitions as i32)
            .bind(progress.last_reviewed)
            .execute(&self.pool)
            .await
            .map_err(EngineError::from)?;
        Ok(())
    }

    pub async fn list_concept_progress(
        &self,
        user_id: Uuid,
    ) -> Result<Vec<ConceptProgressRow>, EngineError> {
        let rows = sqlx::query_as::<_, ConceptProgressRow>(
            r#"SELECT user_id, concept_id, state::text AS state, attempts, passes, best_score, last_evaluated_at, interval_minutes, ease_factor, repetitions, last_reviewed, created_at, updated_at
               FROM user_concept_progress WHERE user_id = $1"#
        )
        .bind(user_id)
        .fetch_all(&self.pool)
        .await
        .map_err(EngineError::from)?;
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
            .bind(epoch_to_datetime(attempt.evaluated_at).unwrap_or_else(Utc::now))
            .execute(&self.pool)
            .await
            .map_err(EngineError::from)?;
        Ok(())
    }

    /// Most recent attempts for analytics. Ordered newest first.
    pub async fn list_attempts(
        &self,
        user_id: Uuid,
        limit: i64,
    ) -> Result<Vec<AttemptRecord>, EngineError> {
        let rows = sqlx::query(
            r#"SELECT user_id, concept_id, question, answer, score, passed, evaluated_at
               FROM user_attempts WHERE user_id = $1
               ORDER BY evaluated_at DESC LIMIT $2"#,
        )
        .bind(user_id)
        .bind(limit.clamp(1, 2000))
        .fetch_all(&self.pool)
        .await
        .map_err(EngineError::from)?;

        Ok(rows
            .into_iter()
            .map(|row| {
                let evaluated_at: Option<DateTime<Utc>> = row.get("evaluated_at");
                AttemptRecord {
                    user_id: row.get("user_id"),
                    concept_id: row.get("concept_id"),
                    question: row.get("question"),
                    answer: row.get("answer"),
                    score: row.get::<i32, _>("score").max(0) as u32,
                    passed: row.get("passed"),
                    evaluated_at: evaluated_at.map(|dt| dt.timestamp()).unwrap_or(0),
                }
            })
            .collect())
    }

    pub async fn count_attempts(&self, user_id: Uuid) -> Result<i64, EngineError> {
        let row = sqlx::query("SELECT COUNT(*) as count FROM user_attempts WHERE user_id = $1")
            .bind(user_id)
            .fetch_one(&self.pool)
            .await
            .map_err(EngineError::from)?;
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
            .map_err(EngineError::from)?;
        Ok(())
    }

    pub async fn get_goal(&self, user_id: Uuid) -> Result<Option<String>, EngineError> {
        let row = sqlx::query("SELECT objective FROM user_goals WHERE user_id = $1")
            .bind(user_id)
            .fetch_optional(&self.pool)
            .await
            .map_err(EngineError::from)?;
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
            .map_err(EngineError::from)?;
        Ok(())
    }

    /// Remove only the track selection. Concept progress rows are
    /// deliberately untouched: re-selecting the track resumes exactly
    /// where the learner left off.
    pub async fn delete_track(&self, user_id: Uuid, track_id: &str) -> Result<(), EngineError> {
        sqlx::query("DELETE FROM user_tracks WHERE user_id = $1 AND track_id = $2")
            .bind(user_id)
            .bind(track_id)
            .execute(&self.pool)
            .await
            .map_err(EngineError::from)?;
        Ok(())
    }

    pub async fn get_track(&self, user_id: Uuid) -> Result<Option<String>, EngineError> {
        let row = sqlx::query("SELECT track_id FROM user_tracks WHERE user_id = $1")
            .bind(user_id)
            .fetch_optional(&self.pool)
            .await
            .map_err(EngineError::from)?;
        Ok(row.map(|r| r.get("track_id")))
    }

    // Topic views (material-first gate)
    pub async fn record_topic_view(
        &self,
        user_id: Uuid,
        topic_id: &str,
    ) -> Result<(), EngineError> {
        sqlx::query(
            r#"INSERT INTO user_topic_views (user_id, topic_id) VALUES ($1, $2)
               ON CONFLICT (user_id, topic_id) DO UPDATE SET viewed_at = NOW()"#,
        )
        .bind(user_id)
        .bind(topic_id)
        .execute(&self.pool)
        .await
        .map_err(EngineError::from)?;
        Ok(())
    }

    pub async fn list_topic_views(&self, user_id: Uuid) -> Result<Vec<String>, EngineError> {
        let rows = sqlx::query_scalar::<_, String>(
            "SELECT topic_id FROM user_topic_views WHERE user_id = $1",
        )
        .bind(user_id)
        .fetch_all(&self.pool)
        .await
        .map_err(EngineError::from)?;
        Ok(rows)
    }

    // Code learning preference + code practice progress
    pub async fn get_code_learning(&self, user_id: Uuid) -> Result<bool, EngineError> {
        let value =
            sqlx::query_scalar::<_, Option<bool>>("SELECT code_learning FROM users WHERE id = $1")
                .bind(user_id)
                .fetch_optional(&self.pool)
                .await
                .map_err(EngineError::from)?;
        Ok(value.flatten().unwrap_or(true))
    }

    pub async fn list_code_progress(
        &self,
        user_id: Uuid,
    ) -> Result<Vec<CodeProgress>, EngineError> {
        let rows = sqlx::query_as::<_, CodeProgress>(
            r#"SELECT topic_id, attempts, passes, best_score, passed
               FROM user_code_progress WHERE user_id = $1"#,
        )
        .bind(user_id)
        .fetch_all(&self.pool)
        .await
        .map_err(EngineError::from)?;
        Ok(rows)
    }

    #[allow(clippy::too_many_arguments)]
    pub async fn record_code_attempt(
        &self,
        user_id: Uuid,
        topic_id: &str,
        language: &str,
        code: &str,
        score: u32,
        passed: bool,
        missing: &[String],
    ) -> Result<CodeProgress, EngineError> {
        let mut tx = self.pool.begin().await.map_err(EngineError::from)?;
        let progress = sqlx::query_as::<_, CodeProgress>(
            r#"INSERT INTO user_code_progress
                   (user_id, topic_id, attempts, passes, best_score, passed, last_submitted_at)
               VALUES ($1, $2, 1, $3, $4, $5, NOW())
               ON CONFLICT (user_id, topic_id) DO UPDATE SET
                   attempts = user_code_progress.attempts + 1,
                   passes = user_code_progress.passes + EXCLUDED.passes,
                   best_score = GREATEST(user_code_progress.best_score, EXCLUDED.best_score),
                   passed = user_code_progress.passed OR EXCLUDED.passed,
                   last_submitted_at = NOW(),
                   updated_at = NOW()
               RETURNING topic_id, attempts, passes, best_score, passed"#,
        )
        .bind(user_id)
        .bind(topic_id)
        .bind(if passed { 1_i32 } else { 0_i32 })
        .bind(score as i32)
        .bind(passed)
        .fetch_one(&mut *tx)
        .await
        .map_err(EngineError::from)?;

        let missing_json = serde_json::to_value(missing).unwrap_or_else(|_| serde_json::json!([]));
        sqlx::query(
            r#"INSERT INTO user_code_attempts
                   (user_id, topic_id, language, code, score, passed, missing_elements)
               VALUES ($1, $2, $3, $4, $5, $6, $7)"#,
        )
        .bind(user_id)
        .bind(topic_id)
        .bind(language)
        .bind(code)
        .bind(score as i32)
        .bind(passed)
        .bind(missing_json)
        .execute(&mut *tx)
        .await
        .map_err(EngineError::from)?;

        tx.commit().await.map_err(EngineError::from)?;
        Ok(progress)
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
    pub interval_minutes: i64,
    pub ease_factor: f32,
    pub repetitions: i32,
    pub last_reviewed: Option<chrono::DateTime<chrono::Utc>>,
    pub created_at: chrono::DateTime<chrono::Utc>,
    pub updated_at: chrono::DateTime<chrono::Utc>,
}
