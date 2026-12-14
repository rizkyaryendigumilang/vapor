use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::fs;
use std::path::{Path, PathBuf};
use std::process::Command;

#[cfg(windows)]
use std::os::windows::process::CommandExt;

#[cfg(windows)]
const CREATE_NO_WINDOW: u32 = 0x0800_0000;

#[derive(Debug, Deserialize)]
pub struct LaunchGameRequest {
    #[serde(rename = "executablePath")]
    pub executable_path: String,
    #[serde(rename = "workingDir")]
    pub working_dir: Option<String>,
    pub args: Option<String>,
    #[serde(rename = "runAsAdmin")]
    pub run_as_admin: Option<bool>,
    #[serde(rename = "envVars")]
    pub env_vars: Option<HashMap<String, String>>,
    #[serde(rename = "priorityClass")]
    pub priority_class: Option<String>,
    #[serde(rename = "affinityMask")]
    pub affinity_mask: Option<String>,
    #[serde(rename = "timerResolution")]
    pub timer_resolution: Option<bool>,
    #[serde(rename = "powerPlan")]
    pub power_plan: Option<String>,
    #[serde(rename = "gpuPreference")]
    pub gpu_preference: Option<String>,
    #[serde(rename = "disableFullscreenOptimizations")]
    pub disable_fso: Option<bool>,
    #[serde(rename = "highDpiAware")]
    pub high_dpi_aware: Option<bool>,
    #[serde(rename = "trimLauncherOnLaunch")]
    pub trim_launcher_on_launch: Option<bool>,
}

#[derive(Debug, Serialize)]
pub struct LaunchGameResponse {
    pub pid: u32,
    #[serde(rename = "previousPowerScheme")]
    pub previous_power_scheme: Option<String>,
    #[serde(rename = "timerApplied")]
    pub timer_applied: bool,
}

#[derive(Debug, Serialize, serde::Deserialize)]
pub struct SnapshotResult {
    pub path: String,
    #[serde(rename = "sourcePath")]
    pub source_path: String,
    #[serde(rename = "fileCount")]
    pub file_count: usize,
    #[serde(rename = "totalBytes")]
    pub total_bytes: u64,
}

#[derive(Debug, Serialize)]
pub struct RestoreResult {
    #[serde(rename = "restoredFiles")]
    pub restored_files: usize,
    #[serde(rename = "targetPath")]
    pub target_path: String,
}

pub fn is_safe_env_key(key: &str) -> bool {
    let mut chars = key.chars();
    match chars.next() {
        Some(c) if c.is_ascii_alphabetic() || c == '_' => {}
        _ => return false,
    }
    chars.all(|c| c.is_ascii_alphanumeric() || c == '_') && key.len() <= 64
}

pub fn split_args(raw: &str) -> Vec<String> {
    let mut args = Vec::new();
    let mut current = String::new();
    let mut in_quotes = false;
    let mut quote_char = '"';

    for ch in raw.chars() {
        if in_quotes {
            if ch == quote_char {
                in_quotes = false;
            } else {
                current.push(ch);
            }
        } else if ch == '"' || ch == '\'' {
            in_quotes = true;
            quote_char = ch;
        } else if ch.is_whitespace() {
            if !current.is_empty() {
                args.push(std::mem::take(&mut current));
            }
        } else {
            current.push(ch);
        }
    }
    if !current.is_empty() {
        args.push(current);
    }
    args
}

pub fn parse_affinity_mask(raw: Option<&str>) -> Option<usize> {
    let val = raw?.trim();
    if val.is_empty() || val.eq_ignore_ascii_case("0xFFFFFFFF") {
        return None;
    }
    let hex = val.strip_prefix("0x").or_else(|| val.strip_prefix("0X"))?;
    let parsed = usize::from_str_radix(hex, 16).ok()?;
    if parsed == 0 { None } else { Some(parsed) }
}

#[cfg(windows)]
fn build_elevated_ps_script(
    safe_exe: &str,
    safe_wd: &str,
    safe_args: &str,
    env_vars: &Option<HashMap<String, String>>,
    pid_file: &Path,
) -> String {
    let mut lines = Vec::new();
    if let Some(envs) = env_vars {
        for (k, v) in envs {
            if is_safe_env_key(k) {
                let safe_val = v.replace('\'', "''");
                lines.push(format!("Set-Item -Path 'Env:{k}' -Value '{safe_val}'"));
            }
        }
    }
    let safe_pid = pid_file.to_string_lossy().replace('\'', "''");
    lines.push(format!(
        "$p = Start-Process -FilePath '{safe_exe}' -WorkingDirectory '{safe_wd}' {safe_args} -PassThru; if ($p) {{ Set-Content -Path '{safe_pid}' -Value $p.Id -NoNewline }}"
    ));
    lines.join("\n")
}

pub fn is_safe_install_dir_probe(dir: &Path) -> bool {
    let normalized = dir.components().count();
    normalized >= 3 && dir.is_dir()
}

