"""Skida slike vježbi s free-exercise-db i sprema ih u public/vjezbe.

Zašto: dosad su se slike vukle s cdn.jsdelivr.net, pa su u nekim profilima
preglednika (blokada CDN-a) izlazile kao slomljene ikone. Sada su u repou,
na istoj domeni, i rade i bez mreže.

Pokretanje: uv run --quiet --with pillow python scripts/uvuci_slike.py
"""

import json
import re
import urllib.request
from pathlib import Path

from PIL import Image

KORIJEN = Path(__file__).resolve().parent.parent
JSON = KORIJEN / "data" / "exercises.json"
IZLAZ = KORIJEN / "public" / "vjezbe"
SIRINA = 640
KVALITETA = 80


def ime_datoteke(oznaka: str, faza: int) -> str:
    cisto = re.sub(r"[^A-Za-z0-9_-]+", "_", oznaka)
    return f"{cisto}_{faza}.webp"


def main() -> None:
    IZLAZ.mkdir(parents=True, exist_ok=True)
    vjezbe = json.loads(JSON.read_text(encoding="utf-8"))
    promijenjeno = 0

    for v in vjezbe:
        nove = []
        for faza, url in enumerate(v["images"][:2]):
            ime = ime_datoteke(v["id"], faza)
            cilj = IZLAZ / ime
            if not cilj.exists():
                with urllib.request.urlopen(url, timeout=40) as odgovor:
                    privremeno = IZLAZ / f"{ime}.tmp"
                    privremeno.write_bytes(odgovor.read())
                with Image.open(privremeno) as slika:
                    slika = slika.convert("RGB")
                    if slika.width > SIRINA:
                        visina = round(slika.height * SIRINA / slika.width)
                        slika = slika.resize((SIRINA, visina), Image.LANCZOS)
                    slika.save(cilj, "WEBP", quality=KVALITETA, method=6)
                privremeno.unlink()
            nove.append(f"/vjezbe/{ime}")
        if nove != v["images"]:
            v["images"] = nove
            promijenjeno += 1

    JSON.write_text(json.dumps(vjezbe, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    # Popis slika za servisnog radnika: bez njega offline ostane bez slika.
    putanje = sorted({slika for v in vjezbe for slika in v["images"]})
    (IZLAZ / "popis.json").write_text(json.dumps(putanje, ensure_ascii=False) + "\n", encoding="utf-8")

    ukupno = sum(f.stat().st_size for f in IZLAZ.glob("*.webp"))
    print(f"{len(vjezbe)} vježbi, {promijenjeno} zapisa promijenjeno")
    print(f"{len(list(IZLAZ.glob('*.webp')))} slika, {ukupno / 1024 / 1024:.2f} MB")


if __name__ == "__main__":
    main()
