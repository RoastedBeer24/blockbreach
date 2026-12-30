# 그림 여러 장을 한 장으로 모은다: python3 tools/sheet.py 나올파일 칸너비 그림…
import sys
from PIL import Image, ImageDraw
out, w, files = sys.argv[1], int(sys.argv[2]), sys.argv[3:]
ims = [(f.split("/")[-1][:-4], Image.open(f).convert("RGB")) for f in files]
def trim(im):
    bg = Image.new("RGB", im.size, im.getpixel((2, 2)))
    from PIL import ImageChops
    b = ImageChops.difference(im, bg).convert("L").point(lambda v: 255 if v > 60 else 0).getbbox()
    return im.crop(b) if b and "--trim" in sys.argv else im
files = [f for f in files if f != "--trim"]
n = max(1, 1600 // w); rows = (len(ims) + n - 1) // n
h = max(int(im.height * w / im.width) for _, im in ims)
S = Image.new("RGB", (n * w, rows * (h + 14)), (20, 20, 24)); d = ImageDraw.Draw(S)
for i, (name, im) in enumerate(ims):
    im = im.resize((w, int(im.height * w / im.width)), Image.LANCZOS)
    S.paste(im, (i % n * w, i // n * (h + 14) + 14)); d.text((i % n * w + 4, i // n * (h + 14) + 1), name, fill=(240, 220, 120))
S.save(out)
