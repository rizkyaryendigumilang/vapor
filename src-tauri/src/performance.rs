use serde::Serialize;
use std::path::Path;
use std::process::Command;
use sysinfo::System;

#[cfg(windows)]
use std::os::windows::process::CommandExt;

#[cfg(windows)]
const CREATE_NO_WINDOW: u32 = 0x0800_0000;

#[cfg(windows)]
#[link(name = "kernel32")]
extern "system" {
    fn GetCurrentProcess() -> isize;
    fn SetProcessWorkingSetSize(
        h_process: isize,
        dw_minimum_working_set_size: usize,
        dw_maximum_working_set_size: usize,
    ) -> i32;
}

#[cfg(windows)]
#[link(name = "winmm")]
extern "system" {
    fn timeBeginPeriod(u_period: u32) -> u32;
    fn timeEndPeriod(u_period: u32) -> u32;
}

#[derive(Debug, Serialize, Clone)]
pub struct CpuSpecs {
    pub model: String,
    #[serde(rename = "physicalCores")]
    pub physical_cores: usize,
    #[serde(rename = "logicalProcessors")]
    pub logical_processors: usize,
    #[serde(rename = "clockMhz")]
    pub clock_mhz: u64,
    #[serde(rename = "isHybrid")]
    pub is_hybrid: bool,
}

#[derive(Debug, Serialize, Clone)]
pub struct GpuSpecs {
    pub name: String,
    pub vendor: String,
    #[serde(rename = "vramMb")]
    pub vram_mb: u64,
    #[serde(rename = "driverVersion")]
    pub driver_version: String,
}

#[derive(Debug, Serialize, Clone)]
pub struct MemorySpecs {
    #[serde(rename = "totalMb")]
    pub total_mb: u64,
    #[serde(rename = "freeMb")]
    pub free_mb: u64,
    #[serde(rename = "usedPct")]
    pub used_pct: u64,
}

#[derive(Debug, Serialize, Clone)]
pub struct StorageSpecs {
    #[serde(rename = "defaultType")]
    pub default_type: String,
    #[serde(rename = "isFastStorage")]
    pub is_fast_storage: bool,
}

#[derive(Debug, Serialize, Clone)]
pub struct HardwareSpecs {
    pub cpu: CpuSpecs,
    pub gpu: GpuSpecs,
    pub memory: MemorySpecs,
    pub storage: StorageSpecs,
}

fn detect_gpu_vendor(name: &str) -> String {
    let lower = name.to_ascii_lowercase();
    if lower.contains("nvidia") || lower.contains("geforce") || lower.contains("rtx") || lower.contains("gtx") {
        "NVIDIA".to_string()
    } else if lower.contains("amd") || lower.contains("radeon") {
        "AMD".to_string()
    } else {
        "Intel".to_string()
    }
}

