use serde::Serialize;
use tokio::sync::Mutex;
use std::sync::atomic::{AtomicU64, Ordering};

#[cfg(target_os = "macos")]
use btleplug::{
    api::{Central, CharPropFlags, Manager as _, Peripheral as _, ScanFilter},
    platform::{Adapter, Manager, Peripheral},
};
#[cfg(target_os = "macos")]
use std::{collections::HashMap, time::Duration};
#[cfg(target_os = "macos")]
use tokio::time::{sleep, timeout};

#[derive(Serialize)]
pub struct NearbyDevice {
    id: String,
    name: String,
    rssi: Option<i16>,
    candidate: bool,
    advertised_services: Vec<String>,
}
#[derive(Serialize)]
pub struct ScanResult {
    devices: Vec<NearbyDevice>,
    unnamed_count: usize,
    read_errors: usize,
}
#[derive(Serialize, Clone, Default)]
pub struct DeviceInformation {
    manufacturer: Option<String>,
    model: Option<String>,
    firmware: Option<String>,
    hardware: Option<String>,
    software: Option<String>,
}
#[derive(Serialize, Clone)]
pub struct CharacteristicInfo {
    uuid: String,
    properties: String,
}
#[derive(Serialize, Clone)]
pub struct ServiceInfo {
    uuid: String,
    characteristics: Vec<CharacteristicInfo>,
}
#[derive(Serialize, Clone)]
pub struct ConnectionReport {
    name: String,
    link_state: &'static str,
    information: DeviceInformation,
    services: Vec<ServiceInfo>,
    notices: Vec<String>,
}

#[cfg(target_os = "macos")]
struct Active {
    peripheral: Peripheral,
    report: ConnectionReport,
}
#[derive(Default)]
struct Session {
    #[cfg(target_os = "macos")]
    _manager: Option<Manager>,
    #[cfg(target_os = "macos")]
    _adapter: Option<Adapter>,
    #[cfg(target_os = "macos")]
    candidates: HashMap<String, (Peripheral, String)>,
    #[cfg(target_os = "macos")]
    active: Option<Active>,
}
#[derive(Default)]
pub struct DeviceState(Mutex<Session>, AtomicU64);

// The cancellation signal is independent of the session mutex. A stalled
// Bluetooth request cannot prevent the UI from requesting cancellation.
#[cfg(any(target_os = "macos", test))]
async fn cancelled(generation: &AtomicU64, start: u64) {
    while generation.load(Ordering::Acquire) == start {
        tokio::time::sleep(std::time::Duration::from_millis(100)).await;
    }
}

#[tauri::command]
pub fn cancel_ble_operation(state: tauri::State<'_, DeviceState>) {
    state.1.fetch_add(1, Ordering::AcqRel);
}

fn trace_stage(stage: &str) {
    // Local terminal diagnostics only. Do not log identifiers, keys or payloads.
    eprintln!("[ChronoCraft BLE] {stage}");
}

fn candidate(name: &str) -> bool {
    let name = name.to_ascii_lowercase();
    name.contains("amazfit") || name.contains("gtr") || name.contains("zepp")
}
fn standard_uuid(id: u16) -> String {
    format!("0000{id:04x}-0000-1000-8000-00805f9b34fb")
}
fn read_label(service: &str, characteristic: &str) -> Option<&'static str> {
    if service != standard_uuid(0x180a) { return None; }
    match characteristic {
        "00002a29-0000-1000-8000-00805f9b34fb" => Some("manufacturer"),
        "00002a24-0000-1000-8000-00805f9b34fb" => Some("model"),
        "00002a26-0000-1000-8000-00805f9b34fb" => Some("firmware"),
        "00002a27-0000-1000-8000-00805f9b34fb" => Some("hardware"),
        "00002a28-0000-1000-8000-00805f9b34fb" => Some("software"),
        _ => None,
    }
}

