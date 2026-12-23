"""Déverse le cmap des polices WOFF2 servies dans design/fonts/cmap.json.

Le test permanent tests/polices.spec.ts lit ce fichier (aucun Python en CI) pour
vérifier que chaque caractère rendu par le site est couvert par la police qui
l'affiche. Régénérer avec `uv run --with fonttools --with brotli python
scripts/fonts-cmap.py` après tout changement de sous-ensemble.
"""
import json
from pathlib import Path

from fontTools.ttLib import TTFont

ROOT = Path(__file__).resolve().parent.parent
FONTS = ROOT / "design" / "fonts"
SORTIE = FONTS / "cmap.json"

FICHIERS = [
    "ODTSans-Regular.woff2",
    "ODTSans-Bold.woff2",
    "JetBrainsMono-Regular.woff2",
]


def main():
    manifeste = {}
    for nom in FICHIERS:
        font = TTFont(str(FONTS / nom))
        manifeste[nom] = sorted(font.getBestCmap().keys())
    SORTIE.write_text(json.dumps(manifeste, indent=2) + "\n", encoding="utf-8")
    print(f"écrit {SORTIE}")


if __name__ == "__main__":
    main()