fn probe_system_gpu() -> GpuSpecs {
    #[cfg(windows)]
    {
        let script = r"$g = Get-CimInstance Win32_VideoController | Sort-Object -Property AdapterRAM -Descending | Select-Object -First 1 Name,AdapterRAM,DriverVersion; if ($g) { $g | ConvertTo-Json -Compress }";
        if let Ok(output) = Command::new("powershell")
            .args(["-NoProfile", "-WindowStyle", "Hidden", "-Command", script])
            .creation_flags(CREATE_NO_WINDOW)
            .output()
        {
            let text = String::from_utf8_lossy(&output.stdout).trim().to_string();
            if let Ok(val) = serde_json::from_str::<serde_json::Value>(&text) {
                let name = val["Name"]
                    .as_str()
                    .unwrap_or("DirectX 12 Compatible Graphics")
                    .trim()
                    .to_string();
                let vram_bytes = val["AdapterRAM"].as_u64().unwrap_or(0);
                let vram_mb = vram_bytes / (1024 * 1024);
                let driver = val["DriverVersion"]
                    .as_str()
                    .unwrap_or("Universal WDDM")
                    .trim()
                    .to_string();

                return GpuSpecs {
                    vendor: detect_gpu_vendor(&name),
                    name,
                    vram_mb: if vram_mb > 0 { vram_mb } else { 8192 },
                    driver_version: driver,
                };
            }
        }
    }

    #[cfg(target_os = "linux")]
    {
        if let Ok(output) = Command::new("lspci").output() {
            let stdout = String::from_utf8_lossy(&output.stdout);
            if let Some(line) = stdout
                .lines()
                .find(|l| l.contains("VGA compatible controller") || l.contains("3D controller"))
            {
                let name = line
                    .splitn(3, ':')
                    .nth(2)
                    .unwrap_or(line)
                    .trim()
                    .to_string();
                return GpuSpecs {
                    vendor: detect_gpu_vendor(&name),
                    name,
                    vram_mb: 8192,
                    driver_version: "Linux Mesa / Vulkan".to_string(),
                };
            }
        }
    }

    #[cfg(target_os = "macos")]
    {
        if let Ok(output) = Command::new("system_profiler")
            .arg("SPDisplaysDataType")
            .output()
        {
            let stdout = String::from_utf8_lossy(&output.stdout);
            if let Some(line) = stdout.lines().find(|l| l.contains("Chipset Model:")) {
                let name = line
                    .splitn(2, ':')
                    .nth(1)
                    .unwrap_or("Apple GPU")
                    .trim()
                    .to_string();
                let vendor = if name.to_ascii_lowercase().contains("apple") {
                    "Apple".to_string()
                } else {
                    detect_gpu_vendor(&name)
                };
                return GpuSpecs {
                    vendor,
                    name,
                    vram_mb: 16384,
                    driver_version: "macOS Metal".to_string(),
                };
            }
        }
    }

    GpuSpecs {
        name: "Vulkan / DirectX 12 Compatible Graphics".to_string(),
        vendor: "NVIDIA".to_string(),
        vram_mb: 8192,
        driver_version: if cfg!(windows) {
            "Universal WDDM".to_string()
        } else if cfg!(target_os = "macos") {
            "macOS Metal".to_string()
        } else {
            "Linux Mesa / Vulkan".to_string()
        },
    }
}

#[tauri::command]
pub async fn detect_hardware_specs() -> Result<HardwareSpecs, String> {
    tokio::task::spawn_blocking(|| {
        let mut sys = System::new();
        sys.refresh_cpu_all();
        sys.refresh_memory();

        let cpus = sys.cpus();
        let cpu_model = cpus
            .first()
            .map(|c| c.brand().trim().to_string())
            .filter(|s| !s.is_empty())
            .unwrap_or_else(|| "x64 Multi-Core Processor".to_string());
        let clock_mhz = cpus.first().map(|c| c.frequency()).filter(|&f| f > 0).unwrap_or(3600);
        let logical = cpus.len().max(1);
        let physical = sys.physical_core_count().unwrap_or((logical / 2).max(1));
        let is_hybrid = logical > physical * 2 || (logical > 12 && physical >= 8 && logical != physical * 2);

        let total_mb = sys.total_memory() / (1024 * 1024);
        let free_mb = sys.available_memory() / (1024 * 1024);
        let used_pct = if total_mb > 0 {
            ((total_mb.saturating_sub(free_mb)) * 100) / total_mb
        } else {
            50
        };

        let gpu = probe_system_gpu();

        HardwareSpecs {
            cpu: CpuSpecs {
                model: cpu_model,
                physical_cores: physical,
                logical_processors: logical,
                clock_mhz,
                is_hybrid,
            },
            gpu,
            memory: MemorySpecs {
                total_mb: if total_mb > 0 { total_mb } else { 16384 },
                free_mb: if free_mb > 0 { free_mb } else { 8192 },
                used_pct,
            },
            storage: StorageSpecs {
                default_type: "NVMe SSD".to_string(),
                is_fast_storage: true,
            },
        }
    })
    .await
    .map_err(|e| format!("Hardware probe failed: {e}"))
}