#[cfg(target_os = "macos")]
async fn discover(session: &mut Session) -> Result<ScanResult, String> {
    if session.active.is_some() { return Err("Disconnect the current Bluetooth session before scanning again.".into()); }
    session.candidates.clear();
    // Avoid rebuilding CoreBluetooth's manager on every scan.
    if session._manager.is_none() {
        session._manager = Some(timeout(Duration::from_secs(8), Manager::new()).await
            .map_err(|_| "Bluetooth initialization timed out. Check macOS Bluetooth permissions.".to_string())?
            .map_err(|e| format!("Bluetooth initialization failed: {e}"))?);
    }
    let manager = session._manager.as_ref().expect("manager initialized");
    if session._adapter.is_none() {
        let adapters = timeout(Duration::from_secs(3), manager.adapters()).await
            .map_err(|_| "Bluetooth adapter lookup timed out".to_string())?
            .map_err(|e| format!("Bluetooth adapter error: {e}"))?;
        session._adapter = Some(adapters.into_iter().next().ok_or("No Bluetooth adapter found")?);
    }
    let adapter = session._adapter.as_ref().expect("adapter initialized").clone();
    timeout(Duration::from_secs(3), adapter.start_scan(ScanFilter::default())).await
        .map_err(|_| "Bluetooth scan could not start. Check Bluetooth and permissions.".to_string())?
        .map_err(|e| format!("Bluetooth scan could not start: {e}"))?;
    sleep(Duration::from_secs(5)).await;
    timeout(Duration::from_secs(3), adapter.stop_scan()).await
        .map_err(|_| "Bluetooth scan stop timed out".to_string())?
        .map_err(|e| format!("Bluetooth scan stop failed: {e}"))?;
    let peripherals = timeout(Duration::from_secs(3), adapter.peripherals()).await
        .map_err(|_| "Could not retrieve discovered devices".to_string())?
        .map_err(|e| e.to_string())?;
    let mut result = ScanResult { devices: Vec::new(), unnamed_count: 0, read_errors: 0 };
    // Shared deadline rather than 128 independent 500 ms waits.
    let deadline = tokio::time::Instant::now() + Duration::from_secs(3);
    for peripheral in peripherals.into_iter().take(128) {
        if tokio::time::Instant::now() >= deadline { break; }
        let properties = match tokio::time::timeout_at(deadline.min(tokio::time::Instant::now() + Duration::from_millis(350)), peripheral.properties()).await {
            Ok(Ok(Some(p))) => p,
            _ => { result.read_errors += 1; continue; }
        };
        let Some(name) = properties.local_name.filter(|n| !n.trim().is_empty()) else {
            result.unnamed_count += 1; continue;
        };
        let id = peripheral.id().to_string();
        let is_candidate = candidate(&name);
        if is_candidate { session.candidates.insert(id.clone(), (peripheral, name.clone())); }
        result.devices.push(NearbyDevice {
            id, candidate: is_candidate, name, rssi: properties.rssi,
            advertised_services: properties.services.iter().map(|s| s.to_string()).collect(),
        });
    }
    result.devices.sort_by(|a, b| b.candidate.cmp(&a.candidate).then_with(|| b.rssi.cmp(&a.rssi)).then_with(|| a.name.cmp(&b.name)));
    // Retain the native objects that own the discovered peripheral handles.
    trace_stage("scan completed");
    Ok(result)
}

#[cfg(target_os = "macos")]
async fn refresh_link(active: &mut Active) {
    active.report.link_state = match timeout(Duration::from_secs(2), active.peripheral.is_connected()).await {
        Ok(Ok(true)) => "connected",
        Ok(Ok(false)) => "disconnected",
        _ => "unknown",
    };
}

#[cfg(target_os = "macos")]
async fn stop_link(active: &mut Active) -> bool {
    let outcome = timeout(Duration::from_secs(3), active.peripheral.disconnect()).await;
    refresh_link(active).await;
    matches!(outcome, Ok(Ok(()))) && active.report.link_state == "disconnected"
}

