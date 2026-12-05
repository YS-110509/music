# -*- coding: utf-8 -*-
"""生成 Rhythm Forge 的 App 图标（PWA / favicon）。4x 超采样后缩小，保证边缘平滑。"""
import math
from PIL import Image, ImageDraw, ImageFilter

S = 512          # 目标尺寸
SS = 4           # 超采样倍数
N = S * SS

def lerp(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))

# ---------- 背景：深海渐变 + 光晕 ----------
img = Image.new("RGB", (N, N), (4, 16, 24))
px = img.load()
top = (9, 58, 78)
mid = (5, 26, 40)
bot = (2, 9, 14)
for y in range(N):
    for x in range(N):
        t = y / (N - 1)
        c = lerp(top, mid, t / 0.55) if t < 0.55 else lerp(mid, bot, (t - 0.55) / 0.45)
        # 左上角主光
        d = math.hypot(x - N * 0.32, y - N * 0.22) / (N * 0.9)
        k = max(0.0, 1.0 - d) ** 2
        c = (min(255, int(c[0] + 26 * k)), min(255, int(c[1] + 62 * k)), min(255, int(c[2] + 70 * k)))
        px[x, y] = c

# 圆形暗角
vig = Image.new("L", (N, N), 0)
dv = ImageDraw.Draw(vig)
dv.ellipse([-N * 0.15, -N * 0.15, N * 1.15, N * 1.15], fill=255)
vig = vig.filter(ImageFilter.GaussianBlur(N * 0.06))
dark = Image.new("RGB", (N, N), (1, 5, 8))
img = Image.composite(img, dark, vig)

layer = Image.new("RGBA", (N, N), (0, 0, 0, 0))
d = ImageDraw.Draw(layer)

# ---------- 光晕圆 ----------
glow = Image.new("RGBA", (N, N), (0, 0, 0, 0))
gd = ImageDraw.Draw(glow)
for i in range(60, 0, -1):
    r = N * (0.10 + i * 0.0072)
    a = int(26 * (1 - i / 60) ** 1.4)
    gd.ellipse([N / 2 - r, N * 0.44 - r, N / 2 + r, N * 0.44 + r], fill=(95, 242, 228, a))
glow = glow.filter(ImageFilter.GaussianBlur(N * 0.02))
layer.alpha_composite(glow)

# ---------- 4 根音符柱（游戏签名元素） ----------
bars = [(0.315, 0.34, 0.50), (0.425, 0.26, 0.58), (0.535, 0.30, 0.54), (0.645, 0.22, 0.62)]
for i, (cx, top_y, h) in enumerate(bars):
    x = N * cx
    w = N * 0.062
    y0 = N * top_y
    y1 = y0 + N * h * 0.62
    a = 255 if i % 2 == 0 else 210
    col = (125, 247, 255, a) if i % 2 == 0 else (141, 255, 207, a)
    # 柱体
    d.rounded_rectangle([x - w / 2, y0, x + w / 2, y1], radius=w / 2, fill=col)
    # 左侧高光（单独图层，alpha 混合）
    hi = Image.new("RGBA", (N, N), (0, 0, 0, 0))
    hd = ImageDraw.Draw(hi)
    hd.rounded_rectangle([x - w * 0.30, y0 + w * 0.34, x - w * 0.08, y1 - w * 0.30],
                         radius=w * 0.12, fill=(255, 255, 255, 120))
    layer.alpha_composite(hi)

# ---------- 霓虹波浪（判定线） ----------
wave = Image.new("RGBA", (N, N), (0, 0, 0, 0))
wd = ImageDraw.Draw(wave)
pts = []
for i in range(0, 201):
    t = i / 200
    x = N * (0.14 + 0.72 * t)
    y = N * 0.735 + math.sin(t * math.pi * 2.6 - 0.5) * N * 0.052
    pts.append((x, y))
wd.line(pts, fill=(95, 242, 228, 255), width=int(N * 0.030), joint="curve")
# 外发光
for blur, alpha, width in ((N * 0.035, 120, int(N * 0.055)), (N * 0.018, 150, int(N * 0.038))):
    layer2 = Image.new("RGBA", (N, N), (0, 0, 0, 0))
    l2 = ImageDraw.Draw(layer2)
    l2.line(pts, fill=(95, 242, 228, alpha), width=width, joint="curve")
    layer2 = layer2.filter(ImageFilter.GaussianBlur(blur))
    wave.alpha_composite(layer2)
wave.alpha_composite(Image.new("RGBA", (N, N)))
wave.alpha_composite(glow.transpose(Image.Transpose.FLIP_TOP_BOTTOM))
# 重新画一次清晰主线叠在发光之上
cl = Image.new("RGBA", (N, N), (0, 0, 0, 0))
cd = ImageDraw.Draw(cl)
cd.line(pts, fill=(190, 253, 255, 255), width=int(N * 0.016), joint="curve")
wave.alpha_composite(cl)
layer.alpha_composite(wave)

# ---------- 右侧金色音符点 ----------
note = Image.new("RGBA", (N, N), (0, 0, 0, 0))
nd = ImageDraw.Draw(note)
nx, ny, r = N * 0.795, N * 0.285, N * 0.048
for i in range(24, 0, -1):
    rr = r * (1 + i * 0.09)
    nd.ellipse([nx - rr, ny - rr, nx + rr, ny + rr], fill=(255, 217, 138, int(18 * (1 - i / 24))))
nd.ellipse([nx - r, ny - r, nx + r, ny + r], fill=(255, 226, 150, 255))
nd.ellipse([nx - r * 0.45, ny - r * 0.45, nx + r * 0.18, ny + r * 0.18], fill=(255, 252, 232, 220))
layer.alpha_composite(note)

img = Image.alpha_composite(img.convert("RGBA"), layer)

# ---------- 圆角矩形裁切（iOS / PWA 都能接受） ----------
mask = Image.new("L", (N, N), 0)
md = ImageDraw.Draw(mask)
md.rounded_rectangle([0, 0, N - 1, N - 1], radius=N * 0.22, fill=255)
img.putalpha(mask)

# 深色描边，避免白底上飘
edge = Image.new("RGBA", (N, N), (0, 0, 0, 0))
ed = ImageDraw.Draw(edge)
ed.rounded_rectangle([0, 0, N - 1, N - 1], radius=N * 0.22, outline=(95, 242, 228, 70), width=int(N * 0.008))
img = Image.alpha_composite(img, edge)

img = img.resize((S, S), Image.LANCZOS)
img.save("icon-512.png")
for size in (192, 180, 32):
    img.resize((size, size), Image.LANCZOS).save(f"icon-{size}.png")
print("icons written:", [f"icon-{s}.png" for s in (512, 192, 180, 32)])