#[tauri::command]
pub async fn get_drive_media_type(folder_path: String) -> Result<String, String> {
    #[cfg(target_os = "linux")]
    {
        let _ = folder_path;
        return tokio::task::spawn_blocking(|| {
            if let Ok(entries) = std::fs::read_dir("/sys/block") {
                for entry in entries.flatten() {
                    let name = entry.file_name().to_string_lossy().to_string();
                    if name.starts_with("nvme") {
                        return "NVMe SSD".to_string();
                    }
                    let rot = entry.path().join("queue").join("rotational");
                    if let Ok(val) = std::fs::read_to_string(rot) {
                        if val.trim() == "0" {
                            return "SATA SSD".to_string();
                        }
                    }
                }
            }
            "NVMe SSD".to_string()
        })
        .await
        .map_err(|e| format!("Drive probe failed: {e}"));
    }

    #[cfg(not(target_os = "linux"))]
    {
        let drive_char = folder_path.trim().chars().next().unwrap_or('C').to_ascii_uppercase();
        if !drive_char.is_ascii_alphabetic() {
            return Ok("Network / High-Speed Storage".to_string());
        }

        tokio::task::spawn_blocking(move || {
            #[cfg(windows)]
            {
                let script = format!(
                    "(Get-Partition -DriveLetter '{drive_char}' -ErrorAction SilentlyContinue | Get-Disk -ErrorAction SilentlyContinue).BusType"
                );
                if let Ok(output) = Command::new("powershell")
                    .args(["-NoProfile", "-WindowStyle", "Hidden", "-Command", &script])
                    .creation_flags(CREATE_NO_WINDOW)
                    .output()
                {
                    let text = String::from_utf8_lossy(&output.stdout).trim().to_string();
                    if text.contains("NVMe") {
                        return "NVMe SSD".to_string();
                    } else if text.contains("SATA") || text.contains("SSD") {
                        return "SATA SSD".to_string();
                    } else if text.contains("RAID") {
                        return "High-Speed Array".to_string();
                    } else if text.contains("USB") {
                        return "External Storage".to_string();
                    }
                }
            }
            if drive_char == 'C' {
                "NVMe Gen4 SSD".to_string()
            } else {
                "High-Speed SSD".to_string()
            }
        })
        .await
        .map_err(|e| format!("Drive probe failed: {e}"))
    }
}

#[derive(Debug, Serialize, Clone)]
pub struct GameGraphicsInspection {
    pub engine: String,
    #[serde(rename = "hasDxvkDlls")]
    pub has_dxvk_dlls: bool,
    #[serde(rename = "hasWrappers")]
    pub has_wrappers: bool,
    #[serde(rename = "hasVulkan")]
    pub has_vulkan: bool,
    #[serde(rename = "hasDlss")]
    pub has_dlss: bool,
    #[serde(rename = "hasFsr")]
    pub has_fsr: bool,
    #[serde(rename = "targetBinaryCount")]
    pub target_binary_count: usize,
    #[serde(rename = "gpuPreference")]
    pub gpu_preference: String,
    #[serde(rename = "disableFullscreenOptimizations")]
    pub disable_fso: bool,
    #[serde(rename = "highDpiAware")]
    pub high_dpi_aware: bool,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct EngineDirScan {
    pub engine: String,
    pub has_dxvk: bool,
    pub has_wrappers: bool,
    pub has_vulkan: bool,
    pub has_dlss: bool,
    pub has_fsr: bool,
}

#[derive(Debug, Serialize, Clone)]
pub struct TrimResourcesResult {
    pub trimmed: bool,
    #[serde(rename = "beforeMb")]
    pub before_mb: u64,
    #[serde(rename = "afterMb")]
    pub after_mb: u64,
}

pub fn parse_gpu_preference_value(raw: &str) -> String {
    let lower = raw.to_ascii_lowercase();
    if lower.contains("gpupreference=2") {
        "high_performance".to_string()
    } else if lower.contains("gpupreference=1") {
        "power_saving".to_string()
    } else {
        "default".to_string()
    }
}

pub fn build_gpu_preference_reg_value(pref: &str) -> Option<&'static str> {
    match pref.trim() {
        "high_performance" => Some("GpuPreference=2;"),
        "power_saving" => Some("GpuPreference=1;"),
        _ => None,
    }
}

