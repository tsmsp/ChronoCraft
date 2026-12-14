import struct
import unittest
from complication_probe import wire_fields, describe, compare
MAGIC = b"BM\xff\xff"


def sample(extra=b''):
    params=b'\x0a\x02\x08\x01'+extra
    desc=b'\x0a\x04\x08'+bytes([len(params)])+b'\x10\x02'
    head=bytearray(48)
    struct.pack_into('<I',head,40,len(desc))
    image=MAGIC+struct.pack('<5I',1,1,32,24,1)+b'\x01\x02\x03\xff'
    return bytes(head)+desc+params+struct.pack('<I',0)+image


class ProbeTests(unittest.TestCase):
    def test_repeated_fields(self):
        self.assertEqual([f['value'] for f in wire_fields(b'\x08\x01\x08\x02')],[1,2])

    def test_truncated_field(self):
        with self.assertRaises(ValueError): wire_fields(b'\x0a\x05\x00')

    def test_descriptor_and_index(self):
        r=describe(sample())
        self.assertTrue(r['structureRecognized'])
        self.assertEqual(r['resourceOffsets'],[0])

    def test_added_parameter(self):
        r=compare(describe(sample()),describe(sample(b'\x32\x02\x08\x01')))
        self.assertEqual([f['tag'] for f in r['changedFields']['parameters']],[6])
        self.assertEqual(r['resourceCountDelta'],0)
        self.assertEqual(r['addedPixelHashes'],[])

    def test_unknown_table(self):
        data=bytearray(sample()); data[58]=1
        r=describe(data)
        self.assertFalse(r['structureRecognized'])
        self.assertIn('prefixHex',r)

if __name__=='__main__': unittest.main()
