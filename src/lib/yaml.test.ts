import { describe, expect, it } from 'vitest';
import { lireYaml } from './yaml.ts';

// Lecture YAML commune aux cinq outils du lot 2 (ticket 14, première moitié).
// Contrat : multi-documents, limite d'alias (100), positions sur le fichier
// entier, clés dupliquées, et erreur d'indentation pointant le premier
// caractère non blanc.

describe('lireYaml', () => {
  it('convertit un document simple en JSON, valeurs typées', () => {
    const r = lireYaml('pays: no\nville: Lille\n');
    expect(r.ok).toBe(true);
    expect(JSON.parse(r.json)).toEqual({ pays: 'no', ville: 'Lille' });
    expect(r.nbDocuments).toBe(1);
    expect(r.alertes).toHaveLength(1); // « no » → alerte YAML 1.1
  });

  it('accepte plusieurs documents et produit un tableau JSON', () => {
    const r = lireYaml('a: 1\n---\nb: 2\n');
    expect(r.ok).toBe(true);
    expect(r.nbDocuments).toBe(2);
    expect(JSON.parse(r.json)).toEqual([{ a: 1 }, { b: 2 }]);
  });

  it('signale une clé dupliquée en alerte, sans casser la conversion', () => {
    const r = lireYaml('pays: no\nville: Lille\npays: fr\n');
    expect(r.ok).toBe(true);
    const doublon = r.alertes.find((a) => a.message.includes('pays'));
    expect(doublon).toBeTruthy();
    expect(doublon!.niveau).toBe('attention');
    expect(JSON.parse(r.json)).toEqual({ pays: 'fr', ville: 'Lille' });
  });

  it('alerte YAML 1.1 : no est du texte en 1.2, un booléen en 1.1', () => {
    const r = lireYaml('pays: no\n');
    expect(r.ok).toBe(true);
    const alerte = r.alertes.find((a) => a.titre?.includes('YAML 1.1'));
    expect(alerte).toBeTruthy();
    expect(alerte!.message).toContain('ligne 1');
    // yes, on, off sont aussi des booléens YAML 1.1 ; true reste un booléen en 1.2.
    const oui = lireYaml('actif: yes\n').alertes;
    expect(oui.some((a) => a.titre?.includes('YAML 1.1'))).toBe(true);
    const vrais = lireYaml('actif: true\n').alertes;
    expect(vrais.some((a) => a.titre?.includes('YAML 1.1'))).toBe(false);
  });

  it('erreur d’indentation : ligne 3, colonne 2 (premier caractère non blanc)', () => {
    const r = lireYaml('app:\n  name: web\n port: 80\n');
    expect(r.ok).toBe(false);
    expect(r.erreur).toBeTruthy();
    expect(r.erreur!.ligne).toBe(3);
    expect(r.erreur!.colonne).toBe(2);
  });

  it('refuse vite une bombe d’alias', () => {
    const lignes = ['a: &a [1,1,1,1,1,1,1,1,1]'];
    let prev = 'a';
    for (let i = 0; i < 9; i++) {
      const lettre = String.fromCharCode(98 + i);
      lignes.push(`${lettre}: &${lettre} [${Array(9).fill('*' + prev).join(',')}]`);
      prev = lettre;
    }
    const debut = Date.now();
    const r = lireYaml(lignes.join('\n'));
    // Refus immédiat (la bombe est comptée au développement, pas aux
    // références) : la borne laisse la marge au premier appel d'alias du worker.
    expect(Date.now() - debut).toBeLessThan(1000);
    expect(r.ok).toBe(false);
    expect(r.erreur!.titre).toContain('alias');
  });

  it('refuse plus de 200 documents', () => {
    const docs = Array.from({ length: 201 }, (_, i) => `k${i}: v${i}`).join('\n---\n');
    const r = lireYaml(docs);
    expect(r.ok).toBe(false);
    expect(r.erreur!.message).toContain('200');
  });
});

describe('lireYaml — conseils et positions exacts', () => {
  it('tabulation : conseil de la remplacer par des espaces, sur la ligne fautive', () => {
    const r = lireYaml('services:\n\tweb: nginx');
    expect(r.ok).toBe(false);
    expect(r.erreur!.message.toLowerCase()).toContain('tabulation');
    expect(r.erreur!.message.toLowerCase()).toContain('espace');
    expect(r.erreur!.ligne).toBe(2);
  });

  it('indentation : message dédié, premier caractère non blanc', () => {
    const r = lireYaml('a:\n    b: 1\n  c: 2');
    expect(r.ok).toBe(false);
    expect(r.erreur!.ligne).toBe(3);
    expect(r.erreur!.colonne).toBe(3);
    expect(r.erreur!.message.toLowerCase()).toContain('colonne');
  });

  it('« : » dans un texte sans guillemets : conseil de guillemeter', () => {
    const r = lireYaml('message: erreur: disque plein');
    expect(r.ok).toBe(false);
    expect(r.erreur!.message.toLowerCase()).toContain('guillemets');
  });

  it('guillemet non fermé : pointe la ligne où il s’ouvre', () => {
    const r = lireYaml('a: "salut\nb: 2\nc: 3');
    expect(r.ok).toBe(false);
    expect(r.erreur!.ligne).toBe(1);
    expect(r.erreur!.message.toLowerCase()).toContain('guillemet');
  });

  it('crochet non fermé : message dédié', () => {
    const r = lireYaml('ports: [80, 443\nnom: web');
    expect(r.ok).toBe(false);
    expect(r.erreur!.message.toLowerCase()).toContain('crochet');
  });

  it('accolade non fermée : message dédié', () => {
    const r = lireYaml('a: {x: 1\nb: 2');
    expect(r.ok).toBe(false);
    expect(r.erreur!.message.toLowerCase()).toContain('accolade');
  });

  it('alias inconnu : message dédié, pas « Trop d’alias »', () => {
    const r = lireYaml('a: *nope');
    expect(r.ok).toBe(false);
    expect(r.erreur!.titre).toBe('Alias inconnu');
    expect(r.erreur!.message).not.toContain('Trop');
  });

  it('mapping imbriqué sous un scalaire : pointe la ligne 2', () => {
    const r = lireYaml('a: 1\n  b: 2');
    expect(r.ok).toBe(false);
    expect(r.erreur!.ligne).toBe(2);
  });

  it('liste mal alignée : conseil d’aligner le tiret, pas de retirer l’indentation', () => {
    const r = lireYaml('l:\n  - a\n - b\n');
    expect(r.ok).toBe(false);
    expect(r.erreur!.ligne).toBe(3);
    expect(r.erreur!.message.toLowerCase()).toContain('tiret');
    expect(r.erreur!.message).not.toContain('Retire');
  });
});

