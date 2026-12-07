use base64::Engine;
use serde::Serialize;
use std::fs;
use std::path::{Path, PathBuf};
use std::time::Duration;

const ALLOWED_ENV_VARS: &[&str] = &[
    "APPDATA",
    "LOCALAPPDATA",
    "PUBLIC",
    "PROGRAMFILES",
    "PROGRAMFILES(X86)",
    "USERPROFILE",
    "SYSTEMDRIVE",
    "HOME",
    "XDG_DATA_HOME",
    "XDG_CONFIG_HOME",
    "XDG_CACHE_HOME",
];

const MAX_COVER_BYTES: usize = 10 * 1024 * 1024; // 10 MB safety cap

#[derive(Debug, Serialize)]
pub struct UpdateCheckResult {
    #[serde(rename = "currentVersion")]
    pub current_version: String,
    #[serde(rename = "latestVersion")]
    pub latest_version: String,
    #[serde(rename = "updateAvailable")]
    pub update_available: bool,
    #[serde(rename = "releaseUrl")]
    pub release_url: String,
    pub notes: String,
    #[serde(rename = "publishedAt")]
    pub published_at: String,
}

#[derive(Debug, Serialize)]
pub struct CoverCacheStats {
    #[serde(rename = "fileCount")]
    pub file_count: usize,
    #[serde(rename = "totalBytes")]
    pub total_bytes: u64,
    #[serde(rename = "cacheDir")]
    pub cache_dir: String,
}

const USER_AGENT: &str = concat!("VaporLauncher/", env!("CARGO_PKG_VERSION"), " (Desktop)");

fn http_client(timeout_secs: u64) -> Result<reqwest::Client, String> {
    reqwest::Client::builder()
        .timeout(Duration::from_secs(timeout_secs))
        .user_agent(USER_AGENT)
        .build()
        .map_err(|e| format!("HTTP client error: {e}"))
}

pub fn resolve_covers_dir() -> PathBuf {
    crate::storage::resolve_app_dir("covers")
}

fn sanitize_cover_id(raw: &str) -> Result<String, String> {
    let clean: String = raw
        .trim()
        .chars()
        .filter(|c| c.is_ascii_alphanumeric() || *c == '_' || *c == '-')
        .take(96)
        .collect();
    if clean.is_empty() {
        return Err("Invalid cover cache key".to_string());
    }
    Ok(clean)
}

fn mime_from_ext(ext: &str) -> &'static str {
    match ext {
        "png" => "image/png",
        "webp" => "image/webp",
        "gif" => "image/gif",
        _ => "image/jpeg",
    }
}

fn ext_from_mime_or_url(content_type: Option<&str>, url: &str) -> &'static str {
    if let Some(ct) = content_type {
        let lower = ct.to_ascii_lowercase();
        if lower.contains("png") {
            return "png";
        }
        if lower.contains("webp") {
            return "webp";
        }
        if lower.contains("gif") {
            return "gif";
        }
        if lower.contains("jpeg") || lower.contains("jpg") {
            return "jpg";
        }
    }
    let lower_url = url.to_ascii_lowercase();
    if lower_url.contains(".png") {
        "png"
    } else if lower_url.contains(".webp") {
        "webp"
    } else {
        "jpg"
    }
}

fn read_cached_cover_from_dir(dir: &Path, safe_id: &str) -> Option<String> {
    for ext in ["jpg", "png", "webp", "gif"] {
        let path = dir.join(format!("{safe_id}.{ext}"));
        if path.is_file() {
            if let Ok(bytes) = fs::read(&path) {
                if !bytes.is_empty() && bytes.len() <= MAX_COVER_BYTES {
                    let b64 = base64::engine::general_purpose::STANDARD.encode(&bytes);
                    return Some(format!("data:{};base64,{b64}", mime_from_ext(ext)));
                }
            }
        }
    }
    None
}

pub fn compare_semver(current: &str, latest: &str) -> bool {
    let parse = |s: &str| -> (u32, u32, u32) {
        let clean = s.trim().trim_start_matches(['v', 'V']);
        let core = clean.split(['-', '+']).next().unwrap_or(clean);
        let mut parts = core.split('.').map(|p| p.parse::<u32>().unwrap_or(0));
        (
            parts.next().unwrap_or(0),
            parts.next().unwrap_or(0),
            parts.next().unwrap_or(0),
        )
    };
    parse(latest) > parse(current)
}

