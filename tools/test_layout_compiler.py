import struct
import unittest
from layout_core import assemble, bitmap, varint
from inspect_zab import images, pointer_candidates

# Only the observed layout prefix, not the reference package or its images.
PREFIX=bytes.fromhex('ff ff ff ff ff ff ff ff ff ff ff ff ff ff ff ff ff ff ff ff ff ff ff ff ff ff ff ff ff ff ff ff ff ff ff 01 49 00 00 00 10 00 00 00 30 00 00 00 0a 04 08 55 10 06 1a 02 10 0c 22 04 08 0c 10 49 0a 08 08 02 12 04 08 01 10 01 10 02 12 47 0a 15 08 e3 01 10 e3 01 22 08 0a 04 08 10 10 7d 10 03 3d 00 00 b4 43 12 16 08 e3 01 10 e3 01 22 09 0a 05 08 0d 10 b2 01 10 04 3d 00 00 b4 43 1a 16 08 e3 01 10 e3 01 22 09 0a 05 08 0a 10 c0 01 10 05 3d 00 00 b4 43 03 00 00 00 2b b7 05 00 d3 4b 12 00 6b 97 12 00 cb ea 12 00 ff ff ff')


class LayoutTests(unittest.TestCase):
    def test_original_prefix(self):
        dims=[(306,306),(454,454),(32,151),(26,205),(20,224)]
        blocks=[bitmap(w,h,bytes(w*h*4)) for w,h in dims]
        pointers=[((227,227),(16,125)),((227,227),(13,178)),((227,227),(10,192))]
        self.assertEqual(assemble(PREFIX,pointers,blocks)[:172],PREFIX)

    def test_variable_layout(self):
        dims=[(306,306),(454,454),(32,145),(28,192),(14,42)]
        blocks=[bitmap(w,h,bytes(w*h*4)) for w,h in dims]
        pointers=[((227,227),(16,116)),((227,227),(14,163)),((145,226),(7,31))]
        result=assemble(PREFIX,pointers,blocks)
        found=images(result)
        self.assertEqual([(b['width'],b['height']) for b in found],dims)
        self.assertEqual(found[0]['offset']%4,0)
        self.assertEqual(pointer_candidates(result[:found[0]['offset']])[-1]['center'],[145,226])
        table=48+struct.unpack_from('<I',result,40)[0]+12+struct.unpack_from('<I',result,36)[0]
        self.assertEqual(list(struct.unpack_from('<5I',result,table)),[b['offset']-table-20 for b in found])

    def test_reject_extra_pointer(self):
        with self.assertRaises(ValueError):
            assemble(PREFIX,[None]*4,[b'']*5)

    def test_varint_bounds(self):
        with self.assertRaises(ValueError):
            varint(-1)


if __name__=='__main__':
    unittest.main()
