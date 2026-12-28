// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { brancherCopie, delaiArret, messageArret, texteACopier } from './client.ts';

// Copie du bouton « Copier » (ticket 14, correction) : pour une sortie `code`,
// la copie est exactement le texte affiché — indentation, retours à la ligne et
// espaces internes compris, sans titre ni numéros de ligne.

function el(balise: string, attributs: Record<string, string> = {}, texte = ''): HTMLElement {
  const n = document.createElement(balise);
  for (const [k, v] of Object.entries(attributs)) n.setAttribute(k, v);
  if (texte !== '') n.textContent = texte;
  return n;
}

// Monte la boîte « code » telle que la produit resultatVersNœuds : barre de
// titre + bouton, marge de numéros (aria-hidden) et code JSON.
function monterBoite(): { bouton: HTMLButtonElement; boite: HTMLElement } {
  const marge = el('pre', { class: 'marge', 'aria-hidden': 'true' });
  marge.appendChild(el('code', {}, '1\n2\n3\n4'));
  const code = el('pre', { tabindex: '0', 'aria-label': 'Code json' });
  code.appendChild(el('code', {}, '{\n  "a": "x   y"\n}'));
  const zone = el('div', { class: 'code' });
  zone.append(marge, code);
  const barre = el('div', { class: 'bar' });
  barre.appendChild(el('strong', {}, 'JSON'));
  const bouton = el('button', { type: 'button', 'data-copy': '' }) as HTMLButtonElement;
  bouton.appendChild(el('span', { 'aria-live': 'polite' }, 'Copier'));
  barre.appendChild(bouton);
  const boite = el('div', { class: 'box' });
  boite.append(barre, zone);
  return { bouton, boite };
}

describe('texteACopier', () => {
  it('rend le texte exact du bloc de code, sans titre ni numéros de ligne', () => {
    const { bouton, boite } = monterBoite();
    document.body.appendChild(boite);
    const texte = texteACopier(bouton, document.body);
    expect(texte).toBe('{\n  "a": "x   y"\n}');
    expect(texte).not.toContain('JSON');
    expect(texte).not.toContain('1\n2');
  });
});

describe('delaiArret et messageArret', () => {
  it('5 s pour un outil de lecture, 2 s sinon, message avec le bon délai', () => {
    expect(delaiArret(true)).toBe(5000);
    expect(delaiArret(false)).toBe(2000);
    expect(messageArret(5000)).toContain('5 s');
    expect(messageArret(2000)).toContain('2 s');
  });
});

describe('brancherCopie', () => {
  let ecrit: string | undefined;
  beforeEach(() => {
    document.body.replaceChildren();
    ecrit = undefined;
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: vi.fn(async (t: string) => { ecrit = t; }) },
      configurable: true,
    });
  });

  it('copie le JSON exact : JSON.parse rend la valeur d’origine, avec a: "x   y"', async () => {
    const { bouton, boite } = monterBoite();
    document.body.appendChild(boite);
    brancherCopie(document.body);
    bouton.click();
    await Promise.resolve();
    expect(ecrit).toBe('{\n  "a": "x   y"\n}');
    expect(JSON.parse(ecrit!)).toEqual({ a: 'x   y' });
  });

  it('copie un bouton re-rendu après le branchement (délégation sur le conteneur)', async () => {
    const conteneur = el('div');
    document.body.appendChild(conteneur);
    brancherCopie(conteneur);
    // Un re-rendu remplace les enfants par un bouton neuf, sans rebrancher la
    // copie : l'écouteur délégué sur le conteneur le rattrape quand même.
    const { bouton, boite } = monterBoite();
    conteneur.replaceChildren(boite);
    bouton.click();
    await Promise.resolve();
    expect(ecrit).toBe('{\n  "a": "x   y"\n}');
  });
});
