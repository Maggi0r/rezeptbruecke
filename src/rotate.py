"""Create a bounded, oriented JPEG derivative; never change the source scan."""
import sys
import warnings
from PIL import Image, ImageOps

warnings.simplefilter('error', Image.DecompressionBombWarning)
Image.MAX_IMAGE_PIXELS = 40_000_000
source, target, rotation = sys.argv[1:]
rotation = int(rotation)
if rotation not in (0, 90, 180, 270):
    raise ValueError('Invalid rotation')
with Image.open(source) as image:
    image = ImageOps.exif_transpose(image)
    image.thumbnail((2200, 2200))
    image = image.rotate(-rotation, expand=True)
    if image.mode in ('RGBA', 'LA') or 'transparency' in image.info:
        rgba = image.convert('RGBA')
        background = Image.new('RGBA', rgba.size, 'white')
        image = Image.alpha_composite(background, rgba)
    image.convert('RGB').save(target, 'JPEG', quality=90)
