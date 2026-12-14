use serde::Serialize;
use std::sync::atomic::{AtomicBool, Ordering};

static SCANNING: AtomicBool = AtomicBool::new(false);

struct ScanGuard;
impl ScanGuard {
    fn acquire() -> Result<Self, String> {
        SCANNING.compare_exchange(false, true, Ordering::AcqRel, Ordering::Acquire)
            .map(|_| Self).map_err(|_| "A Bluetooth scan is already running".into())
    }
}
impl Drop for ScanGuard {
    fn drop(&mut self) { SCANNING.store(false, Ordering::Release); }
}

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

fn candidate(name: &str) -> bool {
    let name = name.to_ascii_lowercase();
    name.contains("amazfit") || name.contains("gtr") || name.contains("zepp")
}

#[cfg(target_os = "macos")]
async fn discover() -> Result<ScanResult, String> {
    use btleplug::{api::{Central, Manager as _, Peripheral as _, ScanFilter}, platform::Manager};
    use std::time::Duration;
    use tokio::time::{sleep, timeout};
    let manager = timeout(Duration::from_secs(20), Manager::new()).await
        .map_err(|_| "Bluetooth initialization timed out. Check macOS Bluetooth permissions.".to_string())?
        .map_err(|e| format!("Bluetooth initialization failed: {e}"))?;
    let adapters = timeout(Duration::from_secs(8), manager.adapters()).await
        .map_err(|_| "Bluetooth adapter lookup timed out".to_string())?
        .map_err(|e| format!("Bluetooth adapter error: {e}"))?;
    let adapter = adapters.into_iter().next().ok_or("No Bluetooth adapter found")?;
    timeout(Duration::from_secs(8), adapter.start_scan(ScanFilter::default())).await
        .map_err(|_| "Bluetooth scan could not start. Check Bluetooth and permissions.".to_string())?
        .map_err(|e| format!("Bluetooth scan could not start: {e}"))?;
    sleep(Duration::from_secs(8)).await;
    timeout(Duration::from_secs(5), adapter.stop_scan()).await
        .map_err(|_| "Bluetooth scan stop timed out".to_string())?
        .map_err(|e| format!("Bluetooth scan stop failed: {e}"))?;
    let peripherals = timeout(Duration::from_secs(5), adapter.peripherals()).await
        .map_err(|_| "Could not retrieve discovered devices".to_string())?
        .map_err(|e| e.to_string())?;
    let mut result = ScanResult { devices: Vec::new(), unnamed_count: 0, read_errors: 0 };
    // Only read advertised properties, never connect, pair, discover GATT or write.
    for peripheral in peripherals.into_iter().take(128) {
        let properties = match timeout(Duration::from_millis(500), peripheral.properties()).await {
            Ok(Ok(Some(p))) => p,
            _ => { result.read_errors += 1; continue; }
        };
        let Some(name) = properties.local_name.filter(|n| !n.trim().is_empty()) else {
            result.unnamed_count += 1; continue;
        };
        result.devices.push(NearbyDevice {
            id: peripheral.id().to_string(),
            candidate: candidate(&name),
            name,
            rssi: properties.rssi,
            advertised_services: properties.services.iter().map(|s| s.to_string()).collect(),
        });
    }
    result.devices.sort_by(|a, b| b.candidate.cmp(&a.candidate).then_with(|| b.rssi.cmp(&a.rssi)).then_with(|| a.name.cmp(&b.name)));
    Ok(result)
}

#[tauri::command]
pub async fn scan_nearby() -> Result<ScanResult, String> {
    let _guard = ScanGuard::acquire()?;
    #[cfg(target_os = "macos")]
    { discover().await }
    #[cfg(not(target_os = "macos"))]
    { Err("Bluetooth discovery is currently implemented only for macOS".into()) }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn advertisement_is_only_a_candidate() {
        assert!(candidate("Amazfit GTR 2"));
        assert!(candidate("ZEPP"));
        assert!(!candidate("AirPods"));
    }
    #[test]
    fn guard_rejects_concurrent_scan() {
        let g = ScanGuard::acquire().unwrap();
        assert!(ScanGuard::acquire().is_err());
        drop(g);
        assert!(ScanGuard::acquire().is_ok());
    }
}
