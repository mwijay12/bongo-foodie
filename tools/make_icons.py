"""Builds the PWA and browser icons from brand/icon-1024.png."""
from pathlib import Path
import shutil
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "brand" / "icon-1024.png"
OUT = ROOT / "public" / "icons"
OUT.mkdir(parents=True, exist_ok=True)

INK = (11, 27, 51, 255)
src = Image.open(SRC).convert("RGBA")

for size, name in [(192, "icon-192.png"), (512, "icon-512.png"), (180, "apple-touch-icon.png"), (32, "icon-32.png")]:
    src.resize((size, size), Image.Resampling.LANCZOS).save(OUT / name, optimize=True)

# The maskable icon keeps the logo inside the central 80% safe circle (the logo is tall, so it scales to 46%).
maskable = Image.new("RGBA", (512, 512), INK)
inner = src.resize((round(1024 * 0.46), round(1024 * 0.46)), Image.Resampling.LANCZOS)
maskable.alpha_composite(inner, ((512 - inner.width) // 2, (512 - inner.height) // 2))
maskable.save(OUT / "icon-maskable-512.png", optimize=True)

src.resize((256, 256), Image.Resampling.LANCZOS).save(ROOT / "public" / "favicon.ico", sizes=[(16, 16), (32, 32), (48, 48)])
shutil.copyfile(ROOT / "brand" / "icon.svg", OUT / "icon.svg")
print("Icons written to", OUT, "and", ROOT / "public" / "favicon.ico")
