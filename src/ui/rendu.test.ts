import { describe, expect, it } from 'vitest';
import { nœudVersHtml, resultatVersNœuds } from './rendu.ts';

// Rendu partagé des sorties du contrat Resultat (ticket 14, socle) : l'erreur
// porte sa position en « Ligne X, colonne Y », le titre d'erreur remplace
// « Erreur », et la sortie `diagnostics` rend une ligne par diagnostic.

describe('resultatVersNœuds', () => {
  it('affiche ligne et colonne dans le titre d’une erreur', () => {
    const html = resultatVersNœuds({ ok: false, erreur: { message: 'Aligne cette ligne.', ligne: 3, colonne: 2 } })
      .map(nœudVersHtml)
      .join('');
    expect(html).toContain('Ligne 3, colonne 2');
    expect(html).toContain('Aligne cette ligne.');
  });

  it('affiche le titre d’erreur quand il n’y a pas de position', () => {
    const html = resultatVersNœuds({ ok: false, erreur: { titre: "Trop d'alias YAML", message: 'Réduis les références.' } })
      .map(nœudVersHtml)
      .join('');
    expect(html).toContain("Trop d'alias YAML");
    expect(html).not.toContain('Ligne');
  });

  it('rend une alerte avec son titre personnalisé', () => {
    const html = resultatVersNœuds({
      ok: true,
      sorties: [],
      alertes: [{ niveau: 'attention', titre: 'Attention : YAML 1.1', message: 'À la ligne 1…' }],
    })
      .map(nœudVersHtml)
      .join('');
    expect(html).toContain('Attention : YAML 1.1');
    expect(html).toContain('notice warning');
  });

  it('rend la sortie diagnostics avec statut, chemin et message', () => {
    const html = resultatVersNœuds({
      ok: true,
      sorties: [
        {
          type: 'diagnostics',
          titre: 'Résultat',
          diagnostics: [
            { niveau: 'danger', titre: 'Deployment / my-app', statut: 'Erreur : Ligne 20, colonne 3', chemin: 'spec.replica', message: 'Champ inconnu.' },
            { niveau: 'attention', titre: 'Widget / atelier', statut: 'Non vérifiée', message: 'Type non couvert.' },
          ],
        },
      ],
      alertes: [],
    })
      .map(nœudVersHtml)
      .join('');
    expect(html).toContain('diagnostic danger');
    expect(html).toContain('Erreur : Ligne 20, colonne 3');
    expect(html).toContain('<code>spec.replica</code>');
    expect(html).toContain('diagnostic warning');
  });

  it('rend une boîte de code avec barre de titre et bouton copier', () => {
    const html = resultatVersNœuds({
      ok: true,
      sorties: [{ type: 'code', titre: 'JSON', langage: 'json', texte: '{"a":1}', boite: true }],
      alertes: [],
    })
      .map(nœudVersHtml)
      .join('');
    expect(html).toContain('class="box"');
    expect(html).toContain('class="bar"');
    expect(html).toContain('{&quot;a&quot;:1}');
    expect(html).toContain('data-copy');
  });

  it('échappe le texte, sans HTML libre', () => {
    const html = resultatVersNœuds({ ok: false, erreur: { message: '<script>alert(1)</script>' } })
      .map(nœudVersHtml)
      .join('');
    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;');
  });

  it('limite l’affichage à 20 alertes puis « et N autres »', () => {
    const alertes = Array.from({ length: 25 }, (_, i) => ({
      niveau: 'attention' as const,
      titre: 'Attention',
      message: `Alerte ${i}`,
    }));
    const html = resultatVersNœuds({ ok: true, sorties: [], alertes })
      .map(nœudVersHtml)
      .join('');
    expect(html).toContain('Alerte 19');
    expect(html).not.toContain('Alerte 20');
    expect(html).toContain('5 autres');
  });

  it('affiche les numéros de ligne du JSON en marge, hors du texte copié', () => {
    const html = resultatVersNœuds({
      ok: true,
      sorties: [{ type: 'code', titre: 'JSON', langage: 'json', texte: '{\n  "a": 1\n}', boite: true }],
      alertes: [],
    })
      .map(nœudVersHtml)
      .join('');
    expect(html).toContain('class="marge"');
    expect(html).toContain('aria-hidden="true"');
    // Le texte du code (celui que la copie prend) porte le JSON échappé.
    expect(html).toContain('&quot;a&quot;: 1');
  });
});

// Correction 4 de la critique : le signe « + » ou « − » reste hors de la
// rature ; seule la valeur est dans <del> ou <ins>. Lisible sans la couleur.
describe('signe hors de la rature', () => {
  const rendre = (sorties: Parameters<typeof resultatVersNœuds>[0]) =>
    resultatVersNœuds(sorties).map(nœudVersHtml).join('');

  it('segments : signe hors de del et de ins', () => {
    const html = rendre({
      ok: true,
      alertes: [],
      sorties: [{ type: 'segments', titre: 'Diff', segments: [{ texte: 'a', marque: 'retrait' }, { texte: 'b', marque: 'ajout' }] }],
    });
    expect(html).toContain('<code>− <del>a</del></code>');
    expect(html).toContain('<code>+ <ins>b</ins></code>');
  });

  it('differences : chemin, valeur barrée seule, flèche, valeur ajoutée seule', () => {
    const html = rendre({
      ok: true,
      alertes: [],
      sorties: [
        {
          type: 'differences',
          titre: 'Différences',
          vue: 'chemin',
          chemins: [
            {
              titre: '1 modification',
              detail: 'Deployment / my-app',
              changements: [
                { chemin: 'spec.replicas', avant: '2', apres: '3' },
                { chemin: 'metadata.labels.app', apres: '"web"' },
              ],
            },
          ],
          lignes: [
            { signe: '−', numero: 5, texte: '  replicas: 2' },
            { signe: '+', numero: 5, texte: '  replicas: 3' },
          ],
          mots: [{ numero: 5, morceaux: [{ texte: '  replicas: ' }, { texte: '2', marque: 'retrait' }, { texte: '3', marque: 'ajout' }] }],
        },
      ],
    });
    expect(html).toContain('<div class="change"><code>spec.replicas</code><code class="valeur">− <del>2</del></code><span aria-hidden="true">→</span><code class="valeur">+ <ins>3</ins></code></div>');
    expect(html).toContain('<code class="absent">absente</code>');
    expect(html).toContain('<code>− 5   <del>  replicas: 2</del></code>');
    expect(html).toContain('<code>5     replicas: − <del>2</del> + <ins>3</ins></code>');
    expect(html).toContain('aria-pressed="true" data-vue="chemin"');
    expect(html).toMatch(/data-panneau="ligne"[^>]*hidden/);
  });

  it('differences : un texte piégé reste du texte', () => {
    const html = rendre({
      ok: true,
      alertes: [],
      sorties: [
        { type: 'differences', titre: 'D', vue: 'ligne', lignes: [{ signe: '+', numero: 1, texte: '<img src=x onerror=alert(1)>' }], mots: [] },
      ],
    });
    expect(html).not.toContain('<img');
    expect(html).toContain('&lt;img src=x onerror=alert(1)&gt;');
  });
});