#[tauri::command]
pub async fn net_get(url: String) -> Result<String, String> {
    let trimmed = url.trim();
    if !(trimmed.starts_with("https://") || trimmed.starts_with("http://")) {
        return Err("Only http:// and https:// URLs are permitted".to_string());
    }

    let resp = http_client(10)?
        .get(trimmed)
        .send()
        .await
        .map_err(|e| format!("HTTP GET failed for {trimmed}: {e}"))?;

    if !resp.status().is_success() {
        return Err(format!("HTTP {} for {trimmed}", resp.status()));
    }

    resp.text()
        .await
        .map_err(|e| format!("Failed decoding response body: {e}"))
}

#[tauri::command]
pub fn get_env(name: String) -> Result<String, String> {
    let upper = name.trim().to_ascii_uppercase();
    if !ALLOWED_ENV_VARS.contains(&upper.as_str()) {
        return Err(format!("Environment variable not allowlisted: {name}"));
    }
    Ok(std::env::var(&upper).unwrap_or_default())
}

/// Read a local cover image file from disk and return an inline data URI for WebView2 rendering.
#[tauri::command]
pub fn read_image_data_uri(path: String) -> Result<String, String> {
    let trimmed = path.trim();
    let p = Path::new(trimmed);
    if !p.is_file() {
        return Err(format!("Image file not found: {trimmed}"));
    }
    let ext = p
        .extension()
        .and_then(|e| e.to_str())
        .map(|e| e.to_ascii_lowercase())
        .unwrap_or_default();
    if !matches!(ext.as_str(), "png" | "jpg" | "jpeg" | "webp" | "gif") {
        return Err(format!("Unsupported image extension: .{ext}"));
    }
    let bytes = fs::read(p).map_err(|e| format!("Failed reading image {trimmed}: {e}"))?;
    if bytes.is_empty() || bytes.len() > MAX_COVER_BYTES {
        return Err("Image file empty or exceeds 10 MB limit".to_string());
    }
    let b64 = base64::engine::general_purpose::STANDARD.encode(&bytes);
    Ok(format!("data:{};base64,{b64}", mime_from_ext(&ext)))
}

/// Instant offline lookup for a cached game cover image.
#[tauri::command]
pub fn get_cached_cover(cache_key: String) -> Result<Option<String>, String> {
    let safe_id = sanitize_cover_id(&cache_key)?;
    let dir = resolve_covers_dir();
    Ok(read_cached_cover_from_dir(&dir, &safe_id))
}

/// Download & atomically cache a cover/banner image on disk, returning an offline-ready data URI.
#[tauri::command]
pub async fn cache_cover_image(cache_key: String, url: String) -> Result<String, String> {
    let safe_id = sanitize_cover_id(&cache_key)?;
    let dir = resolve_covers_dir();

    if let Some(existing) = read_cached_cover_from_dir(&dir, &safe_id) {
        return Ok(existing);
    }

    let trimmed = url.trim();
    if !(trimmed.starts_with("https://") || trimmed.starts_with("http://")) {
        return Err("Only http:// and https:// cover URLs can be cached".to_string());
    }

    let resp = http_client(12)?
        .get(trimmed)
        .send()
        .await
        .map_err(|e| format!("Cover fetch failed: {e}"))?;

    if !resp.status().is_success() {
        return Err(format!("Cover HTTP {}", resp.status()));
    }

    let ct = resp
        .headers()
        .get(reqwest::header::CONTENT_TYPE)
        .and_then(|v| v.to_str().ok())
        .map(str::to_string);

    let bytes = resp
        .bytes()
        .await
        .map_err(|e| format!("Failed reading cover bytes: {e}"))?;

    if bytes.is_empty() || bytes.len() > MAX_COVER_BYTES {
        return Err("Cover image empty or exceeds 10 MB limit".to_string());
    }

    let ext = ext_from_mime_or_url(ct.as_deref(), trimmed);
    fs::create_dir_all(&dir).map_err(|e| format!("Failed creating cover cache dir: {e}"))?;

    let target = dir.join(format!("{safe_id}.{ext}"));
    let tmp = dir.join(format!("{safe_id}.{ext}.tmp"));
    fs::write(&tmp, &bytes).map_err(|e| format!("Failed writing cover cache: {e}"))?;
    if target.exists() {
        let _ = fs::remove_file(&target);
    }
    fs::rename(&tmp, &target).map_err(|e| format!("Failed committing cover cache: {e}"))?;

    let b64 = base64::engine::general_purpose::STANDARD.encode(&bytes);
    Ok(format!("data:{};base64,{b64}", mime_from_ext(ext)))
}

