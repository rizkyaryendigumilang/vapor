pub mod launcher;
pub mod metadata;
pub mod performance;
pub mod scanner;
pub mod storage;

use tauri::image::Image;
use tauri::menu::{Menu, MenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::Manager;
use tauri_plugin_dialog::DialogExt;

#[tauri::command]
async fn dialog_pick_folder(app: tauri::AppHandle, title: Option<String>) -> Result<Option<String>, String> {
    let mut builder = app.dialog().file();
    if let Some(t) = title.filter(|s| !s.trim().is_empty()) {
        builder = builder.set_title(t);
    }
    let picked = tokio::task::spawn_blocking(move || builder.blocking_pick_folder())
        .await
        .map_err(|e| e.to_string())?;
    Ok(picked.map(|p| p.to_string()))
}

#[tauri::command]
async fn dialog_pick_file(
    app: tauri::AppHandle,
    title: Option<String>,
    filter_name: Option<String>,
    extensions: Option<Vec<String>>,
) -> Result<Option<String>, String> {
    let mut builder = app.dialog().file();
    if let Some(t) = title.filter(|s| !s.trim().is_empty()) {
        builder = builder.set_title(t);
    }
    if let Some(exts) = extensions.filter(|e| !e.is_empty()) {
        let ext_refs: Vec<&str> = exts.iter().map(|s| s.as_str()).collect();
        builder = builder.add_filter(filter_name.as_deref().unwrap_or("Files"), &ext_refs);
    }
    let picked = tokio::task::spawn_blocking(move || builder.blocking_pick_file())
        .await
        .map_err(|e| e.to_string())?;
    Ok(picked.map(|p| p.to_string()))
}

#[tauri::command]
fn window_minimize(window: tauri::WebviewWindow) -> Result<(), String> {
    window.minimize().map_err(|e| e.to_string())
}

#[tauri::command]
fn window_hide(window: tauri::WebviewWindow) -> Result<(), String> {
    window.hide().map_err(|e| e.to_string())
}

#[tauri::command]
fn window_show_and_focus(window: tauri::WebviewWindow) -> Result<(), String> {
    let _ = window.show();
    let _ = window.unminimize();
    let _ = window.set_focus();
    Ok(())
}

#[tauri::command]
fn window_maximize(window: tauri::WebviewWindow) -> Result<(), String> {
    window.maximize().map_err(|e| e.to_string())
}

#[tauri::command]
fn window_unmaximize(window: tauri::WebviewWindow) -> Result<(), String> {
    window.unmaximize().map_err(|e| e.to_string())
}

#[tauri::command]
fn window_is_maximized(window: tauri::WebviewWindow) -> Result<bool, String> {
    window.is_maximized().map_err(|e| e.to_string())
}

#[tauri::command]
fn window_start_dragging(window: tauri::WebviewWindow) -> Result<(), String> {
    window.start_dragging().map_err(|e| e.to_string())
}

#[tauri::command]
fn app_exit(app: tauri::AppHandle) {
    app.exit(0);
}

fn setup_system_tray(app: &tauri::App) -> Result<(), Box<dyn std::error::Error>> {
    let show_item = MenuItem::with_id(app, "show", "Open Vapor Launcher", true, None::<&str>)?;
    let quit_item = MenuItem::with_id(app, "quit", "Quit Vapor", true, None::<&str>)?;
    let menu = Menu::with_items(app, &[&show_item, &quit_item])?;

    let mut tray = TrayIconBuilder::with_id("vapor-tray")
        .tooltip("Vapor Launcher")
        .menu(&menu)
        .show_menu_on_left_click(false)
        .on_menu_event(|app, event| match event.id.as_ref() {
            "show" => {
                if let Some(window) = app.get_webview_window("main") {
                    let _ = window.show();
                    let _ = window.unminimize();
                    let _ = window.set_focus();
                }
            }
            "quit" => {
                app.exit(0);
            }
            _ => {}
        })
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click {
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                ..
            } = event
            {
                let app = tray.app_handle();
                if let Some(window) = app.get_webview_window("main") {
                    let _ = window.show();
                    let _ = window.unminimize();
                    let _ = window.set_focus();
                }
            }
        });

    if let Ok(icon) = Image::from_bytes(include_bytes!("../icons/icon.png")) {
        tray = tray.icon(icon);
    }

    let _ = tray.build(app)?;
    Ok(())
}

fn should_close_to_tray() -> bool {
    let dir = storage::resolve_storage_dir();
    if let Ok(Some(raw)) = storage::read_key_from(&dir, "vapor_settings", false) {
        if let Ok(val) = serde_json::from_str::<serde_json::Value>(&raw) {
            if let Some(flag) = val.get("closeToTray").and_then(|v| v.as_bool()) {
                return flag;
            }
        }
    }
    true
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .on_window_event(|window, event| {
            if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                if should_close_to_tray() {
                    api.prevent_close();
                    let _ = window.hide();
                }
            }
        })
        .setup(|app| {
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.set_title("Vapor Launcher");
            }
            let _ = setup_system_tray(app);
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            window_minimize,
            window_hide,
            window_show_and_focus,
            window_maximize,
            window_unmaximize,
            window_is_maximized,
            window_start_dragging,
            app_exit,
            dialog_pick_folder,
            dialog_pick_file,
            storage::storage_get,
            storage::storage_set,
            scanner::fs_read_dir,
            scanner::fs_read_file,
            scanner::fs_get_stats,
            scanner::scan_executables,
            metadata::net_get,
            metadata::get_env,
            metadata::read_image_data_uri,
            metadata::get_cached_cover,
            metadata::cache_cover_image,
            metadata::get_cover_cache_stats,
            metadata::clear_cover_cache,
            metadata::check_for_updates,
            launcher::launch_game,
            launcher::is_process_alive,
            launcher::check_game_session_pid,
            launcher::kill_process,
            launcher::open_path,
            launcher::highlight_file,
            launcher::open_uri,
            launcher::launch_steam_client,
            launcher::launch_recomp_client,
            launcher::launch_external_tool,
            launcher::create_save_snapshot,
            launcher::backup_game_saves_copy,
            launcher::restore_save_snapshot,
            launcher::open_save_directory,
            performance::detect_hardware_specs,
            performance::get_drive_media_type,
            performance::inspect_game_graphics,
            performance::apply_windows_gpu_profile,
            performance::reset_windows_gpu_profile,
            performance::trim_launcher_resources,
            launcher::end_session_tuning,
        ])
        .run(tauri::generate_context!())
        .expect("error while running Vapor Launcher");
}
