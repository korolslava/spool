"""Convert high-res PNG (512/1024px) into crisp assets/icon.png (512x512) and multi-size assets/icon.ico."""
from __future__ import annotations

import sys
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
ASSETS = ROOT / "assets"


def main() -> None:
    src_path = Path(sys.argv[1]) if len(sys.argv) > 1 else ASSETS / "icon.png"
    img = Image.open(src_path).convert("RGBA")
    icon_512 = img.resize((512, 512), Image.Resampling.LANCZOS)

    png_path = ASSETS / "icon.png"
    ico_path = ASSETS / "icon.ico"

    icon_512.save(png_path, format="PNG", optimize=True)
    icon_512.save(
        ico_path,
        format="ICO",
        sizes=[(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)],
    )
    print(f"Exported {png_path} and {ico_path}")


if __name__ == "__main__":
    main()
