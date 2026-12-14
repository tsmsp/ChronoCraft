import struct
import unittest
from inspect_zab import images, swap_rb, png, pointer_candidates

class InspectorTests(unittest.TestCase):
    def test_bgra_roundtrip(self):
        raw = bytes([1, 2, 3, 4, 5, 6, 7, 8])
        self.assertEqual(swap_rb(raw), bytes([3, 2, 1, 4, 7, 6, 5, 8]))
        self.assertEqual(swap_rb(swap_rb(raw)), raw)

    def test_image_block(self):
        block = b'BM\xff\xff' + struct.pack('<5I', 2, 1, 32, 24, 1) + bytes(8)
        result = images(b'prefix' + block)
        self.assertEqual((result[0]['offset'], result[0]['width'], result[0]['height']), (6, 2, 1))
        with self.assertRaises(ValueError):
            images(block[:-1])

    def test_png_signature(self):
        self.assertTrue(png(1, 1, bytes(4)).startswith(b'\x89PNG\r\n\x1a\n'))

    def test_unknown_pointer_layout(self):
        self.assertEqual(pointer_candidates(b'\x12\x02\x00\x00'), [])

if __name__ == '__main__':
    unittest.main()
