use serde::Serialize;
use std::fs;
use std::path::Path;
use walkdir::WalkDir;

#[derive(Debug, Serialize)]
pub struct FsDirEntry {
    pub entry: String,
    #[serde(rename = "type")]
    pub entry_type: String,
}

#[derive(Debug, Serialize)]
pub struct FsStats {
    pub size: u64,
    #[serde(rename = "isFile")]
    pub is_file: bool,
    #[serde(rename = "isDirectory")]
    pub is_directory: bool,
}

#[derive(Debug, Serialize)]
pub struct DiscoveredExecutable {
    pub name: String,
    #[serde(rename = "fullPath")]
    pub full_path: String,
    #[serde(rename = "relativePath")]
    pub relative_path: String,
}

const BLACKLIST_PATTERNS: &[&str] = &[
    "unins",
    "uninstall",
    "setup",
    "install",
    "redist",
    "vcredist",
    "dxsetup",
    "directx",
    "dotnet",
    "crashreport",
    "crashhandler",
    "unitycrashhandler",
    "ue4prereq",
    "ueprereq",
    "epicwebhelper",
    "cefprocess",
    "qtwebengineprocess",
    "easyanticheat",
    "battleye",
    "updater",
    "patcher",
    "configtool",
    "language",
    "quicksfv",
    "verify",
];

const SKIP_SUBDIRS: &[&str] = &[
    "$recycle.bin",
    "system volume information",
    "_redist",
    "commonredist",
    "directx",
    "support",
];

pub fn is_blacklisted_executable(name: &str) -> bool {
    let lower = name.to_ascii_lowercase();
    BLACKLIST_PATTERNS.iter().any(|p| lower.contains(p))
}

#[tauri::command]
pub fn fs_read_dir(path: String) -> Result<Vec<FsDirEntry>, String> {
    let mut entries = Vec::new();
    let rd = fs::read_dir(&path).map_err(|e| format!("Failed reading directory {path}: {e}"))?;

    for item in rd.flatten() {
        let name = item.file_name().to_string_lossy().to_string();
        let entry_type = match item.file_type() {
            Ok(ft) if ft.is_dir() => "DIRECTORY",
            Ok(ft) if ft.is_file() => "FILE",
            _ => "OTHER",
        };
        entries.push(FsDirEntry {
            entry: name,
            entry_type: entry_type.to_string(),
        });
    }

    Ok(entries)
}

#[tauri::command]
pub fn fs_read_file(path: String) -> Result<String, String> {
    fs::read_to_string(&path).map_err(|e| format!("Failed reading file {path}: {e}"))
}

#[tauri::command]
pub fn fs_get_stats(path: String) -> Result<FsStats, String> {
    let meta = fs::metadata(&path).map_err(|e| format!("Failed stat on {path}: {e}"))?;
    Ok(FsStats {
        size: meta.len(),
        is_file: meta.is_file(),
        is_directory: meta.is_dir(),
    })
}

/// High-speed native recursive `.exe` discovery for a game directory.
#[tauri::command]
pub fn scan_executables(folder_path: String, max_depth: Option<usize>) -> Result<Vec<DiscoveredExecutable>, String> {
    let root = Path::new(&folder_path);
    if !root.is_dir() {
        return Ok(Vec::new());
    }

    let depth = max_depth.unwrap_or(3) + 1;
    let mut results = Vec::new();

    let walker = WalkDir::new(root).max_depth(depth).into_iter().filter_entry(|e| {
        if e.depth() == 0 {
            return true;
        }
        if e.file_type().is_dir() {
            let lower = e.file_name().to_string_lossy().to_ascii_lowercase();
            return !SKIP_SUBDIRS.contains(&lower.as_str());
        }
        true
    });

    for entry in walker.flatten() {
        if !entry.file_type().is_file() {
            continue;
        }
        let file_name = entry.file_name().to_string_lossy().to_string();
        if !file_name.to_ascii_lowercase().ends_with(".exe") {
            continue;
        }
        if is_blacklisted_executable(&file_name) {
            continue;
        }

        let full_path = entry.path().to_string_lossy().to_string();
        let relative_path = entry
            .path()
            .strip_prefix(root)
            .map(|p| p.to_string_lossy().to_string())
            .unwrap_or_else(|_| file_name.clone());

        results.push(DiscoveredExecutable {
            name: file_name,
            full_path,
            relative_path,
        });
    }

    Ok(results)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn filters_blacklisted_executables() {
        assert!(is_blacklisted_executable("unins000.exe"));
        assert!(is_blacklisted_executable("UnityCrashHandler64.exe"));
        assert!(is_blacklisted_executable("vcredist_x64.exe"));
        assert!(!is_blacklisted_executable("EldenRing.exe"));
        assert!(!is_blacklisted_executable("Game.exe"));
    }
}
