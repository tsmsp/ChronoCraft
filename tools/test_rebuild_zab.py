import random
import struct
import unittest
from rebuild_zab import encode_source, resource_index
from decode_source import decode_source


def header():
    h=bytearray(40)
    h[:6]=b'UIHH\x02\x00'
    struct.pack_into('<I',h,22,40)
    return bytes(h)


class RebuildTests(unittest.TestCase):
    def test_round_trip(self):
        rng=random.Random(42)
        for raw in (b'abc'*2000, rng.randbytes(8192)+b'tail', b'xyz', bytes(4096)):
            with self.subTest(size=len(raw)):
                encoded=encode_source(raw,header())
                self.assertEqual(decode_source(encoded)[0],raw)
                self.assertEqual(struct.unpack_from('<I',encoded,22)[0],len(encoded))

    def test_bad_index(self):
        with self.assertRaises(ValueError):
            resource_index(b'not a dial')


if __name__=='__main__':
    unittest.main()
