# .pack 안의 PNG를 무손실 WebP로 바꿔 담는다. 색은 4단계씩 묶는다 (눈에 띄지 않고 크기는 5분의 1이 된다).
#   python3 tools/squeeze.py [이름…]    model.ts가 뽑은 뒤에 부른다
import base64, glob, io, json, os, sys
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from PIL import Image
D = os.path.join(os.path.dirname(__file__), "../src/art/model")
def one(f):
    d = json.load(open(f))
    if not d["png"].startswith("data:image/png"): return 0
    a = np.array(Image.open(io.BytesIO(base64.b64decode(d["png"].split(",")[1]))).convert("RGBA"))
    a[..., :3] = a[..., :3] // 4 * 4 + 2; a[..., 3] = np.where(a[..., 3] == 255, 255, a[..., 3] // 4 * 4)
    b = io.BytesIO(); Image.fromarray(a).save(b, "WEBP", lossless=True, quality=100, method=6, exact=True)
    d["png"] = "data:image/webp;base64," + base64.b64encode(b.getvalue()).decode(); open(f, "w").write(json.dumps(d, separators=(",", ":"))); return 1
if __name__ == "__main__":
    l = [os.path.join(D, n + ".pack") for n in sys.argv[1:]] or glob.glob(os.path.join(D, "*.pack"))
    with ProcessPoolExecutor(3) as p: print("줄인 모델", sum(p.map(one, l)))
