import tempfile
import unittest
from pathlib import Path
from asset_encoder import read_png, fit_hand, compile_dial
from inspect_zab import png


class AssetEncoderTests(unittest.TestCase):
    def test_png_roundtrip(self):
        rgba=bytes([1,2,3,255,4,5,6,0])
        with tempfile.TemporaryDirectory() as d:
            p=Path(d)/'image.png'
            p.write_bytes(png(2,1,rgba))
            self.assertEqual(read_png(p),(2,1,rgba))
            damaged=bytearray(p.read_bytes()); damaged[29]^=1
            p.write_bytes(damaged)
            with self.assertRaises(ValueError):
                read_png(p)

    def test_fit_preserves_pivot(self):
        data=bytearray(3*3*4); data[16:20]=bytes([10,20,30,255])
        w,h,out=fit_hand((3,3,bytes(data)),(1,1),(5,5),(2,3))
        self.assertEqual((w,h),(5,5))
        self.assertEqual(out[(3*5+2)*4:(3*5+2)*4+4],bytes([10,20,30,255]))

    def test_reject_clipping(self):
        with self.assertRaises(ValueError):
            fit_hand((2,1,bytes([1,2,3,255])*2),(0,0),(1,1),(0,0))

    def test_unknown_reference(self):
        with self.assertRaises(ValueError):
            compile_dial(b'other',{},Path('.'))

if __name__=='__main__': unittest.main()