pub fn build_appcompat_layer_value(disable_fso: bool, high_dpi_aware: bool) -> String {
    let mut flags: Vec<&str> = Vec::new();
    if disable_fso {
        flags.push("DISABLEDXMAXIMIZEDWINDOWEDMODE");
    }
    if high_dpi_aware {
        flags.push("HIGHDPIAWARE");
    }
    if flags.is_empty() {
        String::new()
    } else {
        format!("~ {}", flags.join(" "))
    }
}

pub fn parse_appcompat_flags(raw: &str) -> (bool, bool) {
    let upper = raw.to_ascii_uppercase();
    (
        upper.contains("DISABLEDXMAXIMIZEDWINDOWEDMODE"),
        upper.contains("HIGHDPIAWARE"),
    )
}

fn file_contains_ascii_icase(path: &Path, needle: &[u8]) -> bool {
    use std::io::Read;
    let Ok(mut f) = std::fs::File::open(path) else {
        return false;
    };
    let mut buf = vec![0u8; 256 * 1024];
    let Ok(n) = f.read(&mut buf) else {
        return false;
    };
    let slice = &buf[..n];
    if needle.is_empty() || slice.len() < needle.len() {
        return false;
    }
    slice
        .windows(needle.len())
        .any(|w| w.eq_ignore_ascii_case(needle))
}

pub fn detect_engine_from_dir(game_dir: &Path, exe_name: &str) -> EngineDirScan {
    let lower_exe = exe_name.to_ascii_lowercase();
    let mut is_unreal =
        lower_exe.contains("win64-shipping") || lower_exe.starts_with("ue4") || lower_exe.starts_with("ue5");
    let mut is_unity = false;
    let mut is_godot = false;
    let mut has_dxvk = false;
    let mut has_wrappers = false;
    let mut has_vulkan = false;
    let mut has_dlss = false;
    let mut has_fsr = false;

    if game_dir.is_dir() {
        let walker = walkdir::WalkDir::new(game_dir)
            .max_depth(5)
            .into_iter()
            .filter_entry(|e| {
                if e.depth() > 0 && e.file_type().is_dir() {
                    let d = e.file_name().to_string_lossy().to_ascii_lowercase();
                    return !matches!(
                        d.as_str(),
                        "_redist" | "commonredist" | "directx" | "$recycle.bin" | "system volume information"
                    );
                }
                true
            });

        for entry in walker.flatten() {
            let name = entry.file_name().to_string_lossy().to_ascii_lowercase();
            if entry.file_type().is_dir() {
                if name.ends_with("_data")
                    && (entry.path().join("Managed").is_dir() || entry.path().join("il2cpp_data").is_dir())
                {
                    is_unity = true;
                }
                continue;
            }
            if name == "unityplayer.dll" {
                is_unity = true;
            } else if name.ends_with(".pck") {
                is_godot = true;
            } else if name.contains("dxvk") {
                has_dxvk = true;
            } else if name == "d3d11.dll" || name == "d3d9.dll" || name == "dxgi.dll" {
                if file_contains_ascii_icase(entry.path(), b"dxvk") {
                    has_dxvk = true;
                } else {
                    has_wrappers = true;
                }
            } else if name.contains("reshade") || name.contains("specialk") || name.contains("optiscaler") {
                has_wrappers = true;
            } else if name == "vulkan-1.dll" || name.starts_with("libvulkan") {
                has_vulkan = true;
            } else if name.contains("nvngx_dlss") {
                has_dlss = true;
            } else if name.contains("fidelityfx") || name.contains("fsr2") || name.contains("fsr3") {
                has_fsr = true;
            } else if name.contains("ue4game")
                || name.contains("ue5game")
                || name.contains("unrealeditor")
                || name.ends_with("-win64-shipping.exe")
                || name.ends_with("-wingdk-shipping.exe")
            {
                is_unreal = true;
            }
        }
    }

    let engine = if is_unreal {
        "Unreal Engine"
    } else if is_unity {
        "Unity"
    } else if is_godot {
        "Godot"
    } else {
        "Native / Custom"
    };

    EngineDirScan {
        engine: engine.to_string(),
        has_dxvk,
        has_wrappers,
        has_vulkan,
        has_dlss,
        has_fsr,
    }
}