pub fn process_exe_matches_dir(proc_exe: &Path, install_dir: &Path) -> bool {
    let proc_str = proc_exe.to_string_lossy();
    let dir_str = install_dir.to_string_lossy();
    let p_trimmed = proc_str.trim_end_matches(['\\', '/']);
    let d_trimmed = dir_str.trim_end_matches(['\\', '/']);
    if d_trimmed.is_empty() {
        return false;
    }
    #[cfg(windows)]
    {
        let p_low = p_trimmed.to_ascii_lowercase();
        let d_low = d_trimmed.to_ascii_lowercase();
        return p_low.starts_with(&d_low)
            && p_low
                .as_bytes()
                .get(d_low.len())
                .map(|&b| b == b'\\' || b == b'/')
                .unwrap_or(false);
    }
    #[cfg(not(windows))]
    {
        p_trimmed.starts_with(d_trimmed)
            && p_trimmed
                .as_bytes()
                .get(d_trimmed.len())
                .map(|&b| b == b'/' || b == b'\\')
                .unwrap_or(false)
    }
}

#[cfg(windows)]
fn apply_process_tuning(pid: u32, priority_class: Option<&str>, affinity_mask: Option<&str>) {
    use windows_sys::Win32::Foundation::CloseHandle;
    use windows_sys::Win32::System::Threading::{
        OpenProcess, SetPriorityClass, SetProcessAffinityMask, ABOVE_NORMAL_PRIORITY_CLASS,
        HIGH_PRIORITY_CLASS, PROCESS_SET_INFORMATION,
    };

    let prio = match priority_class.unwrap_or("Normal") {
        "High" => Some(HIGH_PRIORITY_CLASS),
        "AboveNormal" => Some(ABOVE_NORMAL_PRIORITY_CLASS),
        _ => None,
    };
    let affinity = parse_affinity_mask(affinity_mask);
    if prio.is_none() && affinity.is_none() {
        return;
    }

    unsafe {
        let handle = OpenProcess(PROCESS_SET_INFORMATION, 0, pid);
        if handle.is_null() {
            return;
        }
        if let Some(p) = prio {
            let _ = SetPriorityClass(handle, p);
        }
        if let Some(mask) = affinity {
            let _ = SetProcessAffinityMask(handle, mask);
        }
        CloseHandle(handle);
    }
}

#[cfg(not(windows))]
fn apply_process_tuning(_pid: u32, _priority_class: Option<&str>, _affinity_mask: Option<&str>) {}

