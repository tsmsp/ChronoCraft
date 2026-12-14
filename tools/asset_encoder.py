"""Replace assets in the exact Heritage 01 reference layout; no device installation."""
import argparse
import hashlib
import io
import json
import math
from pathlib import Path
import struct
import zipfile
import zlib
from inspect_zab import load, images, swap_rb, pointer_candidates
from decode_source import decode_source
from rebuild_zab import encode_source, resource_index

REFERENCE = 'f27644261c22c4ffd73ec00447755d86389781fc67a8de4a1faafd3f8a9327f7'


def read_png(path):
    data = path.read_bytes()
    if len(data) > 16*1024*1024 or data[:8] != b'\x89PNG\r\n\x1a\n':
        raise ValueError('invalid PNG')
    p, payload, header, ended = 8, bytearray(), None, False
    while p+12 <= len(data):
        n, kind = struct.unpack_from('>I4s', data, p)
        end = p+12+n
        if end > len(data):
            raise ValueError('truncated PNG')
        chunk = data[p+8:end-4]
        if zlib.crc32(kind+chunk) != struct.unpack_from('>I', data, end-4)[0]:
            raise ValueError('PNG checksum mismatch')
        if kind == b'IHDR':
            if header is not None or n != 13:
                raise ValueError('invalid IHDR')
            header = struct.unpack('>IIBBBBB', chunk)
        elif kind == b'IDAT':
            payload.extend(chunk)
        elif kind == b'IEND':
            ended = True
            break
        elif kind in (b'PLTE', b'tRNS') or not kind[0] & 32:
            raise ValueError('unsupported PNG chunk')
        p = end
    if not ended or header is None:
        raise ValueError('incomplete PNG')
    w,h,depth,color,comp,filt,interlace = header
    if not (0<w<=1024 and 0<h<=1024 and depth==8 and color==6 and comp==filt==interlace==0):
        raise ValueError('requires non-interlaced 8-bit RGBA PNG')
    stride=w*4; expected=h*(stride+1)
    dec=zlib.decompressobj(); raw=dec.decompress(payload,expected+1)
    if len(raw)!=expected or not dec.eof or dec.unused_data or dec.unconsumed_tail:
        raise ValueError('invalid PNG data length')
    out=bytearray(); prev=bytearray(stride)
    for y in range(h):
        mode=raw[y*(stride+1)]; row=bytearray(raw[y*(stride+1)+1:(y+1)*(stride+1)])
        if mode>4: raise ValueError('invalid PNG filter')
        for i in range(stride):
            a=row[i-4] if i>=4 else 0; b=prev[i]; c=prev[i-4] if i>=4 else 0
            v=a+b-c; pa,pb,pc=abs(v-a),abs(v-b),abs(v-c)
            pred=(0,a,b,(a+b)//2,a if pa<=pb and pa<=pc else b if pb<=pc else c)[mode]
            row[i]=(row[i]+pred)&255
        out.extend(row); prev=row
    return w,h,bytes(out)


def fit_hand(image, pivot, size, target):
    w,h,pixels=image; tw,th=size
    ox,oy=target[0]-pivot[0],target[1]-pivot[1]
    out=bytearray(tw*th*4)
    for y in range(h):
        for x in range(w):
            i=(y*w+x)*4; xx,yy=x+ox,y+oy
            if 0<=xx<tw and 0<=yy<th:
                j=(yy*tw+xx)*4; out[j:j+4]=pixels[i:i+4]
            elif pixels[i+3]:
                raise ValueError('hand would clip visible pixels; use a smaller asset')
    return tw,th,bytes(out)


def preview(background, hands):
    w,h,pixels=background; out=bytearray(pixels)
    for (hw,hh,rgba),(px,py),angle in hands:
        co,si=math.cos(math.radians(angle)),math.sin(math.radians(angle))
        for y in range(h):
            for x in range(w):
                dx,dy=x+.5-227,y+.5-227
                sx,sy=math.floor(dx*co+dy*si+px),math.floor(-dx*si+dy*co+py)
                if not (0<=sx<hw and 0<=sy<hh): continue
                i=(sy*hw+sx)*4; j=(y*w+x)*4; alpha=rgba[i+3]
                for k in range(3): out[j+k]=(rgba[i+k]*alpha+out[j+k]*(255-alpha)+127)//255
    # The reference thumbnail is 306 x 306; nearest-neighbor keeps dependencies at zero.
    return 306,306,b''.join(out[(int(y*h/306)*w+int(x*w/306))*4:(int(y*h/306)*w+int(x*w/306))*4+4] for y in range(306) for x in range(306))


def compile_dial(dial, design, root):
    if design.get('format') == 'chronocraft-studio-v2':
        raise ValueError('Studio v2 is preview-only; device manifest conversion is not implemented')
    if hashlib.sha256(dial).hexdigest()!=REFERENCE:
        raise ValueError('requires exact Heritage 01 reference dial')
    resource_index(dial); blocks=images(dial)
    old=pointer_candidates(dial[:172]); new={v['kind']:v for v in design['hands']}
    if set(new)!={'hour','minute','second'} or len(design['hands'])!=3 or len(old)!=3:
        raise ValueError('exactly three main hands required')
    background=read_png(root/design['background'])
    if background[:2]!=(454,454) or any(a!=255 for a in background[2][3::4]):
        raise ValueError('requires opaque 454x454 background')
    fitted=[]
    for pointer, block, angle in zip(old,blocks[2:],(305,60,192)):
        spec=new[pointer['kind']]; pivot=spec['pivot']; target=spec['target']
        if [target['x'],target['y']]!=pointer['center']:
            raise ValueError('cannot move reference centers')
        im=read_png(root/spec['path'])
        if im[:2]!=(spec['width'],spec['height']) or not (0<=pivot['x']<im[0] and 0<=pivot['y']<im[1]):
            raise ValueError('hand dimensions or pivot mismatch')
        fitted.append((fit_hand(im,(pivot['x'],pivot['y']),(block['width'],block['height']),pointer['pivot']),pointer['pivot'],angle))
    replacements=[preview(background,fitted),background,*[v[0] for v in fitted]]
    out=bytearray(dial)
    for block,(w,h,rgba) in zip(blocks,replacements):
        if (w,h)!=(block['width'],block['height']): raise ValueError('slot size mismatch')
        out[block['dataOffset']:block['end']]=swap_rb(rgba)
    if resource_index(out)!=resource_index(dial) or out[:172]!=dial[:172]:
        raise ValueError('reference layout changed')
    return bytes(out)


def build(reference, design_path, output, root):
    manifest,dial,source=load(reference)
    if decode_source(source)[0]!=dial or manifest['zpks'][0].get('md5') or manifest.get('bundleInfo',{}).get('csc'):
        raise ValueError('unsupported reference package')
    new=compile_dial(dial,json.loads(design_path.read_text()),root)
    new_source=encode_source(new,source)
    nested_name=manifest['zpks'][0]['name']; inner=io.BytesIO(); outer=io.BytesIO()
    with zipfile.ZipFile(inner,'w',compression=zipfile.ZIP_STORED) as z:
        z.writestr('/source.bin',new_source)
    with zipfile.ZipFile(reference) as src, zipfile.ZipFile(outer,'w',compression=zipfile.ZIP_STORED) as dst:
        for item in src.infolist():
            name=item.filename.lstrip('/')
            dst.writestr(item,inner.getvalue() if name==nested_name else new if name=='dial.bin' else src.read(item))
    with output.open('xb') as f: f.write(outer.getvalue())
    m,d,s=load(output)
    if m!=manifest or d!=new or decode_source(s)[0]!=new:
        raise ValueError('rebuilt package verification failed')
    return dict(experimental=True,referenceAppId=manifest['assets']['appId'],resourceOffsets=resource_index(d),dialBytes=len(d),sourceBytes=len(s),layoutPreserved=d[:172]==dial[:172],decodedMatchesDial=True,changedResources=[i for i,b in enumerate(images(d)) if d[b['dataOffset']:b['end']]!=dial[b['dataOffset']:b['end']]],sha256=hashlib.sha256(d).hexdigest(),deviceValidated=False)


def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('reference',type=Path); p.add_argument('design',type=Path); p.add_argument('output',type=Path)
    p.add_argument('--root',type=Path,default=Path(__file__).resolve().parent.parent)
    a=p.parse_args(); print(json.dumps(build(a.reference,a.design,a.output,a.root),indent=2))

if __name__=='__main__': main()
