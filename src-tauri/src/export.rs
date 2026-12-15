use std::{fs::OpenOptions, io::Write};
use tauri_plugin_dialog::DialogExt;

#[tauri::command]
pub async fn save_bin(app: tauri::AppHandle, filename: String, bytes: Vec<u8>) -> Result<bool, String> {
    if bytes.is_empty() || bytes.len() > 16 * 1024 * 1024 {
        return Err("BIN export must be between 1 byte and 16 MiB".into());
    }
    if filename.len() > 240 || !filename.to_ascii_lowercase().ends_with(".bin")
        || filename.chars().any(|c| c == '/' || c == '\\' || c.is_control()) {
        return Err("Invalid BIN filename".into());
    }
    let Some(chosen) = app.dialog().file().set_file_name(filename)
        .add_filter("Watch face BIN", &["bin"]).blocking_save_file() else { return Ok(false); };
    let path = chosen.into_path().map_err(|e| e.to_string())?;
    if !path.extension().and_then(|s| s.to_str()).is_some_and(|s| s.eq_ignore_ascii_case("bin")) {
        return Err("Choose a .bin filename".into());
    }
    // Never replace an existing file, including a source or symlink.
    let mut file = OpenOptions::new().write(true).create_new(true).open(&path)
        .map_err(|e| format!("Cannot create file (choose a new name): {e}"))?;
    if let Err(e) = file.write_all(&bytes).and_then(|_| file.sync_all()) {
        drop(file);
        // Preserve the error; do not delete a path that might have changed concurrently.
        return Err(format!("Export incomplete; discard the partial output: {e}"));
    }
    Ok(true)
}

// Project files are self-contained editable documents, not device payloads.
#[tauri::command]
pub async fn save_studio_project(app: tauri::AppHandle, filename: String, json: String) -> Result<bool, String> {
    if json.is_empty() || json.len() > 36 * 1024 * 1024 {
        return Err("Project must be between 1 byte and 36 MiB".into());
    }
    if filename.len() > 240 || !filename.to_ascii_lowercase().ends_with(".chronocraft.json")
        || filename.chars().any(|c| c == '/' || c == '\\' || c.is_control()) {
        return Err("Invalid project filename".into());
    }
    tauri::async_runtime::spawn_blocking(move || {
        let Some(chosen) = app.dialog().file().set_file_name(filename)
            .add_filter("ChronoCraft project", &["json"]).blocking_save_file() else { return Ok(false); };
        let path = chosen.into_path().map_err(|e| e.to_string())?;
        if !path.file_name().and_then(|s| s.to_str()).is_some_and(|s| s.to_ascii_lowercase().ends_with(".chronocraft.json")) {
            return Err("Choose a .chronocraft.json filename".into());
        }
        let mut file = OpenOptions::new().write(true).create_new(true).open(&path)
            .map_err(|e| format!("Cannot create project (choose a new name): {e}"))?;
        file.write_all(json.as_bytes()).and_then(|_| file.sync_all())
            .map_err(|e| format!("Project export incomplete; discard partial file: {e}"))?;
        Ok(true)
    }).await.map_err(|e| format!("Project save worker failed: {e}"))?
}