#[tauri::command]
pub fn launch_game(req: LaunchGameRequest) -> Result<LaunchGameResponse, String> {
    let exe_path = PathBuf::from(req.executable_path.trim());
    let is_macos_app_bundle = cfg!(target_os = "macos")
        && exe_path.is_dir()
        && exe_path
            .extension()
            .and_then(|e| e.to_str())
            .map(|e| e.eq_ignore_ascii_case("app"))
            .unwrap_or(false);
    if !exe_path.is_file() && !is_macos_app_bundle {
        return Err(format!("Executable not found: {}", exe_path.display()));
    }

    let work_dir = req
        .working_dir
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(PathBuf::from)
        .or_else(|| exe_path.parent().map(Path::to_path_buf))
        .unwrap_or_else(|| PathBuf::from("."));

    let gpu_pref = req.gpu_preference.as_deref().unwrap_or("default");
    let disable_fso = req.disable_fso.unwrap_or(false);
    let high_dpi = req.high_dpi_aware.unwrap_or(false);
    if gpu_pref != "default" || disable_fso || high_dpi {
        let _ = crate::performance::apply_windows_gpu_profile_sync(
            &exe_path.to_string_lossy(),
            gpu_pref,
            disable_fso,
            high_dpi,
        );
    }

    let timer_applied = if req.timer_resolution.unwrap_or(false) {
        crate::performance::set_high_precision_timer(true);
        true
    } else {
        false
    };
    let previous_power_scheme = req
        .power_plan
        .as_deref()
        .and_then(crate::performance::activate_power_plan);

    if req.run_as_admin.unwrap_or(false) {
        #[cfg(windows)]
        {
            // Elevated launch via PowerShell Start-Process -Verb RunAs (forwards safe envVars when present)
            let safe_exe = exe_path.to_string_lossy().replace('\'', "''");
            let safe_wd = work_dir.to_string_lossy().replace('\'', "''");
            let safe_args = req
                .args
                .as_deref()
                .map(|a| a.trim())
                .filter(|a| !a.is_empty())
                .map(|a| format!("-ArgumentList '{}'", a.replace('\'', "''")))
                .unwrap_or_default();

            let has_safe_envs = req
                .env_vars
                .as_ref()
                .map(|m| m.keys().any(|k| is_safe_env_key(k)))
                .unwrap_or(false);

            let pid = if has_safe_envs {
                let unique = format!(
                    "{}_{}",
                    std::process::id(),
                    std::time::SystemTime::now()
                        .duration_since(std::time::UNIX_EPOCH)
                        .map(|d| d.as_nanos())
                        .unwrap_or(0)
                );
                let ps1_path = std::env::temp_dir().join(format!("vapor_elev_{unique}.ps1"));
                let pid_path = std::env::temp_dir().join(format!("vapor_elev_{unique}.pid"));
                let ps1_body = build_elevated_ps_script(
                    &safe_exe,
                    &safe_wd,
                    &safe_args,
                    &req.env_vars,
                    &pid_path,
                );
                fs::write(&ps1_path, ps1_body)
                    .map_err(|e| format!("Failed staging elevated launcher script: {e}"))?;
                let safe_ps1 = ps1_path.to_string_lossy().replace('\'', "''");
                let launch_cmd = format!(
                    "Start-Process -FilePath 'powershell' -ArgumentList '-NoProfile','-ExecutionPolicy','Bypass','-WindowStyle','Hidden','-File','{safe_ps1}' -Verb RunAs -Wait"
                );
                let output = Command::new("powershell")
                    .args(["-NoProfile", "-WindowStyle", "Hidden", "-Command", &launch_cmd])
                    .creation_flags(CREATE_NO_WINDOW)
                    .output()
                    .map_err(|e| {
                        let _ = fs::remove_file(&ps1_path);
                        let _ = fs::remove_file(&pid_path);
                        format!("Elevated launch failed: {e}")
                    })?;
                let _ = fs::remove_file(&ps1_path);
                let pid_str = fs::read_to_string(&pid_path).unwrap_or_default();
                let _ = fs::remove_file(&pid_path);
                pid_str.trim().parse::<u32>().map_err(|_| {
                    format!(
                        "Elevated launch returned no PID (stderr: {})",
                        String::from_utf8_lossy(&output.stderr)
                    )
                })?
            } else {
                let script = format!(
                    "$p = Start-Process -FilePath '{safe_exe}' -WorkingDirectory '{safe_wd}' {safe_args} -Verb RunAs -PassThru; if ($p) {{ $p.Id }}"
                );
                let output = Command::new("powershell")
                    .args(["-NoProfile", "-WindowStyle", "Hidden", "-Command", &script])
                    .creation_flags(CREATE_NO_WINDOW)
                    .output()
                    .map_err(|e| format!("Elevated launch failed: {e}"))?;
                let pid_str = String::from_utf8_lossy(&output.stdout).trim().to_string();
                pid_str.parse::<u32>().map_err(|_| {
                    format!(
                        "Elevated launch returned no PID (stderr: {})",
                        String::from_utf8_lossy(&output.stderr)
                    )
                })?
            };
            apply_process_tuning(
                pid,
                req.priority_class.as_deref(),
                req.affinity_mask.as_deref(),
            );
            if req.trim_launcher_on_launch.unwrap_or(false) {
                let _ = crate::performance::trim_launcher_resources();
            }
            return Ok(LaunchGameResponse {
                pid,
                previous_power_scheme,
                timer_applied,
            });
        }
    }

    let mut cmd = if cfg!(target_os = "macos") && is_macos_app_bundle {
        let mut open_cmd = Command::new("open");
        open_cmd.arg("-W").arg(&exe_path);
        open_cmd
    } else if cfg!(target_os = "linux")
        && exe_path
            .extension()
            .and_then(|e| e.to_str())
            .map(|e| e.eq_ignore_ascii_case("exe"))
            .unwrap_or(false)
    {
        let mut wine = Command::new("wine");
        wine.arg(&exe_path);
        wine
    } else {
        Command::new(&exe_path)
    };
    cmd.current_dir(&work_dir);

    if let Some(raw_args) = req.args.as_deref() {
        let parsed = split_args(raw_args);
        if !parsed.is_empty() {
            cmd.args(parsed);
        }
    }

    if let Some(envs) = req.env_vars {
        for (k, v) in envs {
            if is_safe_env_key(&k) {
                cmd.env(k, v);
            }
        }
    }

    let child = cmd
        .spawn()
        .map_err(|e| format!("Failed spawning {}: {e}", exe_path.display()))?;
    let pid = child.id();

    apply_process_tuning(
        pid,
        req.priority_class.as_deref(),
        req.affinity_mask.as_deref(),
    );

    if req.trim_launcher_on_launch.unwrap_or(false) {
        let _ = crate::performance::trim_launcher_resources();
    }

    Ok(LaunchGameResponse {
        pid,
        previous_power_scheme,
        timer_applied,
    })
}

#[tauri::command]
pub fn end_session_tuning(timer_applied: Option<bool>, previous_power_scheme: Option<String>) {
    if timer_applied.unwrap_or(false) {
        crate::performance::set_high_precision_timer(false);
    }
    if let Some(guid) = previous_power_scheme.as_deref() {
        crate::performance::restore_power_plan_guid(guid);
    }
}

#[tauri::command]
pub fn check_game_session_pid(pid: u32, install_dir: Option<String>) -> Option<u32> {
    if is_process_alive(pid) {
        return Some(pid);
    }

    let mut sys = sysinfo::System::new();
    sys.refresh_processes(sysinfo::ProcessesToUpdate::All, true);
    let self_pid = std::process::id();
    let root_pid = sysinfo::Pid::from_u32(pid);

    if pid > 0 {
        for (proc_pid, proc_info) in sys.processes() {
            let candidate_id = proc_pid.as_u32();
            if candidate_id == self_pid || candidate_id == pid {
                continue;
            }
            if proc_info.parent() == Some(root_pid) {
                let name = proc_info.name().to_string_lossy();
                if !crate::scanner::is_blacklisted_executable(&name) {
                    return Some(candidate_id);
                }
            }
        }
    }

    if let Some(dir_raw) = install_dir.as_deref().map(str::trim).filter(|s| !s.is_empty()) {
        let dir_path = Path::new(dir_raw);
        if is_safe_install_dir_probe(dir_path) {
            for (proc_pid, proc_info) in sys.processes() {
                let candidate_id = proc_pid.as_u32();
                if candidate_id == self_pid || candidate_id == pid {
                    continue;
                }
                if let Some(exe) = proc_info.exe() {
                    let name = proc_info.name().to_string_lossy();
                    if !crate::scanner::is_blacklisted_executable(&name)
                        && process_exe_matches_dir(exe, dir_path)
                    {
                        return Some(candidate_id);
                    }
                }
            }
        }
    }

    None
}

