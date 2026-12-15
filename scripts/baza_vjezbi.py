"""Gradi bazu vježbi za slaganje vlastitog treninga: public/podaci/vjezbe.json i slike.

Izvor je free-exercise-db (javno vlasništvo), zaključan na jedan commit da
svako pokretanje da isto. Vježbe koje Forma već ima (data/exercises.json)
zadrže svoje ime, da se rekordi i povijest nastave, a originalni naziv ostaje
za pretragu. Vježbe bez obje slike se preskaču.

Pokretanje: uv run --quiet --with pillow python scripts/baza_vjezbi.py
"""

import json
import subprocess
import tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from PIL import Image

KORIJEN = Path(__file__).resolve().parent.parent
IZVOR = "https://github.com/yuhonas/free-exercise-db"
COMMIT = "1970b4a8326c2e2f65d289aca7f9b7420fddf48e"
SLIKE = KORIJEN / "public" / "vjezbe"
BAZA = KORIJEN / "public" / "podaci" / "vjezbe.json"
SIRINA = 480
KVALITETA = 68

# Forma ima deset skupina; tri manje ostaju pod svojim imenom.
MISICI = {
    "quadriceps": "quads", "abdominals": "abs", "lats": "back", "middle back": "back", "lower back": "back", "traps": "back",
    "chest": "chest", "shoulders": "shoulders", "biceps": "biceps", "triceps": "triceps", "hamstrings": "hamstrings",
    "glutes": "glutes", "calves": "calves", "forearms": "forearms", "neck": "neck", "adductors": "adductors", "abductors": "glutes",
}
OPREMA = {"body only": "body", "e-z curl bar": "ez", "kettlebells": "kettlebell", "medicine ball": "ball", "exercise ball": "ball", "foam roll": "roller"}


def smanji(zadatak: tuple[Path, Path]) -> None:
    ulaz, izlaz = zadatak
    with Image.open(ulaz) as s:
        s = s.convert("RGB")
        if s.width > SIRINA:
            s = s.resize((SIRINA, round(s.height * SIRINA / s.width)), Image.LANCZOS)
        s.save(izlaz, "WEBP", quality=KVALITETA, method=6)


def main() -> None:
    formine: dict[str, list[str]] = {}
    for v in json.loads((KORIJEN / "data" / "exercises.json").read_text(encoding="utf-8")):
        formine.setdefault(v["id"], []).append(v["name"])

    with tempfile.TemporaryDirectory() as tmp:
        git = lambda *a: subprocess.run(["git", "-C", tmp, *a], check=True)
        git("init", "-q")
        git("fetch", "-q", "--depth", "1", IZVOR, COMMIT)
        git("checkout", "-q", "FETCH_HEAD")
        izvor = Path(tmp)

        baza, slike = [], []
        for x in json.loads((izvor / "dist" / "exercises.json").read_text(encoding="utf-8")):
            parovi = [izvor / "exercises" / x["id"] / f"{i}.jpg" for i in (0, 1)]
            if not all(p.exists() for p in parovi):
                continue
            for i, p in enumerate(parovi):
                cilj = SLIKE / f"{x['id']}_{i}.webp"
                if not cilj.exists():
                    slike.append((p, cilj))
            oprema = x["equipment"] or "other"
            zajednicko = {
                "id": x["id"],
                "m": MISICI[x["primaryMuscles"][0]],
                "o": OPREMA.get(oprema, oprema),
                # Istezanje, kardio i skokovi idu iza snage u pretrazi.
                **({} if x["category"] in ("strength", "powerlifting") else {"k": x["category"]}),
                "u": [u.strip() for u in x["instructions"] if u.strip()],
            }
            for ime in formine.get(x["id"], [x["name"]]):
                # f: vježba iz Forminih programa, ide prva u pretrazi.
                baza.append({"i": ime, **({"f": 1} if x["id"] in formine else {}), **({"alt": x["name"]} if ime != x["name"] else {}), **zajednicko})

        with ThreadPoolExecutor() as bazen:
            list(bazen.map(smanji, slike))

    baza.sort(key=lambda v: v["i"].lower())
    BAZA.write_text(
        json.dumps({"izvor": f"free-exercise-db ({COMMIT[:7]}), javno vlasništvo", "vjezbe": baza}, ensure_ascii=False, separators=(",", ":")) + "\n",
        encoding="utf-8",
    )
    print(f"{len(baza)} vježbi, {len(slike)} novih slika")


if __name__ == "__main__":
    main()
