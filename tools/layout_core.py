"""Experimental serializer for the observed three-pointer GTR 2 layout."""
import struct


def varint(n):
    if type(n) is not int or not 0 <= n < 2**32:
        raise ValueError('invalid unsigned value')
    out = bytearray()
    while n >= 128:
        out.append((n & 127) | 128)
        n >>= 7
    out.append(n)
    return bytes(out)


def number(tag, value):
    return varint(tag << 3) + varint(value)


def message(tag, data):
    return varint(tag << 3 | 2) + varint(len(data)) + data


def pointer(center, pivot, rid):
    return (number(1, center[0]) + number(2, center[1]) +
            message(4, message(1, number(1, pivot[0]) + number(2, pivot[1])) + number(2, rid)) +
            b'\x3d' + struct.pack('<f', 360.0))


def assemble(reference, pointers, bitmaps):
    if len(pointers) != 3 or len(bitmaps) != 5:
        raise ValueError('requires exactly three pointers and five image slots')
    if len(reference) < 172:
        raise ValueError('invalid reference')
    time = message(2, b''.join(message(i, pointer(center, pivot, i+2)) for i, (center, pivot) in enumerate(pointers, 1)))
    bg = reference[64:76]
    params = bg + time
    descriptor = (message(1, number(1, len(params)) + number(2, 6)) +
                  message(3, number(2, len(bg))) +
                  message(4, number(1, len(bg)) + number(2, len(time))))
    head = bytearray(reference[:48])
    struct.pack_into('<II', head, 36, len(time), len(descriptor))
    prefix = bytes(head) + descriptor + params
    table_end = len(prefix) + 4*len(bitmaps)
    # The reference has three FF bytes before the aligned first bitmap.
    # Alignment for different prefix sizes remains a hardware-unverified hypothesis.
    padding = (-table_end) % 4
    offsets = []
    pos = padding
    for bitmap in bitmaps:
        offsets.append(pos)
        pos += len(bitmap)
    return prefix + struct.pack('<5I', *offsets) + b'\xff'*padding + b''.join(bitmaps)


def bitmap(w, h, bgra):
    if not (0 < w <= 454 and 0 < h <= 454 and len(bgra) == w*h*4):
        raise ValueError('invalid bitmap')
    return b'BM\xff\xff' + struct.pack('<5I', w, h, 32, 24, 1) + bgra