#[tauri::command]
pub fn is_process_alive(pid: u32) -> bool {
    if pid == 0 {
        return false;
    }

    #[cfg(windows)]
    unsafe {
        use windows_sys::Win32::Foundation::CloseHandle;
        use windows_sys::Win32::System::Threading::{
            GetExitCodeProcess, OpenProcess, PROCESS_QUERY_LIMITED_INFORMATION,
        };
        const STILL_ACTIVE: u32 = 259;

        let handle = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, 0, pid);
        if handle.is_null() {
            return false;
        }
        let mut exit_code: u32 = 0;
        let ok = GetExitCodeProcess(handle, &mut exit_code);
        CloseHandle(handle);
        ok != 0 && exit_code == STILL_ACTIVE
    }

    #[cfg(target_os = "linux")]
    {
        let stat_path = format!("/proc/{pid}/stat");
        if let Ok(content) = fs::read_to_string(stat_path) {
            // Check process state after the last ')' — 'Z' means zombie/exited
            if let Some(after_comm) = content.rsplit(')').next() {
                let state = after_comm.trim_start().chars().next().unwrap_or('Z');
                return state != 'Z' && state != 'X';
            }
            return true;
        }
        false
    }

    #[cfg(target_os = "macos")]
    {
        Command::new("kill")
            .args(["-0", &pid.to_string()])
            .status()
            .map(|s| s.success())
            .unwrap_or(false)
    }

    #[cfg(all(not(windows), not(target_os = "linux"), not(target_os = "macos")))]
    {
        false
    }
}

#[tauri::command]
pub fn kill_process(pid: u32) -> Result<(), String> {
    if pid == 0 {
        return Ok(());
    }

    #[cfg(windows)]
    {
        let mut cmd = Command::new("taskkill");
        cmd.args(["/F", "/T", "/PID", &pid.to_string()]);
        cmd.creation_flags(CREATE_NO_WINDOW);
        let _ = cmd.output();
    }

    #[cfg(not(windows))]
    {
        let _ = Command::new("kill").args(["-TERM", &pid.to_string()]).output();
        let _ = Command::new("kill").args(["-KILL", &pid.to_string()]).output();
    }

    Ok(())
}

#[tauri::command]
pub fn open_path(path: String) -> Result<(), String> {
    let trimmed = path.trim();
    if trimmed.is_empty() || !Path::new(trimmed).exists() {
        return Err(format!("Path does not exist: {trimmed}"));
    }

    #[cfg(windows)]
    {
        Command::new("explorer.exe")
            .arg(trimmed)
            .spawn()
            .map_err(|e| format!("Failed opening Explorer: {e}"))?;
    }

    #[cfg(target_os = "linux")]
    {
        Command::new("xdg-open")
            .arg(trimmed)
            .spawn()
            .map_err(|e| format!("Failed opening file manager: {e}"))?;
    }

    #[cfg(target_os = "macos")]
    {
        Command::new("open")
            .arg(trimmed)
            .spawn()
            .map_err(|e| format!("Failed opening Finder: {e}"))?;
    }

    Ok(())
}

#[tauri::command]
pub fn highlight_file(path: String) -> Result<(), String> {
    let trimmed = path.trim();
    if trimmed.is_empty() {
        return Err("Empty path".to_string());
    }

    #[cfg(windows)]
    {
        let arg = format!("/select,{trimmed}");
        Command::new("explorer.exe")
            .arg(arg)
            .spawn()
            .map_err(|e| format!("Failed highlighting file: {e}"))?;
    }

    #[cfg(target_os = "linux")]
    {
        let target_dir = Path::new(trimmed)
            .parent()
            .unwrap_or_else(|| Path::new(trimmed));
        Command::new("xdg-open")
            .arg(target_dir)
            .spawn()
            .map_err(|e| format!("Failed opening parent folder: {e}"))?;
    }

    #[cfg(target_os = "macos")]
    {
        Command::new("open")
            .args(["-R", trimmed])
            .spawn()
            .map_err(|e| format!("Failed revealing file in Finder: {e}"))?;
    }

    Ok(())
}

#[tauri::command]
pub fn open_uri(uri: String) -> Result<(), String> {
    let trimmed = uri.trim();
    if !(trimmed.starts_with("steam://") || trimmed.starts_with("https://") || trimmed.starts_with("http://")) {
        return Err(format!("Blocked URI scheme: {trimmed}"));
    }

    #[cfg(windows)]
    {
        Command::new("cmd")
            .args(["/C", "start", "", trimmed])
            .creation_flags(CREATE_NO_WINDOW)
            .spawn()
            .map_err(|e| format!("Failed opening URI: {e}"))?;
    }

    #[cfg(target_os = "linux")]
    {
        Command::new("xdg-open")
            .arg(trimmed)
            .spawn()
            .map_err(|e| format!("Failed opening URI: {e}"))?;
    }

    #[cfg(target_os = "macos")]
    {
        Command::new("open")
            .arg(trimmed)
            .spawn()
            .map_err(|e| format!("Failed opening URI: {e}"))?;
    }

    Ok(())
}

