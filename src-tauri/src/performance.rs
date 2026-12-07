use serde::Serialize;
use std::process::Command;
use sysinfo::System;

#[cfg(windows)]
use std::os::windows::process::CommandExt;

#[cfg(windows)]
const CREATE_NO_WINDOW: u32 = 0x0800_0000;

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

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn detects_gpu_vendor_names() {
        assert_eq!(detect_gpu_vendor("NVIDIA GeForce RTX 4060"), "NVIDIA");
        assert_eq!(detect_gpu_vendor("AMD Radeon RX 7800 XT"), "AMD");
        assert_eq!(detect_gpu_vendor("Intel Iris Xe Graphics"), "Intel");
    }
}
