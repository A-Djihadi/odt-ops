"""Générer la feuille d'entrée Relais à partir des jetons JSON."""
import json
from pathlib import Path

folder = Path(__file__).resolve().parent / 'relais'


def generate(data):
    rules = ['/* Généré par design/tokens.py — modifier tokens.json. */',
             '@import "../ui.css";']
    for sheet, width in data['breakpoints'].items():
        rules.append(f'@import "{sheet}.css" (max-width: {width});')
    for face in data['fonts']:
        name = data['base'][face['family']].split(',')[0]
        rules.append(f'@font-face {{ font-family: {name}; font-weight: {face["weight"]}; '
                     f'src: url("../fonts/{face["file"]}") format("woff2"); font-display: swap; }}')
    rules.extend([':root {', f'  color-scheme: {data["scheme"]};'])
    for key, value in (data['base'] | data['light']).items():
        rules.append(f'  --{key}: {value};')
    rules.extend(['}', '@media (prefers-color-scheme: dark) {', '  :root {'])
    for key, value in data['dark'].items():
        rules.append(f'    --{key}: {value};')
    return '\n'.join(rules + ['  }', '}', ''])


if __name__ == '__main__':
    (folder / 'tokens.css').write_text(generate(json.loads((folder / 'tokens.json').read_text())))
