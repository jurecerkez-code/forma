"""Generira favicon i ikone za pocetni ekran iz jednog izvora.

Marka: crni kvadrat s bijelim prstenom koji ima otvor gore desno i tocku u
sredini. To je isti oblik kao prsten spremnosti na ekranu Danas, pa ikona
izgleda kao dio appa, a ne kao signal na mobitelu.

Pokretanje: uv run --quiet --with pillow python scripts/ikone.py
"""

from pathlib import Path

from PIL import Image, ImageDraw

KORIJEN = Path(__file__).resolve().parent.parent
IKONE = KORIJEN / "public" / "ikone"

INK = "#111111"
PAPER = "#ffffff"


def marka(vel: int, oblozeno: bool, udio: float) -> Image.Image:
    img = Image.new("RGBA", (vel, vel), (0, 0, 0, 0) if oblozeno else INK)
    d = ImageDraw.Draw(img)
    if oblozeno:
        d.rounded_rectangle((0, 0, vel - 1, vel - 1), radius=int(vel * 0.19), fill=INK)

    deb = max(2, round(vel * 0.115 * udio))
    vanjski = vel * 0.60 * udio
    kutija = ((vel - vanjski) / 2, (vel - vanjski) / 2, (vel + vanjski) / 2, (vel + vanjski) / 2)

    # Prsten s otvorom od 55 stupnjeva, otvor gore desno.
    d.arc(kutija, start=-80, end=245, fill=PAPER, width=deb)
    # Tocka u sredini, kao kazaljka sata.
    r = deb * 0.95
    c = vel / 2
    d.ellipse((c - r, c - r, c + r, c + r), fill=PAPER)
    return img


def main() -> None:
    IKONE.mkdir(parents=True, exist_ok=True)

    for vel in (192, 512):
        marka(vel, True, 1.0).save(IKONE / f"{vel}.png")
        # Maskable: puna pozadina, marka unutar 80% sigurne zone.
        marka(vel, False, 0.78).save(IKONE / f"{vel}-maskable.png")

    marka(180, False, 0.88).save(IKONE / "apple-180.png")

    privremene = []
    for vel in (16, 32, 48):
        putanja = IKONE / f"favicon-{vel}.png"
        # Najmanja velicina trazi deblji prsten da ne nestane.
        marka(vel, False, 0.95 if vel == 16 else 0.9).save(putanja)
        privremene.append(putanja)

    Image.open(privremene[-1]).save(KORIJEN / "app" / "favicon.ico", sizes=[(16, 16), (32, 32), (48, 48)])
    for putanja in privremene:
        putanja.unlink()

    print("ikone:", sorted(p.name for p in IKONE.iterdir()))
    print("favicon:", (KORIJEN / "app" / "favicon.ico").stat().st_size, "bajtova")


if __name__ == "__main__":
    main()
