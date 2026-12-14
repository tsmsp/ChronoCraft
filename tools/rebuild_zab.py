"""Experimental reference-based GTR 2 ZAB rebuilder, not a device installer."""
import argparse
import io
import json
import struct
import zipfile
from pathlib import Path
from decode_source import decode_source
from inspect_zab import load, images

BLOCK = 4096


def resource_index(dial):
    blocks = images(dial)
    if len(blocks) != 5 or blocks[0]['offset'] != 172 or blocks[-1]['end'] != len(dial):
        raise ValueError('unsupported reference layout')
    offsets = struct.unpack_from('<5I', dial, 149)
    if list(offsets) != [b['offset']-169 for b in blocks]:
        raise ValueError('resource index mismatch')
    return list(offsets)


def compress_block(block):
    positions = {}
    tokens = []
    i = 0
    while i < len(block):
        key = block[i:i+3]
        prev = positions.get(key)
        n = 0
        if prev is not None and i-prev >= 3 and i+7 < len(block):
            limit = min(33, len(block)-i-4)
            while n < limit and block[prev+n] == block[i+n]:
                n += 1
        if n >= 3:
            value = ((i-prev)<<7) | ((n-2)<<2) | 3
            tokens.append((1, value.to_bytes(3, 'little')))
            advance = n
        else:
            tokens.append((0, block[i:i+1]))
            advance = 1
        for j in range(i, i+advance):
            if j+3 <= len(block):
                positions[block[j:j+3]] = j
        i += advance
    out = bytearray()
    for i in range(0, len(tokens), 31):
        group = tokens[i:i+31]
        ctrl = 0x80000000 | sum(flag<<j for j,(flag,_) in enumerate(group))
        out.extend(struct.pack('<I', ctrl))
        for _, token in group:
            out.extend(token)
    return bytes(out)


def encode_source(dial, reference):
    if len(reference)<40 or reference[:6] != b'UIHH\x02\x00':
        raise ValueError('invalid reference source')
    if struct.unpack_from('<I', reference, 22)[0] != len(reference):
        raise ValueError('unknown source length field')
    body = bytearray()
    end = len(dial)//BLOCK*BLOCK
    for i in range(0,end,BLOCK):
        block = dial[i:i+BLOCK]
        compressed = compress_block(block)
        flag, payload = (0x4f,compressed) if len(compressed)<BLOCK else (0x4e,block)
        body.extend(struct.pack('<BII',flag,len(payload)+9,BLOCK))
        body.extend(payload)
    body.extend(dial[end:])
    head = bytearray(reference[:40])
    struct.pack_into('<I',head,22,40+len(body))
    struct.pack_into('<I',head,32,len(dial))
    source = bytes(head+body)
    if decode_source(source)[0] != dial:
        raise ValueError('encoder round-trip mismatch')
    return source


def rebuild(reference, output):
    manifest, dial, source = load(reference)
    index = resource_index(dial)
    if decode_source(source)[0] != dial:
        raise ValueError('reference mismatch')
    if manifest['zpks'][0].get('md5') or manifest.get('bundleInfo',{}).get('csc'):
        raise ValueError('signed or hashed reference not supported')
    nested_name = manifest['zpks'][0]['name']
    new_source = encode_source(dial,source)
    inner = io.BytesIO()
    with zipfile.ZipFile(inner,'w',compression=zipfile.ZIP_STORED) as z:
        z.writestr('/source.bin',new_source)
    with zipfile.ZipFile(reference) as src, zipfile.ZipFile(output,'x',compression=zipfile.ZIP_STORED) as dst:
        for item in src.infolist():
            content = inner.getvalue() if item.filename.lstrip('/') == nested_name else src.read(item)
            dst.writestr(item,content)
    m,d,s = load(output)
    decoded,stats=decode_source(s)
    if m!=manifest or d!=dial or decoded!=dial:
        raise ValueError('rebuilt package mismatch')
    return dict(resourceOffsets=index, originalSourceBytes=len(source), rebuiltSourceBytes=len(s), identicalDial=True, identicalManifest=True, decodedMatchesDial=True, **stats)


def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('reference',type=Path);p.add_argument('output',type=Path)
    a=p.parse_args()
    print(json.dumps(rebuild(a.reference,a.output),indent=2))


if __name__=='__main__':
    main()
