use serde::Serialize;
use tokio::sync::Mutex;
use std::sync::atomic::{AtomicU64, Ordering};

#[cfg(target_os = "macos")]
use btleplug::{
    api::{Central, CentralEvent, CharPropFlags, Manager as _, Peripheral as _, ScanFilter},
    platform::{Adapter, Manager, Peripheral},
};
#[cfg(target_os = "macos")]
use std::{collections::HashMap, pin::Pin, time::Duration};
#[cfg(target_os = "macos")]
use futures_util::{FutureExt, Stream, StreamExt};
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
    auth_state: &'static str,
    transfer_attempted: bool,
    information: DeviceInformation,
    services: Vec<ServiceInfo>,
    notices: Vec<String>,
}

#[cfg(target_os = "macos")]
struct Active {
    peripheral: Peripheral,
    report: ConnectionReport,
    events: Pin<Box<dyn Stream<Item = CentralEvent> + Send>>,
    disconnect_observed: bool,
    status_probe_failed: bool,
    events_closed: bool,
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

// Use the event stream established before connect. In btleplug 0.11.8 a
// disconnected peripheral is removed from the native map; is_connected()
// may never reply for that handle. Do not continuously probe a stale handle.
#[cfg(target_os = "macos")]
fn record_event(active: &mut Active, event: CentralEvent) {
    if let CentralEvent::DeviceDisconnected(id) = event {
        if id == active.peripheral.id() {
            if !active.disconnect_observed {
                active.report.notices.push("Bluetooth disconnect event received from the adapter.".into());
                trace_stage("adapter disconnect event received");
            }
            active.disconnect_observed = true;
            active.report.link_state = "disconnected";
            active.report.auth_state = "not attempted";
        }
    }
}

#[cfg(target_os = "macos")]
fn drain_events(active: &mut Active) {
    if active.events_closed { return; }
    for _ in 0..256 {
        match active.events.next().now_or_never() {
            Some(Some(event)) => record_event(active, event),
            Some(None) => {
                active.events_closed = true;
                if !active.disconnect_observed {
                    active.report.link_state = "unknown";
                    active.report.notices.push("Bluetooth event stream closed; reconnect required.".into());
                    trace_stage("event stream closed");
                }
                break;
            },
            None => break,
        }
    }
}

#[cfg(target_os = "macos")]
fn cache_services(active: &mut Active) {
    active.report.services = active.peripheral.services().into_iter().take(64).map(|service| ServiceInfo {
        uuid: service.uuid.to_string(),
        characteristics: service.characteristics.into_iter().take(128).map(|c| CharacteristicInfo {
            uuid: c.uuid.to_string(), properties: format!("{:?}", c.properties),
        }).collect(),
    }).collect();
    eprintln!("[ChronoCraft BLE] cached GATT services: {}", active.report.services.len());
}

#[cfg(target_os = "macos")]
async fn refresh_link(active: &mut Active) {
    drain_events(active);
    if active.disconnect_observed || active.events_closed || active.status_probe_failed
        || active.report.link_state != "connected" { return; }
    match timeout(Duration::from_secs(2), active.peripheral.is_connected()).await {
        Ok(Ok(true)) => {},
        Ok(Ok(false)) => {
            active.report.link_state = "disconnected";
            trace_stage("adapter reports link absent");
        },
        Ok(Err(_)) | Err(_) => {
            active.status_probe_failed = true;
            active.report.link_state = "unknown";
            active.report.notices.push("Status probe failed or timed out. Further native status probes paused; watching disconnect events. Disconnect before retrying.".into());
            trace_stage("status probe failed; further probes paused");
        },
    }
    drain_events(active);
    if active.report.link_state != "connected" { active.report.auth_state = "not attempted"; }
}

#[cfg(target_os = "macos")]
async fn stop_link(active: &mut Active) -> bool {
    drain_events(active);
    if active.disconnect_observed { return true; }
    let _ = timeout(Duration::from_secs(3), active.peripheral.disconnect()).await;
    drain_events(active);
    if !active.disconnect_observed && !active.events_closed {
        // Wait briefly for the matching event rather than querying a removed
        // peripheral. Unrelated peripheral events never confirm this disconnect.
        let deadline = tokio::time::Instant::now() + Duration::from_secs(1);
        while !active.disconnect_observed {
            match tokio::time::timeout_at(deadline, active.events.next()).await {
                Ok(Some(event)) => record_event(active, event),
                Ok(None) => { active.events_closed = true; break; },
                Err(_) => break,
            }
        }
    }
    if !active.disconnect_observed { active.report.link_state = "unknown"; }
    active.report.auth_state = "not attempted";
    active.disconnect_observed
}

#[cfg(target_os = "macos")]
async fn connect_selected(session: &mut Session, id: &str, generation: &AtomicU64, start: u64) -> Result<ConnectionReport, String> {
    if session.active.is_some() { return Err("Disconnect the previous session first.".into()); }
    let (peripheral, name) = session.candidates.get(id).cloned()
        .ok_or("Select an Amazfit candidate from the latest scan.")?;
    let adapter = session._adapter.as_ref().ok_or("Scan for watches first.")?;
    let events = timeout(Duration::from_secs(2), adapter.events()).await
        .map_err(|_| "Bluetooth event stream initialization timed out")?
        .map_err(|_| "Bluetooth event stream unavailable")?;
    session.active = Some(Active { peripheral, events, disconnect_observed: false,
        status_probe_failed: false, events_closed: false, report: ConnectionReport {
        name, link_state: "unknown", auth_state: "not attempted", transfer_attempted: false, information: DeviceInformation::default(),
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
    // connect() returned successfully and supplied its GATT snapshot.
    // Preserve that evidence even if a later status request fails.
    cache_services(active);
    active.report.link_state = "connected";
    drain_events(active);
    refresh_link(active).await;
    if active.report.link_state == "connected" {
        trace_stage("BLE link confirmed");
        active.report.notices.push("Initial BLE link confirmed. Cached GATT services are not proof of current connection.".into());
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
    active.report.information = DeviceInformation::default();
    trace_stage("optional device information requested");
    // Services are cached by macOS connect(); no additional discovery request.
    let deadline = tokio::time::Instant::now() + Duration::from_secs(6);
    let mut halted = false;
    let mut count = 0;
    for service in active.peripheral.services().into_iter().take(64) {
        let uuid = service.uuid.to_string();
        for characteristic in service.characteristics.into_iter().take(128) {
            let char_uuid = characteristic.uuid.to_string();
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
    }
    if halted {
        active.report.notices.push("Information read interrupted or unavailable. Remaining reads skipped; disconnect before retrying diagnostics.".into());
        // A timed-out CoreBluetooth read may still be in flight. Do not issue
        // additional read requests against the same characteristic.
        let clean = stop_link(active).await;
        if !clean { active.report.link_state = "unknown"; }
    } else { refresh_link(active).await; }
    let excess = active.report.notices.len().saturating_sub(8);
    if excess > 0 { active.report.notices.drain(..excess); }
    trace_stage("optional device information finished");
    active.report.clone()
}


#[cfg(target_os = "macos")]
async fn existing_key_exchange(active: &mut Active, key: &[u8;16]) -> Result<(), &'static str> {
    use crate::huami_auth::{AUTH_SERVICE, AUTH_CHAR, CHALLENGE_REQUEST, challenge_response, confirmed};
    use btleplug::api::WriteType;
    // Bind the only permitted write target to the discovered service and properties.
    let characteristic = active.peripheral.characteristics().into_iter().find(|c|
        c.service_uuid.to_string() == AUTH_SERVICE && c.uuid.to_string() == AUTH_CHAR
        && c.properties.contains(CharPropFlags::NOTIFY)
        && c.properties.contains(CharPropFlags::WRITE_WITHOUT_RESPONSE)
    ).ok_or("Expected GTR 2/2e authentication characteristic unavailable.")?;
    let mut incoming = active.peripheral.notifications().await.map_err(|_| "Notification stream unavailable")?;
    active.peripheral.subscribe(&characteristic).await.map_err(|_| "Auth notification subscription failed")?;
    active.peripheral.write(&characteristic, &CHALLENGE_REQUEST, WriteType::WithoutResponse).await.map_err(|_| "Challenge request failed")?;
    let response = loop {
        let n = incoming.next().await.ok_or("Notification stream ended")?;
        if n.uuid != characteristic.uuid || n.value.first() != Some(&0x10) { continue; }
        break challenge_response(key, &n.value)?;
    };
    active.peripheral.write(&characteristic, &response[..], WriteType::WithoutResponse).await.map_err(|_| "Challenge response write failed")?;
    loop {
        let n = incoming.next().await.ok_or("Notification stream ended")?;
        if n.uuid != characteristic.uuid || n.value.first() != Some(&0x10) { continue; }
        if confirmed(&n.value) { return Ok(()); }
        return Err("Watch rejected authentication or returned an unsupported reply.");
    }
}

#[tauri::command]
pub async fn authenticate_watch(state: tauri::State<'_, DeviceState>, key: String) -> Result<ConnectionReport, String> {
    // No persistence: avoid storing any credential until physical authentication is proven.
    let key = zeroize::Zeroizing::new(key);
    let key = crate::huami_auth::parse_key(&key).map_err(str::to_string)?;
    let mut session = state.0.try_lock().map_err(|_| "Bluetooth operation already running")?;
    #[cfg(target_os = "macos")]
    {
        let start = state.1.load(Ordering::Acquire);
        let active = session.active.as_mut().ok_or("Connect your watch first.")?;
        refresh_link(active).await;
        if active.report.link_state != "connected" { return Err("BLE link is not confirmed.".into()); }
        if !matches!(active.report.name.to_ascii_lowercase().as_str(), "amazfit gtr 2" | "amazfit gtr 2e") {
            return Err("Authentication is limited to advertised GTR 2/2e devices.".into());
        }
        if active.report.auth_state != "not attempted" {
            return Err("Disconnect and reconnect before a new authentication attempt.".into());
        }
        trace_stage("existing-key authentication requested");
        let outcome = tokio::select! {
            biased;
            _ = cancelled(&state.1, start) => Err("Authentication canceled"),
            result = timeout(Duration::from_secs(12), existing_key_exchange(active, &key)) => {
                match result { Ok(result) => result, Err(_) => Err("Authentication timed out") }
            }
        };
        match outcome {
            Ok(()) => {
                active.report.auth_state = "authenticated";
                refresh_link(active).await;
                if active.report.link_state == "connected" && active.report.auth_state == "authenticated" {
                    active.report.notices.push("Watch acknowledged existing-key authentication.".into());
                    trace_stage("authentication acknowledged");
                } else {
                    active.report.auth_state = "not attempted";
                    active.report.notices.push("Authentication reply received but BLE link no longer confirmed.".into());
                }
            },
            Err(message) => {
                // Do not retry on the same session; a native request may still be pending.
                let clean = stop_link(active).await;
                active.report.auth_state = "failed — reconnect required";
                active.report.notices.push(message.into());
                if !clean { active.report.notices.push("Disconnect not confirmed; restart ChronoCraft if needed.".into()); }
                trace_stage("authentication failed or canceled; cleanup requested");
            }
        }
        Ok(active.report.clone())
    }
    #[cfg(not(target_os = "macos"))]
    { let _ = (&mut session, key); Err("Authentication currently requires macOS".into()) }
}


#[tauri::command]
pub async fn install_watchface(state: tauri::State<'_, DeviceState>, bytes: Vec<u8>, expected_sha256: String, progress: tauri::ipc::Channel<crate::watch_transfer::TransferProgress>) -> Result<ConnectionReport, String> {
    crate::watch_transfer::validate_watchface(&bytes, &expected_sha256)?;
    let mut session = state.0.try_lock().map_err(|_| "Bluetooth operation already running")?;
    #[cfg(target_os = "macos")]
    {
        let start = state.1.load(Ordering::Acquire);
        let active = session.active.as_mut().ok_or("Connect your watch first.")?;
        refresh_link(active).await;
        if active.report.link_state != "connected" || active.report.auth_state != "authenticated" {
            return Err("An authenticated BLE session is required.".into());
        }
        if !active.report.name.eq_ignore_ascii_case("Amazfit GTR 2e") {
            return Err("Experimental watch-face transfer is restricted to the GTR 2e.".into());
        }
        if active.report.transfer_attempted {
            return Err("Reconnect before another transfer attempt.".into());
        }
        active.report.transfer_attempted = true;
        trace_stage("watch-face transfer requested");
        let deadline = Duration::from_secs((bytes.len() as u64 / 1800 + 120).clamp(240, 1300));
        let result = tokio::select! {
            biased;
            _ = cancelled(&state.1,start) => Err("Transfer canceled; installation unconfirmed.".into()),
            result = timeout(deadline,crate::watch_transfer::send(&active.peripheral,&bytes,&progress)) => {
                match result { Ok(result) => result, Err(_) => Err("Transfer deadline exceeded; installation unconfirmed.".into()) }
            }
        };
        match result {
            Ok(()) => {
                active.report.notices.push("Watch acknowledged transfer finalization. Verify the actual watch face on the watch.".into());
                trace_stage("watch face finalization acknowledged");
                refresh_link(active).await;
                Ok(active.report.clone())
            },
            Err(message) => {
                let clean = stop_link(active).await;
                trace_stage("transfer stopped; disconnect requested");
                Err(format!("{message} {} Do not reset the watch; check its display before another attempt.", if clean { "Disconnected." } else { "Disconnect not confirmed." }))
            }
        }
    }
    #[cfg(not(target_os = "macos"))]
    { let _ = (&mut session, progress); Err("Watch transfer requires macOS".into()) }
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
