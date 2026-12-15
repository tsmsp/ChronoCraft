//! Bounded parser for the observed UIHH v2 watch-face format.
//! 454 px image resources are a compatibility signal, not model certification.
pub const MAX_SOURCE: usize = 2 * 1024 * 1024;
const MAX_DIAL: usize = 16 * 1024 * 1024;
const BLOCK: usize = 4096;

fn le32(bytes: &[u8], offset: usize) -> Option<u32> {
    Some(u32::from_le_bytes(bytes.get(offset..offset.checked_add(4)?)?.try_into().ok()?))
}

fn decode(source: &[u8]) -> Option<Vec<u8>> {
    if source.len() < 40 || source.len() > MAX_SOURCE || !source.starts_with(b"UIHH\x02\x00")
        || le32(source,22)? as usize != source.len() { return None; }
    let size = le32(source,32)? as usize;
    if size == 0 || size > MAX_DIAL { return None; }
    let mut out = Vec::with_capacity(size);
    let mut pos = 40usize;
    while size - out.len() >= BLOCK {
        let start = out.len();
        let flag = *source.get(pos)?;
        let packed = le32(source,pos+1)? as usize;
        if packed < 9 || le32(source,pos+5)? != BLOCK as u32 { return None; }
        let end = pos.checked_add(packed)?;
        if end > source.len() { return None; }
        pos += 9;
        match flag {
            78 => {
                if end - pos != BLOCK { return None; }
                out.extend_from_slice(&source[pos..end]);
                pos = end;
            }
            79 => {
                while out.len() - start < BLOCK {
                    if end - pos < 4 { return None; }
                    let ctrl = le32(source,pos)?;
                    pos += 4;
                    if ctrl >> 31 == 0 { return None; }
                    for bit in 0..31 {
                        if out.len() - start == BLOCK { break; }
                        if pos >= end { return None; }
                        if ctrl & (1u32 << bit) == 0 {
                            out.push(source[pos]); pos += 1; continue;
                        }
                        let mut word = 0u32;
                        for (j,b) in source[pos..end].iter().take(4).enumerate() {
                            word |= (*b as u32) << (8*j);
                        }
                        let (width,dist,len) = match word & 3 {
                            0 => (1,(word & 255)>>2,3),
                            1 => (2,(word & 65535)>>2,3),
                            2 => (2,(word & 65535)>>6,((word>>2)&15)+3),
                            _ if word & 127 == 3 => (4,word>>15,((word>>7)&255)+3),
                            _ => (3,(word & 0xffffff)>>7,((word>>2)&31)+2),
                        };
                        let (dist,len) = (dist as usize,len as usize);
                        if width > end-pos || dist==0 || dist>out.len()-start || len>BLOCK-(out.len()-start) { return None; }
                        pos += width;
                        for _ in 0..len {
                            let value=out[out.len()-dist];
                            out.push(value);
                        }
                    }
                }
                if pos != end { return None; }
            }
            _ => return None,
        }
    }
    if source.len().checked_sub(pos)? != size-out.len() { return None; }
    out.extend_from_slice(&source[pos..]);
    Some(out)
}

pub fn validate(source: &[u8]) -> Result<(),String> {
    let dial=decode(source).ok_or("Unsupported or malformed UIHH v2 watch-face data (2 MiB source / 16 MiB decoded limit).")?;
    // Require the observed contiguous BGRA resource stream, including a
    // 454x454 resource. Unknown control/layout fields are not interpreted.
    let mut p=0usize;
    let mut count=0usize;
    let mut found_454=false;
    let mut previous_end=None;
    while p+24<=dial.len() {
        if !dial[p..].starts_with(b"BM\xff\xff") {p+=1;continue;}
        let w=le32(&dial,p+4).unwrap_or(0) as usize;
        let h=le32(&dial,p+8).unwrap_or(0) as usize;
        if w==0 || h==0 || w>1024 || h>1024 || le32(&dial,p+12)!=Some(32)
            || le32(&dial,p+16)!=Some(24) || le32(&dial,p+20)!=Some(1) {p+=1;continue;}
        let end=p+24+w*h*4;
        if end>dial.len() {return Err("Truncated BGRA resource.".into());}
        if previous_end.is_some_and(|last|last!=p) {return Err("Non-contiguous image resource stream.".into());}
        if w>454 || h>454 {return Err("Image resource exceeds the GTR 2e canvas.".into());}
        if w==h && w==390 {return Err("390 px resource suggests a different target; conversion required.".into());}
        found_454 |= w==454 && h==454;
        count+=1;
        if count>512 {return Err("Too many image resources.".into());}
        previous_end=Some(end);p=end;
    }
    if !found_454 || previous_end!=Some(dial.len()) {
        return Err("A contiguous 454 px watch-face resource stream is required.".into());
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    fn raw_face(size: u32) -> Vec<u8> {
        let mut dial=vec![0;24+(size*size*4) as usize];
        dial[..4].copy_from_slice(b"BM\xff\xff");
        for (i,v) in [size,size,32,24,1].iter().enumerate() {
            dial[4+i*4..8+i*4].copy_from_slice(&v.to_le_bytes());
        }
        let mut source=vec![0;40];source[..6].copy_from_slice(b"UIHH\x02\x00");
        source[32..36].copy_from_slice(&(dial.len() as u32).to_le_bytes());
        let mut blocks=dial.chunks_exact(BLOCK);
        for block in &mut blocks {
            source.push(78);source.extend(4105u32.to_le_bytes());
            source.extend(4096u32.to_le_bytes());source.extend(block);
        }
        source.extend(blocks.remainder());
        let n=source.len() as u32;source[22..26].copy_from_slice(&n.to_le_bytes());source
    }
    #[test]
    fn accepts_structural_454_candidate_but_not_other_canvas() {
        assert!(validate(&raw_face(454)).is_ok());
        assert!(validate(&raw_face(390)).is_err());
        assert!(validate(&raw_face(466)).is_err());
    }
    #[test]
    fn rejects_truncated_or_malformed() {
        let mut b=raw_face(454);b[40]=0;assert!(validate(&b).is_err());
        let mut b=raw_face(454);b.pop();assert!(validate(&b).is_err());
        assert!(validate(b"UIHH\x02").is_err());
        assert!(validate(b"HMDIAL").is_err());
    }
}
