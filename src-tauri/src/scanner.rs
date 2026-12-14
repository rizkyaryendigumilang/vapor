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

/// Cross-platform check for launchable game binaries or macOS `.app` bundles.
pub fn is_supported_binary_name(file_name: &str, is_dir: bool) -> bool {
    let lower = file_name.to_ascii_lowercase();
    if is_dir {
        return lower.ends_with(".app");
    }
    lower.ends_with(".exe")
        || lower.ends_with(".appimage")
        || lower.ends_with(".x86_64")
        || lower.ends_with(".x86")
        || lower.ends_with(".sh")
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

const MAX_TEXT_READ_BYTES: usize = 512 * 1024; // 512 KB cap for .ini/.txt probing

#[tauri::command]
pub fn fs_read_file(path: String) -> Result<String, String> {
    use std::io::Read;
    let file = fs::File::open(&path).map_err(|e| format!("Failed opening file {path}: {e}"))?;
    let mut buf = Vec::new();
    file.take((MAX_TEXT_READ_BYTES + 1) as u64)
        .read_to_end(&mut buf)
        .map_err(|e| format!("Failed reading file {path}: {e}"))?;
    if buf.len() > MAX_TEXT_READ_BYTES {
        return Err(format!("File {path} exceeds 512 KB metadata read limit"));
    }
    String::from_utf8(buf).map_err(|e| format!("File {path} is not valid UTF-8: {e}"))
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

/// High-speed native recursive game executable discovery for Windows, Linux, and macOS.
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
            if SKIP_SUBDIRS.contains(&lower.as_str()) {
                return false;
            }
            // Do not descend into internals of a macOS .app bundle beyond discovering the bundle itself
            if e.path().parent().and_then(|p| p.file_name()).map(|n| n.to_string_lossy().to_ascii_lowercase().ends_with(".app")).unwrap_or(false) {
                return false;
            }
            return true;
        }
        true
    });

    for entry in walker.flatten() {
        let is_dir = entry.file_type().is_dir();
        if !entry.file_type().is_file() && !is_dir {
            continue;
        }
        let file_name = entry.file_name().to_string_lossy().to_string();
        if !is_supported_binary_name(&file_name, is_dir) {
            // On Unix, also accept executable regular files without extensions (e.g., ELF Linux binaries)
            #[cfg(unix)]
            let is_unix_exec = {
                use std::os::unix::fs::PermissionsExt;
                !is_dir
                    && !file_name.contains('.')
                    && entry
                        .metadata()
                        .map(|m| (m.permissions().mode() & 0o111) != 0)
                        .unwrap_or(false)
            };
            #[cfg(not(unix))]
            let is_unix_exec = false;

            if !is_unix_exec {
                continue;
            }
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

    #[test]
    fn supports_multi_os_binaries() {
        assert!(is_supported_binary_name("Game.exe", false));
        assert!(is_supported_binary_name("Hades.AppImage", false));
        assert!(is_supported_binary_name("HollowKnight.x86_64", false));
        assert!(is_supported_binary_name("Celeste.app", true));
        assert!(!is_supported_binary_name("README.txt", false));
        assert!(!is_supported_binary_name("ContentDir", true));
    }

    #[test]
    fn rejects_oversized_fs_read_file() {
        let path = std::env::temp_dir().join(format!("vapor_test_big_{}.txt", std::process::id()));
        let _ = fs::remove_file(&path);
        fs::write(&path, vec![b'A'; MAX_TEXT_READ_BYTES + 64]).unwrap();
        assert!(fs_read_file(path.to_string_lossy().to_string()).is_err());
        let _ = fs::remove_file(&path);
    }
}
