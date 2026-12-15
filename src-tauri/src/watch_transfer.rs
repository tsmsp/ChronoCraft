//! GTR 2e experimental watch-face transfer; strict UIHH v2 preflight.
//! Protocol interoperability implementation; no general firmware installer.
use serde::Serialize;
use sha2::{Digest, Sha256};

pub fn validate_watchface(bytes: &[u8], expected_sha256: &str) -> Result<(), String> {
    if bytes.len() > crate::watchface_format::MAX_SOURCE {
        return Err("Watch-face BIN exceeds 2 MiB experimental limit.".into());
    }
    if format!("{:x}", Sha256::digest(bytes)) != expected_sha256 {
        return Err("Prepared file SHA-256 mismatch.".into());
    }
    crate::watchface_format::validate(bytes)
}

fn metadata(bytes: &[u8], chunk: u16) -> Vec<u8> {
    let size = (bytes.len() as u32).to_le_bytes();
    let mut packet = vec![0xd2, 8]; // watch face type, never system firmware
    packet.extend(size);
    packet.extend(crc32fast::hash(bytes).to_le_bytes());
    packet.extend(chunk.to_le_bytes());
    packet.extend([0, 0, 1]);
    packet.extend(size);
    packet
}
fn config(bytes: &[u8]) -> Vec<u8> {
    let mut packet = vec![0x39, 0];
    packet.extend((bytes.len() as u32).to_le_bytes());
    packet.extend(&bytes[18..22]);
    packet
}
fn check_ack(value: &[u8], command: u8) -> Result<(), String> {
    if value.len() < 3 || value[0] != 0x10 || value[1] != command {
        return Err(format!("Unexpected reply while waiting for stage {command:02x}."));
    }
    if value[2] != 1 {
        return Err(format!("Watch rejected stage {command:02x} (status {:02x}).", value[2]));
    }
    Ok(())
}
fn acknowledged_offset(value: &[u8], expected: usize) -> Result<(), String> {
    if value.len() < 6 || value[0..2] != [0x10, 0xd4] {
        return Err("Missing data-window acknowledgement.".into());
    }
    let offset = u32::from_le_bytes(value[2..6].try_into().unwrap()) as usize;
    if offset != expected { return Err(format!("Watch acknowledged {offset} bytes; expected {expected}. Transfer stopped.")); }
    Ok(())
}

#[derive(Clone, Serialize)]
pub struct TransferProgress {
    pub stage: &'static str,
    pub acknowledged: usize,
    pub total: usize,
}

#[cfg(target_os = "macos")]
mod mac {
    use super::*;
    use btleplug::{api::{Characteristic, CharPropFlags, Peripheral as _, ValueNotification, WriteType}, platform::Peripheral};
    use futures_util::{Stream, StreamExt};
    use std::{pin::Pin, time::Duration};
    use tokio::time::{sleep, timeout};

    type Notifications = Pin<Box<dyn Stream<Item = ValueNotification> + Send>>;

    fn characteristic(p: &Peripheral, service: &str, uuid: &str, props: CharPropFlags) -> Result<Characteristic,String> {
        p.characteristics().into_iter().find(|c| c.service_uuid.to_string() == service
            && c.uuid.to_string() == uuid && c.properties.contains(props))
            .ok_or_else(|| "Required GTR 2e transfer characteristic missing.".into())
    }

    async fn write(p: &Peripheral, c: &Characteristic, bytes: &[u8], mode: WriteType) -> Result<(),String> {
        timeout(Duration::from_secs(5), p.write(c, bytes, mode)).await
            .map_err(|_| "BLE write timed out".to_string())?
            .map_err(|_| "BLE write failed".to_string())
    }
    async fn reply(stream: &mut Notifications, c: &Characteristic) -> Result<Vec<u8>,String> {
        timeout(Duration::from_secs(18), async {
            loop {
                let n = stream.next().await.ok_or("Notification stream ended")?;
                if n.uuid == c.uuid { return Ok(n.value); }
            }
        }).await.map_err(|_| "Watch acknowledgement timed out".to_string())?
            .map_err(str::to_string)
    }
    async fn command(p: &Peripheral,c: &Characteristic, stream: &mut Notifications, bytes: &[u8]) -> Result<Vec<u8>,String> {
        write(p,c,bytes,WriteType::WithResponse).await?;
        let response = reply(stream,c).await?;
        check_ack(&response,bytes[0])?;
        Ok(response)
    }