#[cfg(target_os = "macos")]
async fn connect_selected(session: &mut Session, id: &str, generation: &AtomicU64, start: u64) -> Result<ConnectionReport, String> {
    if session.active.is_some() { return Err("Disconnect the previous session first.".into()); }
    let (peripheral, name) = session.candidates.get(id).cloned()
        .ok_or("Select an Amazfit candidate from the latest scan.")?;
    session.active = Some(Active { peripheral, report: ConnectionReport {
        name, link_state: "unknown", information: DeviceInformation::default(),
        services: Vec::new(), notices: Vec::new(),
    }});
    let active = session.active.as_mut().expect("active assigned");
    trace_stage("connect requested");
    // In btleplug 0.11.8 macOS, connect() already discovers services.
    // Do not repeat discovery or read protected characteristics automatically.
    let failure = tokio::select! {
        biased;
        _ = cancelled(generation, start) => Some("Connection canceled by user".to_string()),
        outcome = timeout(Duration::from_secs(12), active.peripheral.connect()) => match outcome {
            Ok(Ok(())) => None,
            Ok(Err(_)) => Some("BLE connection failed".to_string()),
            Err(_) => Some("BLE connection timed out (12 seconds)".to_string()),
        }
    };
    if let Some(message) = failure {
        trace_stage("connect canceled, failed or timed out; requesting disconnect");
        let clean = stop_link(active).await;
        active.report.notices.push(message);
        if !clean {
            active.report.link_state = "unknown";
            active.report.notices.push("Disconnect not confirmed. Use Disconnect before retrying; the OS request may still be pending.".into());
        }
        let result = active.report.clone();
        if clean { session.active = None; }
        return Ok(result);
    }
    refresh_link(active).await;
    if active.report.link_state == "connected" {
        trace_stage("BLE link confirmed");
        active.report.notices.push("BLE link established. Device information is optional; Huami authentication has not been attempted.".into());
    } else {
        trace_stage("BLE link not confirmed");
        active.report.notices.push("The OS did not confirm the link. Disconnect before retrying.".into());
    }
    Ok(active.report.clone())
}

#[cfg(target_os = "macos")]
async fn inspect_selected(active: &mut Active, generation: &AtomicU64, start: u64) -> ConnectionReport {
    refresh_link(active).await;
    if active.report.link_state != "connected" { return active.report.clone(); }
    active.report.services.clear();
    active.report.information = DeviceInformation::default();
    trace_stage("optional device information requested");
    // Services are cached by macOS connect(); no additional discovery request.
    let deadline = tokio::time::Instant::now() + Duration::from_secs(6);
    let mut halted = false;
    let mut count = 0;
    for service in active.peripheral.services().into_iter().take(64) {
        let uuid = service.uuid.to_string();
        let mut info = ServiceInfo { uuid: uuid.clone(), characteristics: Vec::new() };
        for characteristic in service.characteristics.into_iter().take(128) {
            let char_uuid = characteristic.uuid.to_string();
            info.characteristics.push(CharacteristicInfo { uuid: char_uuid.clone(), properties: format!("{:?}", characteristic.properties) });
            let Some(label) = read_label(&uuid, &char_uuid) else { continue; };
            if halted || count >= 5 || !characteristic.properties.contains(CharPropFlags::READ) { continue; }
            if tokio::time::Instant::now() >= deadline { halted = true; continue; }
            count += 1;
            let read = tokio::select! {
                biased;
                _ = cancelled(generation, start) => None,
                result = tokio::time::timeout_at(deadline.min(tokio::time::Instant::now() + Duration::from_secs(2)), active.peripheral.read(&characteristic)) => {
                    match result { Ok(Ok(value)) => Some(value), _ => None }
                }
            };
            let Some(value) = read else { halted = true; continue; };
            if value.len() > 256 { continue; }
            if let Ok(value) = String::from_utf8(value) {
                let clean = value.trim_matches('\0').trim().to_string();
                if clean.is_empty() || clean.chars().any(char::is_control) { continue; }
                match label {
                    "manufacturer" => active.report.information.manufacturer = Some(clean),
                    "model" => active.report.information.model = Some(clean),
                    "firmware" => active.report.information.firmware = Some(clean),
                    "hardware" => active.report.information.hardware = Some(clean),
                    "software" => active.report.information.software = Some(clean),
                    _ => {},
                }
            }
        }
        active.report.services.push(info);
    }
    if halted {
        active.report.notices.push("Information read interrupted or unavailable. Remaining reads skipped; disconnect before retrying diagnostics.".into());
        // A timed-out CoreBluetooth read may still be in flight. Do not issue
        // additional read requests against the same characteristic.
        let clean = stop_link(active).await;
        if !clean { active.report.link_state = "unknown"; }
    } else { refresh_link(active).await; }
    if active.report.notices.len() > 8 { active.report.notices.drain(..active.report.notices.len()-8); }
    trace_stage("optional device information finished");
    active.report.clone()
}

