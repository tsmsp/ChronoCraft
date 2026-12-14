//! Existing-key challenge response for the GTR 2 / 2e family.
//! Protocol interoperability only; no pairing, key replacement or firmware writes.
use aes::{Aes128, cipher::{BlockEncrypt, KeyInit, generic_array::GenericArray}};
use zeroize::Zeroizing;

pub const AUTH_SERVICE: &str = "0000fee1-0000-1000-8000-00805f9b34fb";
pub const AUTH_CHAR: &str = "00000009-0000-3512-2118-0009af100700";
pub const CHALLENGE_REQUEST: [u8; 5] = [0x82, 0x00, 0x02, 0x01, 0x00];

pub fn parse_key(text: &str) -> Result<Zeroizing<[u8;16]>, &'static str> {
    let text = text.trim();
    let text = text.strip_prefix("0x").or_else(|| text.strip_prefix("0X")).unwrap_or(text);
    if text.len() != 32 || !text.bytes().all(|b| b.is_ascii_hexdigit()) {
        return Err("Auth key must contain exactly 32 hexadecimal digits.");
    }
    let mut key = Zeroizing::new([0u8;16]);
    for i in 0..16 {
        key[i] = u8::from_str_radix(&text[2*i..2*i+2], 16).map_err(|_| "Invalid auth key")?;
    }
    Ok(key)
}
pub fn challenge_response(key: &[u8;16], data: &[u8]) -> Result<Zeroizing<[u8;18]>, &'static str> {
    if data.len() != 19 || data[0] != 0x10 || data[1] & 0x0f != 2 || data[2] != 1 {
        return Err("Watch rejected the challenge request or returned an unsupported response.");
    }
    let cipher = Aes128::new(GenericArray::from_slice(key));
    let mut response = Zeroizing::new([0u8;18]);
    response[0] = 0x83;
    response[1] = 0x00;
    response[2..].copy_from_slice(&data[3..]);
    cipher.encrypt_block(GenericArray::from_mut_slice(&mut response[2..]));
    Ok(response)
}
pub fn confirmed(data: &[u8]) -> bool {
    data.len() >= 3 && data[0] == 0x10 && data[1] & 0x0f == 3 && data[2] == 1
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn standard_aes_vector() {
        let key = parse_key("000102030405060708090a0b0c0d0e0f").unwrap();
        let challenge = [0x10,0x82,1,0x00,0x11,0x22,0x33,0x44,0x55,0x66,0x77,0x88,0x99,0xaa,0xbb,0xcc,0xdd,0xee,0xff];
        assert_eq!(&*challenge_response(&key,&challenge).unwrap(), &[0x83,0,0x69,0xc4,0xe0,0xd8,0x6a,0x7b,0x04,0x30,0xd8,0xcd,0xb7,0x80,0x70,0xb4,0xc5,0x5a]);
    }
    #[test]
    fn rejects_bad_inputs_and_unconfirmed_replies() {
        assert!(parse_key("1234").is_err());
        assert!(parse_key("000102030405060708090a0b0c0d0e0g").is_err());
        assert!(parse_key("0x000102030405060708090a0b0c0d0e0f").is_ok());
        assert!(!confirmed(&[0x10,0x83,4]));
        assert!(!confirmed(&[0x10,0x82,1]));
        assert!(confirmed(&[0x10,0x83,1]));
        assert!(challenge_response(&[0;16], &[0x10,0x82,1]).is_err());
    }
}
