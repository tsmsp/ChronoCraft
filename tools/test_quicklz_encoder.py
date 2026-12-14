import random
import struct
import unittest
from quicklz_encoder import compress_block, match_token
from decode_source import decode_source


def framed(raw):
    payload = compress_block(raw)
    flag = 0x4f if len(payload) < len(raw) else 0x4e
    if flag == 0x4e:
        payload = raw
    head = bytearray(40)
    head[:6] = b'UIHH\x02\x00'
    struct.pack_into('<I', head, 32, len(raw))
    return bytes(head) + struct.pack('<BII', flag, len(payload)+9, len(raw)) + payload


class QuickLZTests(unittest.TestCase):
    def test_token_forms(self):
        for dist, length, width in ((4,3,1),(64,3,2),(4,18,2),(1024,18,3),(4,33,3),(4,34,4),(4095,258,4)):
            self.assertEqual(len(match_token(dist,length)),width)

    def test_roundtrip(self):
        rng = random.Random(42)
        for raw in (bytes(4096), b'abcd'*1024, bytes(range(256))*16, rng.randbytes(4096), (b'abc'*1366)[:4096]):
            with self.subTest(prefix=raw[:8]):
                self.assertEqual(decode_source(framed(raw))[0],raw)
                self.assertEqual(compress_block(raw),compress_block(raw))

    def test_repeated_pixels(self):
        self.assertLess(len(compress_block(bytes(4096))),100)
        self.assertLess(len(compress_block(b'abcd'*1024)),100)

    def test_random_fallback(self):
        self.assertEqual(framed(random.Random(42).randbytes(4096))[40],0x4e)

    def test_block_size(self):
        with self.assertRaises(ValueError):
            compress_block(b'abc')

if __name__ == '__main__':
    unittest.main()
