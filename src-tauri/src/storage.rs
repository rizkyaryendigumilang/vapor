use std::fs;
use std::path::{Path, PathBuf};

/// Sanitize a storage key to prevent path traversal or invalid Windows filenames.
pub fn sanitize_key(key: &str) -> Result<String, String> {
    let trimmed = key.trim();
    if trimmed.is_empty() || trimmed.len() > 128 {
        return Err("Storage key must be 1..=128 characters".to_string());
    }
    if !trimmed
        .chars()
        .all(|c| c.is_ascii_alphanumeric() || c == '_' || c == '-' || c == '.')
        || trimmed.contains("..")
    {
        return Err(format!("Invalid storage key: {trimmed}"));
    }
    Ok(trimmed.to_string())
}

/// Resolve portable data directory if `portable.flag`, `vapor.portable`, or `VAPOR_PORTABLE=1` is present.
pub fn resolve_portable_dir(exe_dir: &Path, subdir: &str) -> Option<PathBuf> {
    let env_portable = std::env::var("VAPOR_PORTABLE")
        .map(|v| matches!(v.trim().to_ascii_lowercase().as_str(), "1" | "true" | "yes"))
        .unwrap_or(false);
    if env_portable
        || exe_dir.join("portable.flag").is_file()
        || exe_dir.join("vapor.portable").is_file()
    {
        return Some(exe_dir.join("data").join(subdir));
    }
    None
}

/// Single cross-platform app directory resolver for storage, covers, and backups.
/// Uses `<exe_dir>/data/<subdir>` in Portable Mode, otherwise standard OS AppData/XDG path.
pub fn resolve_app_dir(subdir: &str) -> PathBuf {
    if let Ok(exe) = std::env::current_exe() {
        if let Some(exe_dir) = exe.parent() {
            if let Some(portable) = resolve_portable_dir(exe_dir, subdir) {
                return portable;
            }
        }
    }

    #[cfg(windows)]
    {
        if let Ok(app_data) = std::env::var("APPDATA") {
            if !app_data.trim().is_empty() {
                return PathBuf::from(app_data).join("VaporLauncher").join(subdir);
            }
        }
    }

    #[cfg(target_os = "macos")]
    {
        if let Ok(home) = std::env::var("HOME") {
            if !home.trim().is_empty() {
                return PathBuf::from(home)
                    .join("Library")
                    .join("Application Support")
                    .join("VaporLauncher")
                    .join(subdir);
            }
        }
    }

    #[cfg(all(not(windows), not(target_os = "macos")))]
    {
        if let Ok(xdg) = std::env::var("XDG_DATA_HOME") {
            if !xdg.trim().is_empty() {
                return PathBuf::from(xdg).join("vapor-launcher").join(subdir);
            }
        }
        if let Ok(home) = std::env::var("HOME") {
            if !home.trim().is_empty() {
                return PathBuf::from(home)
                    .join(".local")
                    .join("share")
                    .join("vapor-launcher")
                    .join(subdir);
            }
        }
    }

    std::env::current_exe()
        .ok()
        .and_then(|p| p.parent().map(|d| d.join(subdir)))
        .unwrap_or_else(|| PathBuf::from(subdir))
}

pub fn resolve_storage_dir() -> PathBuf {
    resolve_app_dir("storage")
}

