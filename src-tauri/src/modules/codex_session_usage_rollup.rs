const SESSION_USAGE_ROLLUP: crate::modules::usage_rollup::Rollup =
    crate::modules::usage_rollup::Rollup {
        source: "session_usage_events",
        prefix: "session_usage_v1",
        width: 60,
        dimensions: &["instance_id", "instance_name", "model", "file_path"],
        metrics: &[
            crate::modules::usage_rollup::Metric {
                name: "input_tokens",
                expression: "MAX($input_tokens,0)",
                real: false,
            },
            crate::modules::usage_rollup::Metric {
                name: "cached_input_tokens",
                expression: "MAX($cached_input_tokens,0)",
                real: false,
            },
            crate::modules::usage_rollup::Metric {
                name: "output_tokens",
                expression: "MAX($output_tokens,0)",
                real: false,
            },
            crate::modules::usage_rollup::Metric {
                name: "reasoning_output_tokens",
                expression: "COALESCE($reasoning_output_tokens,0)",
                real: false,
            },
            crate::modules::usage_rollup::Metric {
                name: "reasoning_known",
                expression: "($reasoning_output_tokens IS NOT NULL)",
                real: false,
            },
        ],
    };

// Only the derived projections need rebuilding. Preserve the original events
// (including those whose logs are no longer on disk) and active rewrite backups.
fn ensure_reasoning_column(
    conn: &Connection,
    rollup: &crate::modules::usage_rollup::Rollup,
) -> Result<(), String> {
    let table = rollup.source;
    let p = rollup.prefix;
    let tx = conn.unchecked_transaction().map_err(|e| e.to_string())?;
    let exists: bool = tx.query_row(
        "SELECT EXISTS(SELECT 1 FROM pragma_table_info(?1) WHERE name='reasoning_output_tokens')",
        [table], |row| row.get(0),
    ).map_err(|e| e.to_string())?;
    if !exists {
        tx.execute_batch(&format!(
            "ALTER TABLE {table} ADD COLUMN reasoning_output_tokens INTEGER;
             DROP TRIGGER IF EXISTS {p}_insert;
             DROP TRIGGER IF EXISTS {p}_before_update;
             DROP TRIGGER IF EXISTS {p}_after_update;
             DROP TRIGGER IF EXISTS {p}_delete;
             DROP TABLE IF EXISTS {p}_members;
             DROP TABLE IF EXISTS {p}_buckets;
             DROP TABLE IF EXISTS {p}_state;"
        ))
        .map_err(|e| e.to_string())?;
    }
    tx.commit().map_err(|e| e.to_string())
}

fn schedule_session_rollup_backfill(path: PathBuf) {
    crate::modules::background_maintenance::schedule(
        format!("session-rollup:{}", path.display()),
        move || {
            // Session import owns this lane while writing a bounded parse batch.
            let Ok(_guard) = sync_lock().try_lock() else {
                return Ok(false);
            };
            let conn =
                Connection::open_with_flags(&path, rusqlite::OpenFlags::SQLITE_OPEN_READ_WRITE)
                    .map_err(|e| e.to_string())?;
            conn.busy_timeout(std::time::Duration::from_millis(10))
                .map_err(|e| e.to_string())?;
            if !cleanup_rewrite_batch(&conn)? {
                return Ok(false);
            }
            if !SESSION_REWRITE_ROLLUP
                .batch(&conn)
                .map_err(|e| e.to_string())?
            {
                return Ok(false);
            }
            let done = SESSION_USAGE_ROLLUP
                .batch(&conn)
                .map_err(|e| e.to_string())?;
            Ok(done)
        },
    );
}
