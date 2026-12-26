import math
from pathlib import Path
from PIL import Image, ImageDraw

OUT = Path("/workspace/grocery-run/public")
OUT.mkdir(parents=True, exist_ok=True)

EMERALD = (21, 97, 75, 255)
EMERALD_DARK = (14, 71, 54, 255)
LINEN = (251, 249, 245, 255)
AMBER = (217, 119, 6, 255)
MINT = (167, 217, 198, 255)

def render_icon(size: int, maskable: bool = False) -> Image.Image:
    # Draw at 4x resolution for crisp antialiasing
    scale = 4
    S = size * scale
    img = Image.new("RGBA", (S, S), EMERALD if maskable else (0, 0, 0, 0))
    d = ImageDraw.Draw(img)

    if not maskable:
        radius = int(S * 0.22)
        d.rounded_rectangle((0, 0, S - 1, S - 1), radius=radius, fill=EMERALD)

    # Subtle bottom gradient-ish band for depth
    band_h = int(S * 0.28)
    overlay = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    od = ImageDraw.Draw(overlay)
    if maskable:
        od.rectangle((0, S - band_h, S, S), fill=(10, 56, 42, 70))
    else:
        od.rounded_rectangle((0, 0, S - 1, S - 1), radius=int(S * 0.22), fill=(0, 0, 0, 0))
        mask = Image.new("L", (S, S), 0)
        ImageDraw.Draw(mask).rounded_rectangle((0, 0, S - 1, S - 1), radius=int(S * 0.22), fill=255)
        tmp = Image.new("RGBA", (S, S), (0, 0, 0, 0))
        ImageDraw.Draw(tmp).ellipse((-S * 0.2, S * 0.58, S * 1.2, S * 1.35), fill=(10, 56, 42, 95))
        overlay.paste(tmp, (0, 0), mask)
    img = Image.alpha_composite(img, overlay)
    d = ImageDraw.Draw(img)

    pad = 0.22 if maskable else 0.14
    cx = S * 0.5
    cy = S * 0.52
    w = S * (1 - 2 * pad)

    # Draw stylized walking-path dotted route curving beneath the basket
    path_y = S * (0.76 if maskable else 0.78)
    for i in range(5):
        t = i / 4.0
        px = S * (0.28 + t * 0.44)
        py = path_y - math.sin(t * math.pi) * (S * 0.045)
        rr = S * (0.022 if i not in (0, 4) else 0.032)
        col = AMBER if i == 4 else MINT
        d.ellipse((px - rr, py - rr, px + rr, py + rr), fill=col)

    # Basket body (crisp warm linen trapezoid)
    bw_top = w * 0.76
    bw_bot = w * 0.56
    bh = w * 0.44
    top_y = cy - bh * 0.36
    bot_y = top_y + bh
    pts = [
        (cx - bw_top / 2, top_y),
        (cx + bw_top / 2, top_y),
        (cx + bw_bot / 2, bot_y),
        (cx - bw_bot / 2, bot_y),
    ]
    d.polygon(pts, fill=LINEN)
    # Round corners softly with thick border stroke matching fill
    stroke = max(2, int(S * 0.028))
    d.line(pts + [pts[0]], fill=LINEN, width=stroke, joint="curve")

    # Basket handles (arches)
    hw = bw_top * 0.52
    h_thick = max(3, int(S * 0.042))
    d.arc(
        (cx - hw / 2, top_y - bh * 0.62, cx + hw / 2, top_y + bh * 0.28),
        start=180, end=360, fill=LINEN, width=h_thick
    )

    # Top rim accent bar
    rim_h = max(2, int(S * 0.035))
    d.rounded_rectangle(
        (cx - bw_top / 2 - S * 0.02, top_y - rim_h * 0.5, cx + bw_top / 2 + S * 0.02, top_y + rim_h * 0.9),
        radius=int(rim_h * 0.6), fill=LINEN
    )

    # Checkmark + subtle aisle bars inside basket
    sw = max(3, int(S * 0.042))
    check_pts = [
        (cx - w * 0.14, top_y + bh * 0.52),
        (cx - w * 0.03, top_y + bh * 0.66),
        (cx + w * 0.16, top_y + bh * 0.34),
    ]
    d.line(check_pts, fill=EMERALD, width=sw, joint="curve")

    # Amber location dot on top-right handle corner (represents mapped route pin)
    dot_r = S * 0.055
    dot_x = cx + bw_top * 0.38
    dot_y = top_y - bh * 0.24
    d.ellipse((dot_x - dot_r * 1.25, dot_y - dot_r * 1.25, dot_x + dot_r * 1.25, dot_y + dot_r * 1.25), fill=EMERALD)
    d.ellipse((dot_x - dot_r, dot_y - dot_r, dot_x + dot_r, dot_y + dot_r), fill=AMBER)

    return img.resize((size, size), Image.Resampling.LANCZOS)

render_icon(512, maskable=False).save(OUT / "icon-512.png")
render_icon(512, maskable=True).save(OUT / "icon-512-maskable.png")
render_icon(192, maskable=False).save(OUT / "icon-192.png")
render_icon(180, maskable=True).save(OUT / "apple-touch-icon.png")
render_icon(64, maskable=False).save(OUT / "favicon.png")
print("Generated all GroceryRun icons.")