/// Probe legacy Neutralino `.storage/<key>.neustorage` files so existing libraries migrate automatically.
fn find_legacy_neustorage(safe_key: &str) -> Option<PathBuf> {
    let file_name = format!("{safe_key}.neustorage");
    let mut candidates: Vec<PathBuf> = Vec::new();

    if let Ok(exe) = std::env::current_exe() {
        if let Some(dir) = exe.parent() {
            candidates.push(dir.join(".storage").join(&file_name));
            if let Some(parent) = dir.parent() {
                candidates.push(
                    parent
                        .join("Vapor-Launcher-Win64")
                        .join(".storage")
                        .join(&file_name),
                );
            }
        }
    }

    if let Ok(cwd) = std::env::current_dir() {
        candidates.push(
            cwd.join("dist")
                .join("Vapor-Launcher-Win64")
                .join(".storage")
                .join(&file_name),
        );
        candidates.push(cwd.join(".storage").join(&file_name));
        if let Some(parent) = cwd.parent() {
            candidates.push(
                parent
                    .join("dist")
                    .join("Vapor-Launcher-Win64")
                    .join(".storage")
                    .join(&file_name),
            );
        }
    }

    candidates.into_iter().find(|p| p.is_file())
}

/// Read key from a given storage root (with optional legacy migration).
pub fn read_key_from(root: &Path, key: &str, allow_legacy_import: bool) -> Result<Option<String>, String> {
    let safe_key = sanitize_key(key)?;
    let target = root.join(format!("{safe_key}.json"));

    if target.is_file() {
        return fs::read_to_string(&target)
            .map(Some)
            .map_err(|e| format!("Failed reading storage key {safe_key}: {e}"));
    }

    if allow_legacy_import {
        if let Some(legacy_path) = find_legacy_neustorage(&safe_key) {
            if let Ok(content) = fs::read_to_string(&legacy_path) {
                if !content.trim().is_empty() {
                    let _ = write_key_to(root, &safe_key, &content);
                    return Ok(Some(content));
                }
            }
        }
    }

    Ok(None)
}

/// Atomically write value to `<root>/<safe_key>.json` via temp file + rename.
pub fn write_key_to(root: &Path, key: &str, value: &str) -> Result<(), String> {
    let safe_key = sanitize_key(key)?;
    fs::create_dir_all(root).map_err(|e| format!("Failed creating storage dir: {e}"))?;

    let target = root.join(format!("{safe_key}.json"));
    let tmp = root.join(format!("{safe_key}.json.tmp"));

    fs::write(&tmp, value.as_bytes()).map_err(|e| format!("Failed writing temp file: {e}"))?;
    if target.exists() {
        let _ = fs::remove_file(&target);
    }
    fs::rename(&tmp, &target).map_err(|e| format!("Failed committing storage file: {e}"))?;
    Ok(())
}

#[tauri::command]
pub fn storage_get(key: String) -> Result<Option<String>, String> {
    let dir = resolve_storage_dir();
    read_key_from(&dir, &key, true)
}

#[tauri::command]
pub fn storage_set(key: String, value: String) -> Result<(), String> {
    let dir = resolve_storage_dir();
    write_key_to(&dir, &key, &value)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn rejects_path_traversal_keys() {
        assert!(sanitize_key("../evil").is_err());
        assert!(sanitize_key("foo\\bar").is_err());
        assert!(sanitize_key("").is_err());
        assert_eq!(sanitize_key("vapor_games").unwrap(), "vapor_games");
    }

    #[test]
    fn roundtrips_atomic_write_and_read() {
        let dir = std::env::temp_dir().join(format!("vapor_test_storage_{}", std::process::id()));
        let _ = fs::remove_dir_all(&dir);

        write_key_to(&dir, "vapor_games", r#"[{"id":"1","title":"Test"}]"#).unwrap();
        let loaded = read_key_from(&dir, "vapor_games", false).unwrap();
        assert_eq!(loaded.as_deref(), Some(r#"[{"id":"1","title":"Test"}]"#));

        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn resolves_portable_dir_when_marker_exists() {
        let dir = std::env::temp_dir().join(format!("vapor_test_portable_{}", std::process::id()));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).unwrap();

        assert!(resolve_portable_dir(&dir, "storage").is_none());
        fs::write(dir.join("portable.flag"), b"").unwrap();
        assert_eq!(
            resolve_portable_dir(&dir, "storage"),
            Some(dir.join("data").join("storage"))
        );

        let _ = fs::remove_dir_all(&dir);
    }
}