#[tauri::command]
pub fn get_cover_cache_stats() -> Result<CoverCacheStats, String> {
    let dir = resolve_covers_dir();
    let mut file_count = 0usize;
    let mut total_bytes = 0u64;

    if dir.is_dir() {
        if let Ok(rd) = fs::read_dir(&dir) {
            for entry in rd.flatten() {
                if let Ok(meta) = entry.metadata() {
                    if meta.is_file() {
                        file_count += 1;
                        total_bytes += meta.len();
                    }
                }
            }
        }
    }

    Ok(CoverCacheStats {
        file_count,
        total_bytes,
        cache_dir: dir.to_string_lossy().to_string(),
    })
}

#[tauri::command]
pub fn clear_cover_cache() -> Result<usize, String> {
    let dir = resolve_covers_dir();
    let mut removed = 0usize;
    if dir.is_dir() {
        if let Ok(rd) = fs::read_dir(&dir) {
            for entry in rd.flatten() {
                if entry.path().is_file() && fs::remove_file(entry.path()).is_ok() {
                    removed += 1;
                }
            }
        }
    }
    Ok(removed)
}

/// Check GitHub Releases API for a newer version of Vapor Launcher.
#[tauri::command]
pub async fn check_for_updates(repo: String) -> Result<UpdateCheckResult, String> {
    let clean_repo = repo.trim().trim_matches('/');
    let parts: Vec<&str> = clean_repo.split('/').collect();
    if parts.len() != 2
        || parts.iter().any(|p| {
            p.is_empty()
                || !p
                    .chars()
                    .all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_' || c == '.')
        })
    {
        return Err("Invalid GitHub repository format. Expected owner/repo".to_string());
    }

    let api_url = format!("https://api.github.com/repos/{clean_repo}/releases/latest");
    let resp = http_client(10)?
        .get(&api_url)
        .header("Accept", "application/vnd.github+json")
        .send()
        .await
        .map_err(|e| format!("Unable to reach GitHub Releases: {e}"))?;

    if !resp.status().is_success() {
        return Err(format!("GitHub Releases returned HTTP {}", resp.status()));
    }

    let body_text = resp.text().await.map_err(|e| format!("Read error: {e}"))?;
    let val: serde_json::Value =
        serde_json::from_str(&body_text).map_err(|e| format!("Invalid GitHub JSON: {e}"))?;

    let current = env!("CARGO_PKG_VERSION").to_string();
    let latest_raw = val["tag_name"].as_str().unwrap_or(&current).trim();
    let latest = latest_raw.trim_start_matches(['v', 'V']).to_string();
    let release_url = val["html_url"]
        .as_str()
        .unwrap_or(&format!("https://github.com/{clean_repo}/releases"))
        .to_string();
    let notes = val["body"].as_str().unwrap_or("").chars().take(1200).collect();
    let published_at = val["published_at"].as_str().unwrap_or("").to_string();

    Ok(UpdateCheckResult {
        update_available: compare_semver(&current, &latest),
        current_version: current,
        latest_version: latest,
        release_url,
        notes,
        published_at,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn enforces_env_allowlist() {
        assert!(get_env("SECRET_TOKEN".to_string()).is_err());
        assert!(get_env("APPDATA".to_string()).is_ok());
    }

    #[test]
    fn compares_semver_versions_correctly() {
        assert!(compare_semver("1.4.0", "v1.4.1"));
        assert!(compare_semver("1.4.0", "1.5.0"));
        assert!(compare_semver("1.4.0", "2.0.0"));
        assert!(!compare_semver("1.4.0", "v1.4.0"));
        assert!(!compare_semver("1.4.0", "1.3.9"));
    }

    #[test]
    fn roundtrips_cover_cache_on_disk() {
        let dir = std::env::temp_dir().join(format!("vapor_test_covers_{}", std::process::id()));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).unwrap();
        fs::write(dir.join("game_1.png"), b"\x89PNG\r\n\x1a\n").unwrap();

        let uri = read_cached_cover_from_dir(&dir, "game_1").unwrap();
        assert!(uri.starts_with("data:image/png;base64,"));

        let direct = read_image_data_uri(dir.join("game_1.png").to_string_lossy().to_string()).unwrap();
        assert_eq!(direct, uri);
        assert!(read_image_data_uri(dir.join("evil.exe").to_string_lossy().to_string()).is_err());

        let _ = fs::remove_dir_all(&dir);
    }
}
