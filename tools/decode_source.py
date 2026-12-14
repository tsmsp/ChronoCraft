"""Decode the observed UIHH v2 / QuickLZ level 3 watch-face container."""
import argparse
import hashlib
import json
from pathlib import Path
import struct

BLOCK = 4096
LIMIT = 64 * 1024 * 1024


def decode_source(data):
    if len(data) < 40 or data[:6] != b'UIHH\x02\x00':
        raise ValueError('unsupported UIHH header')
    total = struct.unpack_from('<I', data, 32)[0]
    if not 0 < total <= LIMIT:
        raise ValueError('invalid decoded size')
    out = bytearray()
    p = 40
    compressed = raw = 0
    for _ in range(total // BLOCK):
        if p + 9 > len(data):
            raise ValueError('truncated block header')
        flag, packed, size = struct.unpack_from('<BII', data, p)
        end = p + packed
        p += 9
        if flag not in (0x4e, 0x4f) or size != BLOCK or packed < 9 or end > len(data):
            raise ValueError('invalid block header')
        if flag == 0x4e:
            if end-p != BLOCK:
                raise ValueError('invalid raw block size')
            out.extend(data[p:end]); p = end; raw += 1
            continue
        block = bytearray()
        while len(block) < size:
            if p+4 > end:
                raise ValueError('truncated control word')
            ctrl = struct.unpack_from('<I', data, p)[0]; p += 4
            if not ctrl >> 31:
                raise ValueError('invalid control word')
            for bit in range(31):
                if len(block) == size:
                    break
                if p >= end:
                    raise ValueError('truncated token')
                if not ctrl >> bit & 1:
                    block.append(data[p]); p += 1; continue
                word = int.from_bytes(data[p:min(p+4,end)], 'little')
                if word & 3 == 0:
                    width, dist, length = 1, (word & 255) >> 2, 3
                elif word & 3 == 1:
                    width, dist, length = 2, (word & 65535) >> 2, 3
                elif word & 3 == 2:
                    width, dist, length = 2, (word & 65535) >> 6, ((word >> 2) & 15) + 3
                elif word & 127 == 3:
                    width, dist, length = 4, word >> 15, ((word >> 7) & 255) + 3
                else:
                    width, dist, length = 3, (word & 0xffffff) >> 7, ((word >> 2) & 31) + 2
                if p+width > end or not 0 < dist <= len(block) or len(block)+length > size:
                    raise ValueError('invalid match')
                p += width
                for _ in range(length):
                    block.append(block[-dist])
        if p != end:
            raise ValueError('unexpected compressed block remainder')
        out.extend(block); compressed += 1
    tail = total % BLOCK
    if len(data)-p != tail:
        raise ValueError('invalid raw tail size')
    out.extend(data[p:])
    return bytes(out), dict(compressedBlocks=compressed, rawBlocks=raw, tailBytes=tail, decodedBytes=total)


def main():
    from inspect_zab import load
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('package', type=Path)
    parser.add_argument('--out', type=Path)
    args = parser.parse_args()
    _, dial, source = load(args.package)
    decoded, stats = decode_source(source)
    stats.update(sourceBytes=len(source), identicalToDial=decoded == dial, decodedSha256=hashlib.sha256(decoded).hexdigest())
    if args.out is not None:
        with args.out.open('xb') as f:
            f.write(decoded)
    print(json.dumps(stats, indent=2))
    if decoded != dial:
        raise SystemExit(1)


if __name__ == '__main__':
    main()
