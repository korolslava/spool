"""Generate crisp 4x-supersampled Spool PNG (512x512) and multi-size Windows ICO."""
from __future__ import annotations

import math
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
ASSETS = ROOT / "assets"
ASSETS.mkdir(parents=True, exist_ok=True)


def lerp_color(c1: tuple[int, int, int], c2: tuple[int, int, int], t: float) -> tuple[int, int, int, int]:
    t = max(0.0, min(1.0, t))
    return (
        int(round(c1[0] + (c2[0] - c1[0]) * t)),
        int(round(c1[1] + (c2[1] - c1[1]) * t)),
        int(round(c1[2] + (c2[2] - c1[2]) * t)),
        255,
    )


def draw_thick_arc(
    draw: ImageDraw.ImageDraw,
    cx: float,
    cy: float,
    radius: float,
    start_deg: float,
    end_deg: float,
    width: float,
    color: tuple[int, int, int, int],
) -> None:
    steps = 360
    r_half = width / 2.0
    for i in range(steps + 1):
        ang = math.radians(start_deg + (end_deg - start_deg) * (i / steps))
        x = cx + radius * math.cos(ang)
        y = cy + radius * math.sin(ang)
        draw.ellipse((x - r_half, y - r_half, x + r_half, y + r_half), fill=color)


def draw_gradient_capsule(
    draw: ImageDraw.ImageDraw,
    x0: float,
    y0: float,
    x1: float,
    y1: float,
    width: float,
    top_color: tuple[int, int, int],
    bot_color: tuple[int, int, int],
    grad_y0: float,
    grad_y1: float,
) -> None:
    dist = math.hypot(x1 - x0, y1 - y0)
    steps = max(2, int(dist / 2))
    r_half = width / 2.0
    for i in range(steps + 1):
        t = i / steps
        x = x0 + (x1 - x0) * t
        y = y0 + (y1 - y0) * t
        gt = (y - grad_y0) / max(1.0, grad_y1 - grad_y0)
        color = lerp_color(top_color, bot_color, gt)
        draw.ellipse((x - r_half, y - r_half, x + r_half, y + r_half), fill=color)


def render_icon(size: int = 512) -> Image.Image:
    scale = 4
    s = size * scale
    img = Image.new("RGBA", (s, s), (0, 0, 0, 0))

    # Diagonal subtle graphite gradient background masked to rounded squircle
    bg = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    bg_px = bg.load()
    c_top = (0x1B, 0x21, 0x2C)
    c_bot = (0x10, 0x13, 0x19)
    for y in range(s):
        for x in range(s):
            t = (x * 0.45 + y * 0.55) / s
            bg_px[x, y] = lerp_color(c_top, c_bot, t)

    mask = Image.new("L", (s, s), 0)
    m_draw = ImageDraw.Draw(mask)
    pad = 20 * scale
    radius = 112 * scale
    m_draw.rounded_rectangle((pad, pad, s - pad, s - pad), radius=radius, fill=255)
    img.paste(bg, (0, 0), mask)

    draw = ImageDraw.Draw(img)

    # Subtle architectural inner bevel ring
    b_pad = 24 * scale
    draw.rounded_rectangle(
        (b_pad, b_pad, s - b_pad, s - b_pad),
        radius=108 * scale,
        outline=(0x2F, 0x39, 0x4A, 255),
        width=8 * scale,
    )

    # Spool outer ring: open at bottom from ~57 deg to ~123 deg (PIL 0 deg = 3 o'clock, CW)
    # Wait: arc starts at bottom-left (~122 deg) and sweeps clockwise around top to bottom-right (~418 deg = 58 deg)
    cx = 256 * scale
    cy = 256 * scale
    ring_r = 134 * scale
    stroke = 36 * scale
    draw_thick_arc(
        draw,
        cx=cx,
        cy=cy,
        radius=ring_r,
        start_deg=126.5,
        end_deg=413.5,
        width=stroke,
        color=(0xF2, 0xF5, 0xF9, 255),
    )

    # Downward capture arrow in studio cobalt gradient
    accent_top = (0x69, 0xA2, 0xFF)
    accent_bot = (0x3B, 0x7E, 0xF6)
    gy0 = 168 * scale
    gy1 = 372 * scale

    draw_gradient_capsule(
        draw,
        256 * scale, 176 * scale,
        256 * scale, 348 * scale,
        stroke, accent_top, accent_bot, gy0, gy1,
    )
    draw_gradient_capsule(
        draw,
        206 * scale, 302 * scale,
        256 * scale, 354 * scale,
        stroke, accent_top, accent_bot, gy0, gy1,
    )
    draw_gradient_capsule(
        draw,
        306 * scale, 302 * scale,
        256 * scale, 354 * scale,
        stroke, accent_top, accent_bot, gy0, gy1,
    )

    return img.resize((size, size), Image.Resampling.LANCZOS)


def main() -> None:
    icon_512 = render_icon(512)
    png_path = ASSETS / "icon.png"
    ico_path = ASSETS / "icon.ico"

    icon_512.save(png_path, format="PNG", optimize=True)
    icon_512.save(
        ico_path,
        format="ICO",
        sizes=[(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)],
    )
    print(f"Generated {png_path} and {ico_path}")


if __name__ == "__main__":
    main()
