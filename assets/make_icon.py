"""生成水豚噜噜的托盘图标（透明 PNG）。"""
from pathlib import Path
from PIL import Image, ImageDraw

OUTPUT = Path(__file__).resolve().parent / "tray.png"

SIZE = 64
img = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
d = ImageDraw.Draw(img)

# 耳朵
d.ellipse((9, 7, 27, 29), fill=(168, 108, 70, 255))
d.ellipse((37, 7, 55, 29), fill=(168, 108, 70, 255))
d.ellipse((13, 11, 23, 25), fill=(214, 140, 122, 255))
d.ellipse((41, 11, 51, 25), fill=(214, 140, 122, 255))

# 头
d.ellipse((6, 13, 58, 60), fill=(201, 139, 94, 255))
d.ellipse((6, 13, 58, 60), outline=(141, 92, 59, 255), width=2)

# 腮红
d.ellipse((12, 38, 24, 46), fill=(233, 141, 141, 120))
d.ellipse((40, 38, 52, 46), fill=(233, 141, 141, 120))

# 鼻口
d.ellipse((19, 34, 45, 55), fill=(240, 211, 172, 255))
d.ellipse((27, 37, 37, 44), fill=(90, 58, 44, 255))

# 眼睛
d.ellipse((20, 30, 26, 38), fill=(61, 42, 32, 255))
d.ellipse((38, 30, 44, 38), fill=(61, 42, 32, 255))
d.ellipse((21, 31, 23, 33), fill=(255, 255, 255, 230))
d.ellipse((39, 31, 41, 33), fill=(255, 255, 255, 230))

img.save(OUTPUT)
print("tray.png created")