    pub async fn send(p: &Peripheral, bytes: &[u8], progress: &tauri::ipc::Channel<TransferProgress>) -> Result<(),String> {
        // The native command validates the exact immutable bytes before calling send.
        let total = bytes.len();
        let emit = |stage, acknowledged| {
            let _ = progress.send(TransferProgress {stage, acknowledged,total});
        };
        let service = "00001530-0000-3512-2118-0009af100700";
        let control = characteristic(p, service,"00001531-0000-3512-2118-0009af100700",CharPropFlags::WRITE | CharPropFlags::NOTIFY)?;
        let data = characteristic(p, service,"00001532-0000-3512-2118-0009af100700",CharPropFlags::WRITE_WITHOUT_RESPONSE)?;
        let configuration = characteristic(p,"0000fee0-0000-1000-8000-00805f9b34fb","00000003-0000-3512-2118-0009af100700",CharPropFlags::WRITE_WITHOUT_RESPONSE)?;
        emit("Negotiating transfer",0);
        let mut stream = timeout(Duration::from_secs(4),p.notifications()).await.map_err(|_| "Notification stream timed out")?.map_err(|_| "Notification stream failed")?;
        timeout(Duration::from_secs(4),p.subscribe(&control)).await.map_err(|_| "Subscription timed out")?.map_err(|_| "Subscription failed")?;
        let parameters = command(p,&control,&mut stream,&[0xd0]).await?;
        if parameters.len() < 6 { return Err("Incomplete watch transfer parameters.".into()); }
        let chunk = u16::from_le_bytes([parameters[4],parameters[5]]);
        if chunk == 0 { return Err("Invalid negotiated transfer window.".into()); }
        write(p,&configuration,&config(bytes),WriteType::WithoutResponse).await?;
        command(p,&control,&mut stream,&metadata(bytes,chunk)).await?;
        command(p,&control,&mut stream,&[0xd3,1]).await?;
        let mut acknowledged = 0usize;
        while acknowledged < total {
            let end = (acknowledged + chunk as usize).min(total);
            // Conservative ATT payload; no assumed negotiated macOS MTU.
            // btleplug 0.11.8 does not expose CoreBluetooth's write-ready callback.
            for packet in bytes[acknowledged..end].chunks(20) {
                write(p,&data,packet,WriteType::WithoutResponse).await?;
                sleep(Duration::from_millis(5)).await;
            }
            acknowledged_offset(&reply(&mut stream,&control).await?,end)?;
            acknowledged = end;
            emit("Transferring — watch acknowledged",acknowledged);
        }
        emit("Verifying transfer",acknowledged);
        command(p,&control,&mut stream,&[0xd5]).await?;
        emit("Finalizing watch face",acknowledged);
        command(p,&control,&mut stream,&[0xd6]).await?;
        emit("Watch acknowledged finalization",acknowledged);
        Ok(())
    }
}
#[cfg(target_os = "macos")]
pub use mac::send;

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn rejects_unknown_and_truncated_files() {
        assert!(validate_watchface(b"UIHH\x02", "").is_err());
        assert!(validate_watchface(&vec![0;348887], "").is_err());
    }
    #[test]
    fn checks_wire_metadata_and_acknowledgements() {
        let bytes = b"123456789";
        let packet = metadata(bytes,512);
        assert_eq!(packet,[0xd2,8,9,0,0,0,0x26,0x39,0xf4,0xcb,0,2,0,0,1,9,0,0,0]);
        assert!(check_ack(&[0x10,0xd6,1],0xd6).is_ok());
        assert!(check_ack(&[0x10,0xd6,4],0xd6).is_err());
        assert!(check_ack(&[0x10,0xd5,1],0xd6).is_err());
        assert!(acknowledged_offset(&[0x10,0xd4,0,2,0,0],512).is_ok());
        assert!(acknowledged_offset(&[0x10,0xd4,0,2,0,0],513).is_err());
    }
}