#[tauri::command]
pub fn launch_steam_client() -> Result<(), String> {
    #[cfg(windows)]
    {
        let mut candidates = vec![
            r"C:\Program Files (x86)\Steam\steam.exe".to_string(),
            r"C:\Program Files\Steam\steam.exe".to_string(),
            r"D:\Steam\steam.exe".to_string(),
        ];
        if let Ok(pf86) = std::env::var("ProgramFiles(x86)") {
            candidates.insert(0, PathBuf::from(pf86).join("Steam").join("steam.exe").to_string_lossy().to_string());
        }
        if let Ok(local) = std::env::var("LOCALAPPDATA") {
            candidates.push(PathBuf::from(local).join("Steam").join("steam.exe").to_string_lossy().to_string());
        }
        for c in &candidates {
            if Path::new(c).is_file() {
                Command::new(c)
                    .spawn()
                    .map_err(|e| format!("Failed spawning Steam: {e}"))?;
                return Ok(());
            }
        }
        return Err("Steam client executable not found in standard Windows directories".to_string());
    }
    #[cfg(target_os = "macos")]
    {
        if Path::new("/Applications/Steam.app").exists()
            && Command::new("open").args(["-a", "Steam"]).spawn().is_ok()
        {
            return Ok(());
        }
        return Err("Steam.app not found in /Applications".to_string());
    }
    #[cfg(all(not(windows), not(target_os = "macos")))]
    {
        let candidates = ["/usr/bin/steam", "/usr/games/steam", "/usr/local/bin/steam"];
        for c in candidates {
            if Path::new(c).is_file() {
                Command::new(c)
                    .spawn()
                    .map_err(|e| format!("Failed spawning Steam: {e}"))?;
                return Ok(());
            }
        }
        if open_uri("steam://open/main".to_string()).is_ok() {
            return Ok(());
        }
        Err("Steam client executable not found".to_string())
    }
}

#[tauri::command]
pub fn launch_recomp_client(custom_path: Option<String>) -> Result<(), String> {
    let mut candidates: Vec<PathBuf> = Vec::new();
    if let Some(cp) = custom_path.filter(|s| !s.trim().is_empty()) {
        candidates.push(PathBuf::from(cp));
    }

    #[cfg(windows)]
    {
        if let Ok(local) = std::env::var("LOCALAPPDATA") {
            candidates.push(PathBuf::from(local).join("RecompLauncher").join("recomplauncher.exe"));
        }
        if let Ok(pf) = std::env::var("ProgramFiles") {
            candidates.push(PathBuf::from(pf).join("RecompLauncher").join("recomplauncher.exe"));
        }
        candidates.push(PathBuf::from(r"C:\RecompLauncher\recomplauncher.exe"));
        candidates.push(PathBuf::from(r"D:\RecompLauncher\recomplauncher.exe"));
    }

    #[cfg(not(windows))]
    {
        if let Ok(home) = std::env::var("HOME") {
            candidates.push(PathBuf::from(&home).join(".local").join("bin").join("recomplauncher"));
            candidates.push(PathBuf::from(home).join("RecompLauncher").join("recomplauncher"));
        }
        candidates.push(PathBuf::from("/usr/local/bin/recomplauncher"));
        candidates.push(PathBuf::from("/usr/bin/recomplauncher"));
    }

    for exe in candidates {
        if exe.is_file() {
            let mut cmd = Command::new(&exe);
            if let Some(dir) = exe.parent() {
                cmd.current_dir(dir);
            }
            cmd.spawn()
                .map_err(|e| format!("Failed spawning RecompLauncher: {e}"))?;
            return Ok(());
        }
    }

    Err("RecompLauncher executable not found".to_string())
}

/// Resolve the active save game directory for a game (custom path > Goldberg > CODEX > RUNE > Steam compatdata).
pub fn resolve_save_source_dir(app_id: Option<&str>, custom_save_path: Option<&str>) -> Option<PathBuf> {
    if let Some(custom) = custom_save_path.map(str::trim).filter(|s| !s.is_empty()) {
        let p = PathBuf::from(custom);
        if p.is_dir() {
            return Some(p);
        }
    }

    let clean_id: String = app_id
        .unwrap_or_default()
        .chars()
        .filter(|c| c.is_ascii_digit())
        .collect();
    if clean_id.is_empty() {
        return None;
    }

    #[cfg(windows)]
    {
        let appdata = std::env::var("APPDATA").unwrap_or_default();
        let public = std::env::var("PUBLIC").unwrap_or_else(|_| r"C:\Users\Public".to_string());
        let probes = [
            PathBuf::from(&appdata).join("Goldberg SteamEmu Saves").join(&clean_id),
            PathBuf::from(&public).join("Documents").join("Steam").join("CODEX").join(&clean_id),
            PathBuf::from(&public).join("Documents").join("Steam").join("RUNE").join(&clean_id),
        ];
        probes.into_iter().find(|p| p.is_dir())
    }

    #[cfg(target_os = "macos")]
    {
        let home = std::env::var("HOME").unwrap_or_default();
        let app_sup = PathBuf::from(home).join("Library").join("Application Support");
        let probes = [
            app_sup.join("Goldberg SteamEmu Saves").join(&clean_id),
            app_sup.join("Steam").join("userdata"),
        ];
        probes.into_iter().find(|p| p.is_dir())
    }

    #[cfg(all(not(windows), not(target_os = "macos")))]
    {
        let home = std::env::var("HOME").unwrap_or_default();
        let local_share = PathBuf::from(&home).join(".local").join("share");
        let probes = [
            local_share.join("Goldberg SteamEmu Saves").join(&clean_id),
            local_share.join("Steam").join("steamapps").join("compatdata").join(&clean_id),
            PathBuf::from(&home).join(".steam").join("steam").join("steamapps").join("compatdata").join(&clean_id),
        ];
        probes.into_iter().find(|p| p.is_dir())
    }
}