#[tauri::command]
pub async fn scan_nearby(state: tauri::State<'_, DeviceState>) -> Result<ScanResult, String> {
    let mut session = state.0.try_lock().map_err(|_| "Bluetooth operation already running")?;
    #[cfg(target_os = "macos")]
    { discover(&mut session).await }
    #[cfg(not(target_os = "macos"))]
    { let _ = &mut session; Err("Bluetooth discovery currently requires macOS".into()) }
}

#[tauri::command]
pub async fn connect_watch(state: tauri::State<'_, DeviceState>, id: String) -> Result<ConnectionReport, String> {
    let mut session = state.0.try_lock().map_err(|_| "Bluetooth operation already running")?;
    #[cfg(target_os = "macos")]
    { let start = state.1.load(Ordering::Acquire); connect_selected(&mut session, &id, &state.1, start).await }
    #[cfg(not(target_os = "macos"))]
    { let _ = (&mut session, id); Err("Bluetooth connection currently requires macOS".into()) }
}

#[tauri::command]
pub async fn inspect_watch(state: tauri::State<'_, DeviceState>) -> Result<ConnectionReport, String> {
    let mut session = state.0.try_lock().map_err(|_| "Bluetooth operation already running")?;
    #[cfg(target_os = "macos")]
    {
        let start = state.1.load(Ordering::Acquire);
        let active = session.active.as_mut().ok_or("Connect your watch first.")?;
        Ok(inspect_selected(active, &state.1, start).await)
    }
    #[cfg(not(target_os = "macos"))]
    { let _ = &mut session; Err("Bluetooth diagnostics require macOS".into()) }
}

#[tauri::command]
pub async fn watch_connection_status(state: tauri::State<'_, DeviceState>) -> Result<Option<ConnectionReport>, String> {
    let mut session = state.0.try_lock().map_err(|_| "Bluetooth operation already running")?;
    #[cfg(target_os = "macos")]
    {
        if let Some(active) = session.active.as_mut() {
            refresh_link(active).await;
            return Ok(Some(active.report.clone()));
        }
        Ok(None)
    }
    #[cfg(not(target_os = "macos"))]
    { let _ = &mut session; Ok(None) }
}

#[tauri::command]
pub async fn disconnect_watch(state: tauri::State<'_, DeviceState>) -> Result<(), String> {
    let mut session = state.0.try_lock().map_err(|_| "Bluetooth operation already running")?;
    #[cfg(target_os = "macos")]
    {
        if let Some(active) = session.active.as_mut() {
            if !stop_link(active).await {
                return Err("Could not confirm disconnect. Refresh status and retry; if necessary restart ChronoCraft.".into());
            }
        }
        session.active = None;
        session.candidates.clear();
        trace_stage("disconnect confirmed");
    }
    #[cfg(not(target_os = "macos"))]
    { let _ = &mut session; }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn advertisement_is_only_a_candidate() {
        assert!(candidate("Amazfit GTR 2e"));
        assert!(candidate("Amazfit GTR 2"));
        assert!(!candidate("AirPods"));
    }
    #[test]
    fn read_allowlist_excludes_serial_and_vendor_services() {
        let info = standard_uuid(0x180a);
        assert_eq!(read_label(&info, &standard_uuid(0x2a24)), Some("model"));
        assert_eq!(read_label(&info, &standard_uuid(0x2a26)), Some("firmware"));
        assert_eq!(read_label(&info, &standard_uuid(0x2a25)), None);
        assert_eq!(read_label(&standard_uuid(0xfee0), &standard_uuid(0x2a24)), None);
    }
    #[tokio::test]
    async fn cancellation_does_not_need_session_mutex() {
        let state = DeviceState::default();
        let _guard = state.0.try_lock().unwrap();
        let start = state.1.load(Ordering::Acquire);
        state.1.fetch_add(1, Ordering::AcqRel);
        tokio::time::timeout(std::time::Duration::from_millis(200), cancelled(&state.1, start)).await.unwrap();
    }
    #[test]
    fn mutex_excludes_concurrent_operations() {
        let state = DeviceState::default();
        let guard = state.0.try_lock().unwrap();
        assert!(state.0.try_lock().is_err());
        drop(guard);
        assert!(state.0.try_lock().is_ok());
    }
}
