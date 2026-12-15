#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod device;
mod huami_auth;
mod watch_transfer;
mod watchface_format;
mod export;

#[derive(serde::Serialize)]
struct RuntimeInfo {
    version: &'static str,
    platform: &'static str,
    transport: &'static str,
}

#[tauri::command]
fn runtime_info() -> RuntimeInfo {
    RuntimeInfo {
        version: env!("CARGO_PKG_VERSION"),
        platform: if cfg!(target_os = "macos") { "macOS · Tauri native" } else { std::env::consts::OS },
        transport: "Authenticated BLE; GTR 2e watch-face transfer (experimental)",
    }
}

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .manage(device::DeviceState::default())
        .invoke_handler(tauri::generate_handler![runtime_info, device::scan_nearby, device::connect_watch, device::cancel_ble_operation, device::inspect_watch, device::authenticate_watch, device::install_watchface, device::watch_connection_status, device::disconnect_watch, export::save_bin, export::save_studio_project])
        .run(tauri::generate_context!())
        .expect("ChronoCraft desktop runtime failed");
}