/// Recursively copy files from `src` to `dst` with a safety limit (500 MB / 2,000 files).
pub fn copy_dir_recursive(src: &Path, dst: &Path, skip_manifest: bool) -> Result<(usize, u64), String> {
    const MAX_FILES: usize = 2000;
    const MAX_BYTES: u64 = 500 * 1024 * 1024;

    fs::create_dir_all(dst).map_err(|e| format!("Failed creating {}: {e}", dst.display()))?;
    let mut count = 0usize;
    let mut total_bytes = 0u64;

    for entry in walkdir::WalkDir::new(src).follow_links(false).into_iter().flatten() {
        let path = entry.path();
        if path == src {
            continue;
        }
        let rel = match path.strip_prefix(src) {
            Ok(r) => r,
            Err(_) => continue,
        };
        if skip_manifest && rel == Path::new("vapor_snapshot_manifest.json") {
            continue;
        }
        let target = dst.join(rel);
        if entry.file_type().is_dir() {
            fs::create_dir_all(&target).map_err(|e| format!("Failed mkdir {}: {e}", target.display()))?;
        } else if entry.file_type().is_file() {
            if count >= MAX_FILES {
                break;
            }
            let len = entry.metadata().map(|m| m.len()).unwrap_or(0);
            if total_bytes.saturating_add(len) > MAX_BYTES {
                break;
            }
            if let Some(parent) = target.parent() {
                fs::create_dir_all(parent).map_err(|e| format!("Failed mkdir {}: {e}", parent.display()))?;
            }
            fs::copy(path, &target).map_err(|e| format!("Failed copying {}: {e}", path.display()))?;
            count += 1;
            total_bytes += len;
        }
    }

    Ok((count, total_bytes))
}

#[tauri::command]
pub fn backup_game_saves_copy(
    game_id: String,
    app_id: Option<String>,
    custom_save_path: Option<String>,
) -> Result<SnapshotResult, String> {
    let safe_id: String = game_id
        .chars()
        .filter(|c| c.is_ascii_alphanumeric() || *c == '_' || *c == '-')
        .collect();
    if safe_id.is_empty() {
        return Err("Invalid game_id".to_string());
    }

    let source_dir = resolve_save_source_dir(app_id.as_deref(), custom_save_path.as_deref())
        .ok_or_else(|| "No save directory found to copy.".to_string())?;

    let backup_root = crate::storage::resolve_app_dir("Backups").join(&safe_id);
    let staging_dir = backup_root.join(format!("AutoSaveCopy_staging_{}", std::process::id()));
    let latest_dir = backup_root.join("AutoSaveCopy");
    let prev_dir = backup_root.join("AutoSaveCopy_prev");

    if staging_dir.exists() {
        let _ = fs::remove_dir_all(&staging_dir);
    }
    fs::create_dir_all(&staging_dir)
        .map_err(|e| format!("Failed creating save copy staging dir: {e}"))?;

    let (file_count, total_bytes) = copy_dir_recursive(&source_dir, &staging_dir, false)?;
    if file_count == 0 {
        let _ = fs::remove_dir_all(&staging_dir);
        return Err(format!(
            "Save directory {} contains 0 files to copy.",
            source_dir.display()
        ));
    }

    if latest_dir.exists() {
        if prev_dir.exists() {
            let _ = fs::remove_dir_all(&prev_dir);
        }
        let _ = fs::rename(&latest_dir, &prev_dir);
    }

    if let Err(e) = fs::rename(&staging_dir, &latest_dir) {
        if prev_dir.exists() && !latest_dir.exists() {
            let _ = fs::rename(&prev_dir, &latest_dir);
        }
        let _ = fs::remove_dir_all(&staging_dir);
        return Err(format!("Failed committing save game copy: {e}"));
    }

    let source_path = source_dir.to_string_lossy().to_string();
    let result = SnapshotResult {
        path: latest_dir.to_string_lossy().to_string(),
        source_path,
        file_count,
        total_bytes,
    };

    if let Ok(manifest_json) = serde_json::to_string_pretty(&result) {
        let _ = fs::write(latest_dir.join("vapor_snapshot_manifest.json"), manifest_json);
    }

    Ok(result)
}

