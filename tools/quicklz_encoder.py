"""Bounded QuickLZ level 3 block encoder for the observed UIHH format."""
from collections import deque
import struct

BLOCK = 4096


def match_token(distance, length):
    if not 3 <= distance < BLOCK or not 3 <= length <= 258:
        raise ValueError('invalid match')
    if length == 3:
        if distance < 64:
            return bytes([distance << 2])
        return struct.pack('<H', (distance << 2) | 1)
    if length <= 18 and distance < 1024:
        return struct.pack('<H', (distance << 6) | ((length - 3) << 2) | 2)
    if length <= 33:
        return ((distance << 7) | ((length - 2) << 2) | 3).to_bytes(3, 'little')
    return struct.pack('<I', (distance << 15) | ((length - 3) << 7) | 3)


def compress_block(block):
    if len(block) != BLOCK:
        raise ValueError('requires one 4096-byte block')
    positions = {}
    tokens = []
    i = 0
    while i < BLOCK:
        best_length, best_token, best_score = 0, b'', 0
        limit = min(258, BLOCK - i - 4)
        if limit >= 3:
            for prev in reversed(positions.get(block[i:i+3], ())):
                distance = i - prev
                if distance < 3:
                    continue
                length = 3
                while length < limit and block[prev+length] == block[i+length]:
                    length += 1
                token = match_token(distance, length)
                score = length - len(token)
                if score > best_score:
                    best_length, best_token, best_score = length, token, score
                if length == limit and length >= 34:
                    break
        advance = best_length or 1
        tokens.append((bool(best_length), best_token if best_length else block[i:i+1]))
        for j in range(i, i+advance):
            if j+3 <= BLOCK:
                key = block[j:j+3]
                if key not in positions:
                    positions[key] = deque(maxlen=32)
                positions[key].append(j)
        i += advance
    out = bytearray()
    for i in range(0,len(tokens),31):
        group = tokens[i:i+31]
        out.extend(struct.pack('<I', 0x80000000 | sum(flag << j for j,(flag,_) in enumerate(group))))
        for _, token in group:
            out.extend(token)
    return bytes(out)