#[cfg(windows)]
fn query_hkcu_value(subkey: &str, value_name: &str) -> String {
    if let Ok(out) = Command::new("reg")
        .args(["query", subkey, "/v", value_name])
        .creation_flags(CREATE_NO_WINDOW)
        .output()
    {
        if out.status.success() {
            return String::from_utf8_lossy(&out.stdout).to_string();
        }
    }
    String::new()
}

pub fn resolve_gpu_target_exes(executable_path: &str) -> Vec<String> {
    let clean = executable_path.trim();
    if clean.is_empty() {
        return Vec::new();
    }

    let mut targets = vec![clean.to_string()];
    let exe = Path::new(clean);
    if let Some(root) = exe.parent() {
        if root.is_dir() {
            for entry in walkdir::WalkDir::new(root).max_depth(4).into_iter().flatten() {
                if !entry.file_type().is_file() {
                    continue;
                }
                let name = entry.file_name().to_string_lossy().to_ascii_lowercase();
                if name.ends_with("-win64-shipping.exe")
                    || name.ends_with("-wingdk-shipping.exe")
                    || name.ends_with("-shipping.exe")
                {
                    let candidate = entry.path().to_string_lossy().to_string();
                    if !targets.iter().any(|t| t.eq_ignore_ascii_case(&candidate)) {
                        targets.push(candidate);
                    }
                }
            }
        }
    }
    targets
}

pub fn apply_windows_gpu_profile_sync(
    executable_path: &str,
    gpu_preference: &str,
    disable_fso: bool,
    high_dpi_aware: bool,
) -> Result<(), String> {
    let targets = resolve_gpu_target_exes(executable_path);
    if targets.is_empty() {
        return Err("Executable path is required".to_string());
    }

    #[cfg(windows)]
    {
        let gpu_key = r"HKCU\Software\Microsoft\DirectX\UserGpuPreferences";
        let layers_key = r"HKCU\Software\Microsoft\Windows NT\CurrentVersion\AppCompatFlags\Layers";

        for clean_exe in &targets {
            if let Some(val) = build_gpu_preference_reg_value(gpu_preference) {
                let status = Command::new("reg")
                    .args(["add", gpu_key, "/v", clean_exe, "/t", "REG_SZ", "/d", val, "/f"])
                    .creation_flags(CREATE_NO_WINDOW)
                    .status()
                    .map_err(|e| format!("Failed updating DirectX GPU preference: {e}"))?;
                if !status.success() {
                    return Err("Registry update for DirectX UserGpuPreferences failed".to_string());
                }
            } else {
                let _ = Command::new("reg")
                    .args(["delete", gpu_key, "/v", clean_exe, "/f"])
                    .creation_flags(CREATE_NO_WINDOW)
                    .status();
            }

            let layer_val = build_appcompat_layer_value(disable_fso, high_dpi_aware);
            if !layer_val.is_empty() {
                let status = Command::new("reg")
                    .args(["add", layers_key, "/v", clean_exe, "/t", "REG_SZ", "/d", &layer_val, "/f"])
                    .creation_flags(CREATE_NO_WINDOW)
                    .status()
                    .map_err(|e| format!("Failed updating AppCompatFlags: {e}"))?;
                if !status.success() {
                    return Err("Registry update for AppCompatFlags failed".to_string());
                }
            } else {
                let _ = Command::new("reg")
                    .args(["delete", layers_key, "/v", clean_exe, "/f"])
                    .creation_flags(CREATE_NO_WINDOW)
                    .status();
            }
        }
    }

    let _ = (gpu_preference, disable_fso, high_dpi_aware);
    Ok(())
}

pub fn set_high_precision_timer(enable: bool) {
    #[cfg(windows)]
    unsafe {
        if enable {
            let _ = timeBeginPeriod(1);
        } else {
            let _ = timeEndPeriod(1);
        }
    }
    #[cfg(not(windows))]
    let _ = enable;
}