#[tauri::command]
pub fn create_save_snapshot(
    game_id: String,
    snapshot_name: String,
    app_id: Option<String>,
    custom_save_path: Option<String>,
) -> Result<SnapshotResult, String> {
    let safe_id: String = game_id
        .chars()
        .filter(|c| c.is_ascii_alphanumeric() || *c == '_' || *c == '-')
        .collect();
    let safe_snap: String = snapshot_name
        .chars()
        .filter(|c| c.is_ascii_alphanumeric() || *c == '_' || *c == '-')
        .collect();
    if safe_id.is_empty() || safe_snap.is_empty() {
        return Err("Invalid game_id or snapshot_name".to_string());
    }

    let source_dir = resolve_save_source_dir(app_id.as_deref(), custom_save_path.as_deref())
        .ok_or_else(|| {
            "No save directory found for this game. Set Custom Save Path in Manage Game or configure AppId."
                .to_string()
        })?;

    let dir = crate::storage::resolve_app_dir("Backups")
        .join(safe_id)
        .join(safe_snap);
    fs::create_dir_all(&dir).map_err(|e| format!("Failed creating backup dir: {e}"))?;

    let (file_count, total_bytes) = copy_dir_recursive(&source_dir, &dir, false)?;
    if file_count == 0 {
        let _ = fs::remove_dir_all(&dir);
        return Err(format!(
            "Save directory {} contains 0 files to back up.",
            source_dir.display()
        ));
    }
    let source_path = source_dir.to_string_lossy().to_string();

    let result = SnapshotResult {
        path: dir.to_string_lossy().to_string(),
        source_path,
        file_count,
        total_bytes,
    };

    if let Ok(manifest_json) = serde_json::to_string_pretty(&result) {
        let _ = fs::write(dir.join("vapor_snapshot_manifest.json"), manifest_json);
    }

    Ok(result)
}

#[tauri::command]
pub fn restore_save_snapshot(
    snapshot_path: String,
    app_id: Option<String>,
    custom_save_path: Option<String>,
) -> Result<RestoreResult, String> {
    let snap_dir = PathBuf::from(snapshot_path.trim());
    if !snap_dir.is_dir() {
        return Err(format!("Snapshot directory does not exist: {}", snap_dir.display()));
    }

    let manifest_source = fs::read_to_string(snap_dir.join("vapor_snapshot_manifest.json"))
        .ok()
        .and_then(|txt| serde_json::from_str::<SnapshotResult>(&txt).ok())
        .map(|m| m.source_path)
        .filter(|s| !s.trim().is_empty())
        .map(PathBuf::from);

    let target_dir = manifest_source
        .or_else(|| custom_save_path.as_deref().map(str::trim).filter(|s| !s.is_empty()).map(PathBuf::from))
        .or_else(|| resolve_save_source_dir(app_id.as_deref(), None))
        .ok_or_else(|| "Could not resolve target save directory for restore".to_string())?;

    let (restored_files, _) = copy_dir_recursive(&snap_dir, &target_dir, true)?;

    Ok(RestoreResult {
        restored_files,
        target_path: target_dir.to_string_lossy().to_string(),
    })
}

