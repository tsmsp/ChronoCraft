"""Read-only inspector for the observed GTR 2 nonOS package format."""
import argparse
import hashlib
import io
import json
from pathlib import Path
import struct
import zipfile
import zlib

MAGIC = b'BM\xff\xff'
LIMIT = 64 * 1024 * 1024


def read_member(archive, name):
    matches = [i for i in archive.infolist() if i.filename.lstrip('/') == name]
    if len(matches) != 1 or matches[0].file_size > LIMIT:
        raise ValueError(f'missing, ambiguous or oversized member: {name}')
    return archive.read(matches[0])


def load(path):
    with zipfile.ZipFile(path) as z:
        manifest = json.loads(read_member(z, 'manifest.json'))
        if manifest.get('configVersion') != 'nonOS':
            raise ValueError('only nonOS packages are supported')
        dial = read_member(z, 'dial.bin')
        entries = manifest.get('zpks', [])
        if len(entries) != 1:
            raise ValueError('expected one nested package')
        nested = read_member(z, entries[0]['name'])
        with zipfile.ZipFile(io.BytesIO(nested)) as inner:
            source = read_member(inner, 'source.bin')
    return manifest, dial, source


def images(dial):
    result, cursor = [], 0
    while True:
        offset = dial.find(MAGIC, cursor)
        if offset < 0:
            break
        cursor = offset + 4
        if offset + 24 > len(dial):
            continue
        w, h, bpp, header, flags = struct.unpack_from('<5I', dial, offset + 4)
        end = offset + 24 + w * h * 4
        if not (0 < w <= 1024 and 0 < h <= 1024 and (bpp, header, flags) == (32, 24, 1) and end <= len(dial)):
            continue
        result.append(dict(index=len(result), offset=offset, width=w, height=h, dataOffset=offset+24, end=end))
        cursor = end
    if not result:
        raise ValueError('no recognized BGRA image blocks')
    return result


def swap_rb(data):
    if len(data) % 4:
        raise ValueError('invalid pixel data length')
    out = bytearray(data)
    out[0::4], out[2::4] = data[2::4], data[0::4]
    return bytes(out)


def png(w, h, rgba):
    def chunk(name, data):
        return struct.pack('>I', len(data)) + name + data + struct.pack('>I', zlib.crc32(name + data))
    stride = w * 4
    raw = b''.join(b'\0' + rgba[i:i+stride] for i in range(0, len(rgba), stride))
    return b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 6, 0, 0, 0)) + chunk(b'IDAT', zlib.compress(raw)) + chunk(b'IEND', b'')


def varint(data, pos):
    value = 0
    for shift in range(0, 70, 7):
        if pos >= len(data):
            raise ValueError('truncated varint')
        b = data[pos]; pos += 1; value |= (b & 127) << shift
        if b < 128:
            return value, pos
    raise ValueError('oversized varint')


def fields(data):
    pos, result = 0, {}
    while pos < len(data):
        tag, pos = varint(data, pos); key, wire = tag >> 3, tag & 7
        if not key or key in result:
            raise ValueError('unsupported field')
        if wire == 0:
            value, pos = varint(data, pos)
        elif wire in (1, 2, 5):
            if wire == 2:
                size, pos = varint(data, pos)
            else:
                size = 8 if wire == 1 else 4
            if pos + size > len(data):
                raise ValueError('truncated field')
            value = data[pos:pos+size]; pos += size
        else:
            raise ValueError('unsupported wire type')
        result[key] = value
    return result


def pointer_candidates(prefix):
    # Heuristic: find the three-pointer message observed in Heritage 01.
    # Never infer unsupported components from an unknown layout.
    for start in range(len(prefix)):
        if prefix[start] != 0x12:
            continue
        try:
            size, pos = varint(prefix, start+1)
            if pos+size > len(prefix):
                continue
            group = fields(prefix[pos:pos+size])
            if set(group) != {1, 2, 3}:
                continue
            hands = []
            for i, kind in enumerate(('hour', 'minute', 'second'), 1):
                item = fields(group[i]); resource = fields(item[4]); pivot = fields(resource[1])
                cx, cy, px, py, rid = item[1], item[2], pivot[1], pivot[2], resource[2]
                if not all(isinstance(v, int) and 0 <= v <= 1024 for v in (cx, cy, px, py, rid)):
                    raise ValueError('not a pointer')
                hands.append(dict(kind=kind, center=[cx, cy], pivot=[px, py], resourceId=rid))
            return hands
        except (ValueError, KeyError, TypeError, IndexError):
            continue
    return []


def inspect(path, out=None):
    manifest, dial, source = load(path)
    blocks = images(dial)
    report = dict(manifest=manifest, dialBytes=len(dial), sourceBytes=len(source), sourceMagic=source[:4].hex(), dialSha256=hashlib.sha256(dial).hexdigest(), sourceSha256=hashlib.sha256(source).hexdigest(), images=blocks, pointerCandidates=pointer_candidates(dial[:blocks[0]['offset']]), sourceEncoding='unknown')
    for b in blocks:
        raw = dial[b['dataOffset']:b['end']]
        rgba = swap_rb(raw)
        if swap_rb(rgba) != raw:
            raise ValueError('BGRA round-trip failed')
        b['pixelSha256'] = hashlib.sha256(raw).hexdigest()
        if out is not None:
            name = f"image-{b['index']:02d}-{b['width']}x{b['height']}.png"
            (out / name).write_bytes(png(b['width'], b['height'], rgba))
            b['file'] = name
    return report


def main():
    p = argparse.ArgumentParser(description=__doc__)
    sub = p.add_subparsers(dest='command', required=True)
    a = sub.add_parser('inspect'); a.add_argument('package', type=Path); a.add_argument('--out', type=Path)
    b = sub.add_parser('diff'); b.add_argument('before', type=Path); b.add_argument('after', type=Path)
    args = p.parse_args()
    if args.command == 'inspect':
        if args.out is not None:
            args.out.mkdir(parents=True, exist_ok=False)
        report = inspect(args.package, args.out)
        if args.out is not None:
            (args.out / 'report.json').write_text(json.dumps(report, indent=2)+'\n', encoding='utf-8')
    else:
        a, b = inspect(args.before), inspect(args.after)
        report = {k: {'before': a[k], 'after': b[k]} for k in a if a[k] != b[k]}
    print(json.dumps(report, indent=2))


if __name__ == '__main__':
    main()