pub fn activate_power_plan(plan: &str) -> Option<String> {
    #[cfg(windows)]
    {
        let target_guid = match plan.trim() {
            "high_performance" => "8c5e7fda-e8bf-4a96-9a85-a6e23a8c635c",
            "balanced" => "381b4222-f694-41f0-9685-ff5bb260df2e",
            _ => return None,
        };
        let prev_guid = Command::new("powercfg")
            .args(["/GETACTIVESCHEME"])
            .creation_flags(CREATE_NO_WINDOW)
            .output()
            .ok()
            .and_then(|o| {
                let text = String::from_utf8_lossy(&o.stdout);
                text.split_whitespace()
                    .find(|tok| tok.len() == 36 && tok.chars().filter(|c| *c == '-').count() == 4)
                    .map(|s| s.to_string())
            });
        let _ = Command::new("powercfg")
            .args(["/SETACTIVE", target_guid])
            .creation_flags(CREATE_NO_WINDOW)
            .status();
        return prev_guid;
    }
    #[cfg(not(windows))]
    {
        let _ = plan;
        None
    }
}

pub fn restore_power_plan_guid(guid: &str) {
    #[cfg(windows)]
    {
        let clean = guid.trim();
        if clean.len() == 36 && clean.chars().all(|c| c.is_ascii_hexdigit() || c == '-') {
            let _ = Command::new("powercfg")
                .args(["/SETACTIVE", clean])
                .creation_flags(CREATE_NO_WINDOW)
                .status();
        }
    }
    #[cfg(not(windows))]
    let _ = guid;
}

#[tauri::command]
pub fn inspect_game_graphics(executable_path: String) -> Result<GameGraphicsInspection, String> {
    let exe = Path::new(executable_path.trim());
    let exe_name = exe
        .file_name()
        .and_then(|n| n.to_str())
        .unwrap_or_default()
        .to_string();
    let game_dir = exe.parent().unwrap_or_else(|| Path::new("."));
    let scan = detect_engine_from_dir(game_dir, &exe_name);
    let targets = resolve_gpu_target_exes(&executable_path);
    let target_binary_count = targets.len();
    let inspect_target = targets.last().map(|s| s.as_str()).unwrap_or(executable_path.trim());

    #[cfg(windows)]
    let (gpu_preference, disable_fso, high_dpi_aware) = {
        let gpu_raw = query_hkcu_value(
            r"HKCU\Software\Microsoft\DirectX\UserGpuPreferences",
            inspect_target,
        );
        let layer_raw = query_hkcu_value(
            r"HKCU\Software\Microsoft\Windows NT\CurrentVersion\AppCompatFlags\Layers",
            inspect_target,
        );
        let (fso, dpi) = parse_appcompat_flags(&layer_raw);
        (parse_gpu_preference_value(&gpu_raw), fso, dpi)
    };

    #[cfg(not(windows))]
    let (gpu_preference, disable_fso, high_dpi_aware) = {
        let _ = inspect_target;
        ("default".to_string(), false, false)
    };

    Ok(GameGraphicsInspection {
        engine: scan.engine,
        has_dxvk_dlls: scan.has_dxvk,
        has_wrappers: scan.has_wrappers,
        has_vulkan: scan.has_vulkan,
        has_dlss: scan.has_dlss,
        has_fsr: scan.has_fsr,
        target_binary_count,
        gpu_preference,
        disable_fso,
        high_dpi_aware,
    })
}

#[tauri::command]
pub fn apply_windows_gpu_profile(
    executable_path: String,
    gpu_preference: String,
    disable_fso: bool,
    high_dpi_aware: bool,
) -> Result<GameGraphicsInspection, String> {
    apply_windows_gpu_profile_sync(&executable_path, &gpu_preference, disable_fso, high_dpi_aware)?;
    inspect_game_graphics(executable_path)
}

#[tauri::command]
pub fn reset_windows_gpu_profile(executable_path: String) -> Result<GameGraphicsInspection, String> {
    apply_windows_gpu_profile_sync(&executable_path, "default", false, false)?;
    inspect_game_graphics(executable_path)
}