#[tauri::command]
pub fn open_save_directory(
    app_id: Option<String>,
    custom_save_path: Option<String>,
) -> Result<String, String> {
    let resolved = resolve_save_source_dir(app_id.as_deref(), custom_save_path.as_deref())
        .unwrap_or_else(|| {
            #[cfg(windows)]
            {
                PathBuf::from(std::env::var("APPDATA").unwrap_or_else(|_| r"C:\".to_string()))
            }
            #[cfg(not(windows))]
            {
                PathBuf::from(std::env::var("HOME").unwrap_or_else(|_| "/tmp".to_string()))
            }
        });

    let target_str = resolved.to_string_lossy().to_string();
    let _ = open_path(target_str.clone());
    Ok(target_str)
}

/// Safe dedicated launcher for companion desktop tools (e.g. DS4Windows) — replaces arbitrary shell execution.
#[tauri::command]
pub fn launch_external_tool(tool_path: String) -> Result<u32, String> {
    let mut expanded = tool_path.trim().to_string();
    for env_name in ["ProgramFiles", "ProgramFiles(x86)", "LOCALAPPDATA", "APPDATA", "USERPROFILE"] {
        let token = format!("%{env_name}%");
        if expanded.to_ascii_lowercase().contains(&token.to_ascii_lowercase()) {
            if let Ok(val) = std::env::var(env_name) {
                // Case-insensitive token replace
                let lower = expanded.to_ascii_lowercase();
                if let Some(pos) = lower.find(&token.to_ascii_lowercase()) {
                    expanded.replace_range(pos..pos + token.len(), &val);
                }
            }
        }
    }

    let path = PathBuf::from(&expanded);
    if !path.is_file() {
        return Err(format!("External tool executable not found: {}", path.display()));
    }

    let mut cmd = Command::new(&path);
    if let Some(dir) = path.parent() {
        cmd.current_dir(dir);
    }
    let child = cmd
        .spawn()
        .map_err(|e| format!("Failed launching tool {}: {e}", path.display()))?;
    Ok(child.id())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn validates_env_keys_strictly() {
        assert!(is_safe_env_key("DXVK_ASYNC"));
        assert!(is_safe_env_key("_VAPOR_TEST_1"));
        assert!(!is_safe_env_key("1BAD"));
        assert!(!is_safe_env_key("FOO;BAR"));
        assert!(!is_safe_env_key(""));
    }

    #[test]
    fn splits_quoted_launch_args() {
        let parsed = split_args(r#"-dx12 -windowed -path "C:\My Games\Test" -novid"#);
        assert_eq!(parsed, vec!["-dx12", "-windowed", "-path", r"C:\My Games\Test", "-novid"]);
    }

    #[test]
    fn parses_hex_affinity_masks() {
        assert_eq!(parse_affinity_mask(Some("0xFFFFFFFF")), None);
        assert_eq!(parse_affinity_mask(Some("0x00FF")), Some(0xFF));
        assert_eq!(parse_affinity_mask(Some("invalid")), None);
    }

    #[test]
    fn creates_and_restores_real_save_snapshot() {
        let base = std::env::temp_dir().join(format!("vapor_test_saves_{}", std::process::id()));
        let src = base.join("live_save");
        let _ = fs::remove_dir_all(&base);
        fs::create_dir_all(src.join("slot1")).unwrap();
        fs::write(src.join("slot1").join("save.dat"), b"PROGRESS_V1").unwrap();

        let snap = create_save_snapshot(
            "test_game".to_string(),
            "Snapshot_UnitTest".to_string(),
            None,
            Some(src.to_string_lossy().to_string()),
        )
        .unwrap();
        assert_eq!(snap.file_count, 1);
        assert!(snap.total_bytes >= 11);

        // Mutate live save, then restore from snapshot
        fs::write(src.join("slot1").join("save.dat"), b"CORRUPTED").unwrap();
        let restored = restore_save_snapshot(snap.path.clone(), None, None).unwrap();
        assert_eq!(restored.restored_files, 1);
        assert_eq!(fs::read(src.join("slot1").join("save.dat")).unwrap(), b"PROGRESS_V1");

        let _ = fs::remove_dir_all(&base);
        let _ = fs::remove_dir_all(&snap.path);
    }

    #[test]
    fn rejects_snapshot_when_save_directory_missing() {
        let err = create_save_snapshot(
            "test_missing_game".to_string(),
            "Snapshot_Missing".to_string(),
            None,
            Some(r"Z:\non_existent_vapor_save_dir_xyz".to_string()),
        )
        .unwrap_err();
        assert!(err.contains("No save directory found"));
    }

    #[test]
    fn creates_and_rotates_auto_save_copy() {
        let base = std::env::temp_dir().join(format!("vapor_test_autocopy_{}", std::process::id()));
        let src = base.join("live_save");
        let _ = fs::remove_dir_all(&base);
        fs::create_dir_all(&src).unwrap();
        fs::write(src.join("slot.sav"), b"SAVE_V1").unwrap();

        let first = backup_game_saves_copy(
            "autocopy_test_game".to_string(),
            None,
            Some(src.to_string_lossy().to_string()),
        )
        .unwrap();
        assert_eq!(first.file_count, 1);
        assert!(Path::new(&first.path).join("slot.sav").is_file());

        // Mutate live save and trigger second copy -> rotates previous copy safely
        fs::write(src.join("slot.sav"), b"SAVE_V2").unwrap();
        let second = backup_game_saves_copy(
            "autocopy_test_game".to_string(),
            None,
            Some(src.to_string_lossy().to_string()),
        )
        .unwrap();
        assert_eq!(fs::read(Path::new(&second.path).join("slot.sav")).unwrap(), b"SAVE_V2");
        let prev_dir = Path::new(&second.path).parent().unwrap().join("AutoSaveCopy_prev");
        assert_eq!(fs::read(prev_dir.join("slot.sav")).unwrap(), b"SAVE_V1");

        // Restore from AutoSaveCopy overwrites corrupted save cleanly
        fs::write(src.join("slot.sav"), b"BROKEN").unwrap();
        let restored = restore_save_snapshot(second.path.clone(), None, None).unwrap();
        assert_eq!(restored.restored_files, 1);
        assert_eq!(fs::read(src.join("slot.sav")).unwrap(), b"SAVE_V2");

        let _ = fs::remove_dir_all(&base);
        if let Some(p) = Path::new(&second.path).parent() {
            let _ = fs::remove_dir_all(p);
        }
    }

    #[test]
    fn validates_install_dir_probe_and_process_exe_matching() {
        assert!(!is_safe_install_dir_probe(Path::new(r"C:\")));
        let tmp = std::env::temp_dir().join(format!("vapor_test_dirmatch_{}", std::process::id()));
        let _ = fs::remove_dir_all(&tmp);
        fs::create_dir_all(tmp.join("Binaries").join("Win64")).unwrap();
        assert!(is_safe_install_dir_probe(&tmp));
        assert!(process_exe_matches_dir(
            &tmp.join("Binaries").join("Win64").join("Game-Win64-Shipping.exe"),
            &tmp
        ));
        assert!(!process_exe_matches_dir(Path::new(r"C:\Windows\System32\cmd.exe"), &tmp));
        let _ = fs::remove_dir_all(&tmp);
    }

    #[cfg(windows)]
    #[test]
    fn builds_elevated_env_script_safely() {
        let mut envs = HashMap::new();
        envs.insert("DXVK_ASYNC".to_string(), "1".to_string());
        envs.insert("BAD;KEY".to_string(), "x".to_string());
        let pid_path = PathBuf::from(r"C:\Temp\test.pid");
        let script = build_elevated_env_test_helper(envs, &pid_path);
        assert!(script.contains("Set-Item -Path 'Env:DXVK_ASYNC' -Value '1'"));
        assert!(!script.contains("BAD;KEY"));
    }
}

#[cfg(all(windows, test))]
fn build_elevated_env_test_helper(envs: HashMap<String, String>, pid_path: &Path) -> String {
    build_elevated_ps_script(r"C:\Games\Test.exe", r"C:\Games", "", &Some(envs), pid_path)
}