describe('lireYaml — alias', () => {
  it('accepte 110 alias simples vers une valeur courte', () => {
    const texte = 'd: &d 1\n' + Array.from({ length: 110 }, (_, i) => `k${i}: *d`).join('\n');
    const r = lireYaml(texte);
    expect(r.ok).toBe(true);
    expect(JSON.parse(r.json)).toHaveProperty('k0', 1);
  });

  it('alias circulaire : erreur claire, sans exception', () => {
    const r = lireYaml('a: &a [*a]');
    expect(r.ok).toBe(false);
    expect(r.erreur!.titre).toBe('Alias circulaire');
  });
});

describe('lireYaml — booléens YAML 1.1', () => {
  it('ne signale pas une valeur déjà entre guillemets', () => {
    const r = lireYaml('pays: "no"');
    expect(r.ok).toBe(true);
    expect(r.alertes.some((a) => a.titre?.includes('YAML 1.1'))).toBe(false);
  });

  it('signale la clé on:', () => {
    const r = lireYaml('on: push\njobs: {}');
    expect(r.ok).toBe(true);
    expect(r.alertes.some((a) => a.titre?.includes('YAML 1.1') && a.message.includes('on'))).toBe(true);
  });
});

describe('lireYaml — clés dupliquées', () => {
  it('donne les deux lignes et annonce la dernière valeur gardée', () => {
    const r = lireYaml('image: a\nport: 1\nimage: b');
    expect(r.ok).toBe(true);
    const d = r.alertes.find((a) => a.titre === 'Clé dupliquée');
    expect(d).toBeTruthy();
    expect(d!.message).toContain('image');
    expect(d!.message).toContain('1');
    expect(d!.message).toContain('3');
    expect(d!.message.toLowerCase()).toContain('gardée');
  });

  it('trois occurrences : une seule alerte', () => {
    const r = lireYaml('k: 1\nk: 2\nk: 3');
    expect(r.alertes.filter((a) => a.titre === 'Clé dupliquée')).toHaveLength(1);
  });

  it('clé entre guillemets : nom complet dans le message', () => {
    const r = lireYaml('x:\n  "a:b": 1\n  "a:b": 2');
    const d = r.alertes.find((a) => a.titre === 'Clé dupliquée');
    expect(d).toBeTruthy();
    expect(d!.message).toContain('a:b');
    expect(d!.message).not.toContain('"a');
  });

  it('annonce « aux lignes 1 et 3 », pas « les lignes »', () => {
    const r = lireYaml('image: a\nport: 1\nimage: b');
    const d = r.alertes.find((a) => a.titre === 'Clé dupliquée');
    expect(d).toBeTruthy();
    expect(d!.message).toContain('image apparaît aux lignes 1 et 3');
    expect(d!.message).not.toContain('les lignes');
  });

  it('deux fois sur la même ligne : « 2 fois à la ligne 1 »', () => {
    const r = lireYaml('x: {a: 1, a: 2}');
    const d = r.alertes.find((a) => a.titre === 'Clé dupliquée');
    expect(d).toBeTruthy();
    expect(d!.message).toContain('a apparaît 2 fois à la ligne 1');
    expect(d!.message).not.toContain('les lignes 1 et 1');
  });
});

describe('lireYaml — pertes silencieuses', () => {
  it('signale un entier qui perd des chiffres en JSON', () => {
    const r = lireYaml('id: 12345678901234567890');
    expect(r.ok).toBe(true);
    expect(r.alertes.some((a) => a.titre === 'Entier trop grand')).toBe(true);
  });

  it('signale .inf et .nan devenus null', () => {
    const r = lireYaml('a: .inf\nb: .nan');
    expect(r.ok).toBe(true);
    expect(r.alertes.some((a) => a.titre === 'Valeur infinie')).toBe(true);
  });

  it('signale un tag perdu', () => {
    const r = lireYaml('a: !Ref Foo');
    expect(r.ok).toBe(true);
    expect(r.alertes.some((a) => a.message.includes('!Ref'))).toBe(true);
  });

  it('signale une fusion ignorée', () => {
    const r = lireYaml('b: &b {x: 1}\nc:\n  <<: *b\n  y: 2');
    expect(r.ok).toBe(true);
    expect(r.alertes.some((a) => a.message.includes('<<'))).toBe(true);
  });
});

describe('lireYaml — performance', () => {
  it('lit 100 Ko de « no » en moins de 2 s', () => {
    let texte = '';
    for (let i = 0; texte.length < 100_000; i++) texte += `cle${i}: no\n`;
    const debut = Date.now();
    const r = lireYaml(texte);
    expect(Date.now() - debut).toBeLessThan(2000);
    expect(r.ok).toBe(true);
  });
});