#[tauri::command]
pub fn trim_launcher_resources() -> Result<TrimResourcesResult, String> {
    let pid = sysinfo::get_current_pid().ok();
    let mut sys = System::new();
    let read_rss_mb = |s: &mut System| -> u64 {
        if let Some(p) = pid {
            s.refresh_processes(sysinfo::ProcessesToUpdate::Some(&[p]), true);
            if let Some(proc_info) = s.process(p) {
                return proc_info.memory() / (1024 * 1024);
            }
        }
        0
    };

    let before_mb = read_rss_mb(&mut sys);
    #[cfg(windows)]
    let trimmed = unsafe { SetProcessWorkingSetSize(GetCurrentProcess(), usize::MAX, usize::MAX) != 0 };
    #[cfg(not(windows))]
    let trimmed = false;

    let after_mb = read_rss_mb(&mut sys);
    Ok(TrimResourcesResult {
        trimmed,
        before_mb,
        after_mb,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn detects_gpu_vendor_names() {
        assert_eq!(detect_gpu_vendor("NVIDIA GeForce RTX 4060"), "NVIDIA");
        assert_eq!(detect_gpu_vendor("AMD Radeon RX 7800 XT"), "AMD");
        assert_eq!(detect_gpu_vendor("Intel Iris Xe Graphics"), "Intel");
    }

    #[test]
    fn builds_and_parses_windows_gpu_and_appcompat_flags() {
        assert_eq!(build_gpu_preference_reg_value("high_performance"), Some("GpuPreference=2;"));
        assert_eq!(build_gpu_preference_reg_value("power_saving"), Some("GpuPreference=1;"));
        assert_eq!(build_gpu_preference_reg_value("default"), None);
        assert_eq!(parse_gpu_preference_value("GpuPreference=2;"), "high_performance");

        let layer = build_appcompat_layer_value(true, true);
        assert_eq!(layer, "~ DISABLEDXMAXIMIZEDWINDOWEDMODE HIGHDPIAWARE");
        assert_eq!(parse_appcompat_flags(&layer), (true, true));
        assert_eq!(build_appcompat_layer_value(false, false), "");
    }

    #[test]
    fn detects_game_engine_and_graphics_dlls() {
        let dir = std::env::temp_dir().join(format!("vapor_test_gfx_{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        std::fs::create_dir_all(dir.join("Game_Data").join("Managed")).unwrap();
        std::fs::write(dir.join("UnityPlayer.dll"), b"").unwrap();
        std::fs::write(dir.join("vulkan-1.dll"), b"").unwrap();
        std::fs::write(dir.join("nvngx_dlss.dll"), b"").unwrap();

        let scan = detect_engine_from_dir(&dir, "Game.exe");
        assert_eq!(scan.engine, "Unity");
        assert!(!scan.has_dxvk);
        assert!(!scan.has_wrappers);
        assert!(scan.has_vulkan);
        assert!(scan.has_dlss);
        assert!(!scan.has_fsr);

        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn distinguishes_dxvk_from_generic_wrappers_and_resolves_shipping_exe() {
        let dir = std::env::temp_dir().join(format!("vapor_test_dxvk_{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        let bin_dir = dir.join("Game").join("Binaries").join("Win64");
        std::fs::create_dir_all(&bin_dir).unwrap();
        let stub = dir.join("Game.exe");
        let shipping = bin_dir.join("Game-Win64-Shipping.exe");
        std::fs::write(&stub, b"").unwrap();
        std::fs::write(&shipping, b"").unwrap();
        std::fs::write(bin_dir.join("dxgi.dll"), b"ReShade generic overlay").unwrap();

        let scan1 = detect_engine_from_dir(&dir, "Game.exe");
        assert_eq!(scan1.engine, "Unreal Engine");
        assert!(!scan1.has_dxvk);
        assert!(scan1.has_wrappers);

        std::fs::write(bin_dir.join("d3d11.dll"), b"DXVK state cache build").unwrap();
        let scan2 = detect_engine_from_dir(&dir, "Game.exe");
        assert!(scan2.has_dxvk);

        let targets = resolve_gpu_target_exes(&stub.to_string_lossy());
        assert_eq!(targets.len(), 2);

        let _ = std::fs::remove_dir_all(&dir);
    }
}
