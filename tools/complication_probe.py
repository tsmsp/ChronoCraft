"""Read-only differential probe for GTR 2 complication samples."""
import argparse
import hashlib
import json
import struct
from pathlib import Path
from inspect_zab import images, load, varint
from decode_source import decode_source


def wire_fields(data):
    """Preserve repeated tags and raw payloads; never guess nested semantics."""
    result = []
    pos = 0
    while pos < len(data):
        start = pos
        tag, pos = varint(data, pos)
        key, wire = tag >> 3, tag & 7
        if not key:
            raise ValueError('zero field tag')
        if wire == 0:
            value, pos = varint(data, pos)
        elif wire in (1, 2, 5):
            if wire == 2:
                size, pos = varint(data, pos)
            else:
                size = 8 if wire == 1 else 4
            if size > len(data)-pos:
                raise ValueError('truncated wire payload')
            value = data[pos:pos+size].hex()
            pos += size
        else:
            raise ValueError('unsupported wire type')
        result.append(dict(tag=key, wire=wire, value=value, raw=data[start:pos].hex()))
    return result


def digest(data):
    return hashlib.sha256(data).hexdigest()


def describe(dial):
    blocks = images(dial)
    first = blocks[0]['offset']
    if first < 48 or first > 65536:
        raise ValueError('unsupported prefix size')
    report = dict(prefixBytes=first, prefixHex=dial[:first].hex(),
                  headerHex=dial[:48].hex(), resources=[dict(index=b['index'], width=b['width'], height=b['height'], offset=b['offset'], pixelSha256=digest(dial[b['dataOffset']:b['end']])) for b in blocks])
    try:
        size = struct.unpack_from('<I', dial, 40)[0]
        if not 0 < size <= first-48:
            raise ValueError('unknown descriptor length')
        desc = wire_fields(dial[48:48+size])
        meta = next(f for f in desc if f['tag']==1 and f['wire']==2)
        fields = wire_fields(bytes.fromhex(meta['value']))
        total = next(f['value'] for f in fields if f['tag']==1 and f['wire']==0)
        start = 48+size
        end = start+total
        table_end = end+4*len(blocks)
        if not start <= end <= table_end <= first:
            raise ValueError('parameter/table bounds mismatch')
        offsets = list(struct.unpack_from('<'+'I'*len(blocks),dial,end))
        if offsets != [b['offset']-table_end for b in blocks]:
            raise ValueError('resource index mismatch')
        report.update(descriptor=desc, parameters=wire_fields(dial[start:end]), resourceOffsets=offsets, structureRecognized=True)
    except (ValueError, StopIteration, struct.error) as exc:
        report.update(structureRecognized=False, structureError=str(exc))
    return report


def inspect_package(path):
    _, dial, source = load(path)
    if decode_source(source)[0] != dial:
        raise ValueError('source and dial mismatch')
    return describe(dial)


def compare(before, after):
    changes = {}
    for key in ('descriptor', 'parameters'):
        if key in before and key in after:
            tags = sorted({f['tag'] for r in (before,after) for f in r[key]})
            changes[key] = [dict(tag=t,before=a,after=b) for t in tags
                            if (a:=[f for f in before[key] if f['tag']==t]) != (b:=[f for f in after[key] if f['tag']==t])]
    a,b = before['resources'],after['resources']
    return dict(before=before, after=after, changedFields=changes,
                resourceCountDelta=len(b)-len(a),
                addedPixelHashes=sorted({r['pixelSha256'] for r in b}-{r['pixelSha256'] for r in a}),
                removedPixelHashes=sorted({r['pixelSha256'] for r in a}-{r['pixelSha256'] for r in b}))


def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('baseline',type=Path)
    p.add_argument('sample',type=Path,nargs='?')
    p.add_argument('--out',type=Path)
    a=p.parse_args()
    base=inspect_package(a.baseline)
    report=compare(base,inspect_package(a.sample)) if a.sample else base
    text=json.dumps(report,indent=2)+'\n'
    if a.out:
        with a.out.open('x',encoding='utf-8') as f: f.write(text)
    else: print(text,end='')

if __name__=='__main__': main()
