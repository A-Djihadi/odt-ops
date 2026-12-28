import { describe, expect, it } from 'vitest';
import { lireFichier, formatRefuse, tailleLisible } from './depot.ts';

// Dépôt de fichier commun aux outils du lot 2 : la taille est lue sur
// File.size avant toute lecture ; Excel, Word, PDF et binaires sont refusés
// avec un message clair ; le texte UTF-8 est rendu tel quel.

const LIMITE = 1_000_000;

function faux(nom: string, contenu: Uint8Array | string, taille?: number, type = ''): File & { lu: boolean } {
  const octets = typeof contenu === 'string' ? new TextEncoder().encode(contenu) : contenu;
  const f = {
    name: nom,
    type,
    size: taille ?? octets.length,
    lu: false,
    async arrayBuffer() {
      f.lu = true;
      return octets.buffer.slice(octets.byteOffset, octets.byteOffset + octets.byteLength);
    },
    async text() {
      f.lu = true;
      return new TextDecoder().decode(octets);
    },
    slice() {
      f.lu = true;
      return f;
    },
  };
  return f as unknown as File & { lu: boolean };
}

describe('lireFichier', () => {
  it('fichier de 1,1 Mo : refus avant lecture, avec la taille', async () => {
    const f = faux('gros.yaml', 'a', 1_100_000);
    const r = await lireFichier(f, LIMITE);
    expect(r).toEqual({ ok: false, titre: 'Fichier refusé', message: 'Ce fichier fait 1,1 Mo. Choisis un fichier de 1 Mo maximum.' });
    expect(f.lu).toBe(false);
  });

  it('Excel, Word et PDF : refus par extension, sans lecture', async () => {
    for (const nom of ['budget.xlsx', 'note.docx', 'facture.pdf', 'vieux.xls', 'vieux.doc']) {
      const f = faux(nom, 'texte');
      const r = await lireFichier(f, LIMITE);
      expect(r).toEqual({ ok: false, titre: 'Format refusé', message: formatRefuse });
      expect(f.lu).toBe(false);
    }
  });

  it('binaire sans extension parlante : refus après un coup d’œil au contenu', async () => {
    const pdf = await lireFichier(faux('scan', '%PDF-1.7\n...'), LIMITE);
    expect(pdf.ok).toBe(false);
    const zip = await lireFichier(faux('archive.bin.txt', new Uint8Array([0x50, 0x4b, 0x03, 0x04, 1, 2])), LIMITE);
    expect(zip.ok).toBe(false);
    const nul = await lireFichier(faux('image.yaml', new Uint8Array([0x61, 0x00, 0x62])), LIMITE);
    expect(nul).toEqual({ ok: false, titre: 'Format refusé', message: formatRefuse });
  });

  it('texte non UTF-8 : message qui dit quoi faire', async () => {
    const r = await lireFichier(faux('latin1.txt', new Uint8Array([0x63, 0x61, 0x66, 0xe9])), LIMITE);
    expect(r).toEqual({ ok: false, titre: 'Encodage refusé', message: 'Enregistre ce fichier en UTF-8, puis dépose-le de nouveau.' });
  });

  it('texte UTF-8 : rendu tel quel, BOM et CRLF compris', async () => {
    const r = await lireFichier(faux('a.yaml', '\uFEFFa: 1\r\nb: é\r\n'), LIMITE);
    expect(r).toEqual({ ok: true, texte: '\uFEFFa: 1\r\nb: é\r\n' });
  });

  it('taille lisible en français', () => {
    expect(tailleLisible(1_100_000)).toBe('1,1 Mo');
    expect(tailleLisible(1_000_001)).toBe('plus de 1 Mo');
    expect(tailleLisible(250_000)).toBe('250 Ko');
  });
});
