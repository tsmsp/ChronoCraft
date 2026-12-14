"""Experimental three-pointer layout compiler. Desktop validation only."""
import argparse
import hashlib
import io
import json
import math
from pathlib import Path
import struct
import zipfile

from asset_encoder import REFERENCE, read_png
from inspect_zab import load, images, pointer_candidates, swap_rb
from decode_source import decode_source
from rebuild_zab import encode_source
from layout_core import assemble, bitmap


def verify_reference(dial):
    if hashlib.sha256(dial).hexdigest() != REFERENCE:
        raise ValueError('requires exact Heritage 01 reference')
    blocks = images(dial)
    pointers = pointer_candidates(dial[:172])
    if len(blocks) != 5 or len(pointers) != 3:
        raise ValueError('unsupported reference')
    rebuilt = assemble(dial, [(p['center'], p['pivot']) for p in pointers],
                       [dial[b['offset']:b['end']] for b in blocks])
    if rebuilt != dial:
        raise ValueError('reference serialization mismatch')


def resolve_asset(root, name):
    path = (root / name).resolve()
    if not path.is_relative_to(root.resolve()):
        raise ValueError('asset outside project')
    return read_png(path)


def coords(obj, width, height):
    x, y = obj['x'], obj['y']
    if not (type(x) is int and type(y) is int and 0 <= x < width and 0 <= y < height):
        raise ValueError('coordinates outside canvas or image')
    return x, y


def thumbnail(background, hands):
    w,h,rgba = background
    out = bytearray(rgba)
    for (hw,hh,data),center,pivot,angle in hands:
        co,si = math.cos(math.radians(angle)),math.sin(math.radians(angle))
        for y in range(h):
            for x in range(w):
                dx,dy = x+.5-center[0],y+.5-center[1]
                sx = math.floor(dx*co+dy*si+pivot[0])
                sy = math.floor(-dx*si+dy*co+pivot[1])
                if not (0<=sx<hw and 0<=sy<hh): continue
                i,j = (sy*hw+sx)*4,(y*w+x)*4
                a = data[i+3]
                for k in range(3):
                    out[j+k] = (data[i+k]*a+out[j+k]*(255-a)+127)//255
    return 306,306,b''.join(out[(int(y*h/306)*w+int(x*w/306))*4:(int(y*h/306)*w+int(x*w/306))*4+4] for y in range(306) for x in range(306))


def compile_layout(reference, design, root):
    if design.get('format') == 'chronocraft-studio-v2':
        raise ValueError('Studio v2 is preview-only; device manifest conversion is not implemented')
    verify_reference(reference)
    bg = resolve_asset(root, design['background'])
    if bg[:2] != (454,454) or any(a != 255 for a in bg[2][3::4]):
        raise ValueError('requires opaque 454x454 background')
    specs = {s['kind']:s for s in design['hands']}
    if len(design['hands']) != 3 or set(specs) != {'hour','minute','second'}:
        raise ValueError('exactly three main hands supported; additional indicators not encoded')
    hands = []
    for kind,angle in zip(('hour','minute','second'), (305,60,192)):
        spec = specs[kind]
        im = resolve_asset(root, spec['path'])
        if im[:2] != (spec['width'],spec['height']):
            raise ValueError('hand dimensions mismatch')
        center = coords(spec['target'],454,454)
        pivot = coords(spec['pivot'],*im[:2])
        # Ensure every nontransparent pixel can rotate without leaving the square canvas.
        radius = max((math.hypot(x+.5-pivot[0],y+.5-pivot[1])
                      for y in range(im[1]) for x in range(im[0])
                      if im[2][(y*im[0]+x)*4+3]),default=0)
        if radius > min(center[0],center[1],454-center[0],454-center[1]):
            raise ValueError('hand rotation exceeds canvas bounds')
        hands.append((im,center,pivot,angle))
    assets = [thumbnail(bg,hands),bg,*[h[0] for h in hands]]
    new = assemble(reference,[(h[1],h[2]) for h in hands],
                   [bitmap(w,h,swap_rb(rgba)) for w,h,rgba in assets])
    blocks = images(new)
    if len(blocks)!=5 or blocks[-1]['end']!=len(new):
        raise ValueError('resource scan failed')
    prefix_end = 48 + struct.unpack_from('<I',new,40)[0] + 12 + struct.unpack_from('<I',new,36)[0]
    table_end = prefix_end + 20
    offsets = list(struct.unpack_from('<5I',new,prefix_end))
    if offsets != [b['offset']-table_end for b in blocks]:
        raise ValueError('resource index mismatch')
    expected = [dict(kind=k,center=list(h[1]),pivot=list(h[2]),resourceId=i+3)
                for i,(k,h) in enumerate(zip(('hour','minute','second'),hands))]
    if pointer_candidates(new[:prefix_end]) != expected:
        raise ValueError('pointer round-trip mismatch')
    for block,(w,h,rgba) in zip(blocks,assets):
        if (block['width'],block['height'])!=(w,h) or swap_rb(new[block['dataOffset']:block['end']])!=rgba:
            raise ValueError('image round-trip mismatch')
    return new,expected,offsets


def build(reference, design_path, output, root):
    manifest,dial,source = load(reference)
    if decode_source(source)[0] != dial or manifest['zpks'][0].get('md5') or manifest.get('bundleInfo',{}).get('csc'):
        raise ValueError('unsupported reference package')
    new,pointers,offsets = compile_layout(dial,json.loads(design_path.read_text()),root)
    encoded = encode_source(new,source)
    nested = manifest['zpks'][0]['name']
    inner,outer = io.BytesIO(),io.BytesIO()
    with zipfile.ZipFile(inner,'w',compression=zipfile.ZIP_STORED) as z:
        z.writestr('/source.bin',encoded)
    with zipfile.ZipFile(reference) as src, zipfile.ZipFile(outer,'w',compression=zipfile.ZIP_STORED) as dst:
        for item in src.infolist():
            name = item.filename.lstrip('/')
            dst.writestr(item,inner.getvalue() if name==nested else new if name=='dial.bin' else src.read(item))
    m,d,s = load(outer)
    if m!=manifest or d!=new or decode_source(s)[0]!=new:
        raise ValueError('package round-trip mismatch')
    with output.open('xb') as f:
        f.write(outer.getvalue())
    return dict(experimental=True,referenceAppId=manifest['assets']['appId'],
                referenceRoundTrip=True,resourceOffsets=offsets,pointers=pointers,
                images=[dict(width=b['width'],height=b['height']) for b in images(new)],
                dialBytes=len(new),sourceBytes=len(encoded),decodedMatchesDial=True,
                sha256=hashlib.sha256(new).hexdigest(),deviceValidated=False)


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('reference',type=Path)
    p.add_argument('design',type=Path)
    p.add_argument('output',type=Path)
    p.add_argument('--root',type=Path,default=Path(__file__).resolve().parent.parent)
    a = p.parse_args()
    print(json.dumps(build(a.reference,a.design,a.output,a.root),indent=2))


if __name__=='__main__':
    main()
