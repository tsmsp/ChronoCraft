import struct
import unittest
from decode_source import decode_source


def header(size):
    data = bytearray(40)
    data[:6] = b'UIHH\x02\x00'
    struct.pack_into('<I', data, 32, size)
    return bytes(data)


class SourceTests(unittest.TestCase):
    def test_raw_block_tail(self):
        raw = bytes(range(256)) * 16
        source = header(4099) + struct.pack('<BII', 0x4e, 4105, 4096) + raw + b'abc'
        decoded, stats = decode_source(source)
        self.assertEqual(decoded, raw + b'abc')
        self.assertEqual(stats['rawBlocks'], 1)

    def test_raw_tail(self):
        self.assertEqual(decode_source(header(3) + b'abc')[0], b'abc')

    def test_invalid(self):
        for data in (b'garbage', header(3)+b'ab', header(4096)+b'\0'*9):
            with self.subTest(data=data):
                with self.assertRaises(ValueError):
                    decode_source(data)


if __name__ == '__main__':
    unittest.main()
