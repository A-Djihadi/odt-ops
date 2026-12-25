// Fonctions pures du constructeur (ADR-0008) : appliquer une Action au modèle,
// et produire le graphe. Bouton, clavier et glisser-déposer produisent la même
// Action ; annuler revient au modèle précédent.
import type { Graphe } from '../../lib/types.ts';
import type { Pipeline, Etape, Job, BlocPose, Position, Action, Appliquer } from './modele.ts';
import type { Bloc } from './catalogue.ts';
import { blocParId } from './catalogue.ts';

// Noms interdits dans les options : une valeur qui peut s'exécuter dans du
// shell ou s'injecter dans du YAML n'entre jamais dans le modèle.
const INTERDITS = ['\n', '\r', '${{', '"; rm -rf'];

export function validerNom(valeur: string): string | null {
  for (const motif of INTERDITS) {
    if (valeur.includes(motif)) return 'Cette option contient du texte interdit. Vérifie les retours à la ligne et les expressions de commande.';
  }
  return null;
}

function clone(p: Pipeline): Pipeline {
  return JSON.parse(JSON.stringify(p)) as Pipeline;
}

function idDisponible(p: Pipeline, base: string): string {
  const existants = new Set(p.etapes.flatMap((e) => e.jobs.flatMap((j) => [j.id, ...j.blocs.map((b) => b.id)])));
  let candidat = base;
  let n = 2;
  while (existants.has(candidat)) candidat = `${base}-${n++}`;
  return candidat;
}

// Un bloc de genre « gate » forme son propre job ; un « step » rejoint un job.
export function appliquer(p: Pipeline, action: Action): Appliquer {
  switch (action.type) {
    case 'ajouter':
      return ajouter(p, action.bloc, action.ou);
    case 'deplacer':
      return deplacer(p, action.id, action.ou);
    case 'regler':
      return regler(p, action.id, action.options);
    case 'retirer':
      return retirer(p, action.id);
  }
}

function ajouter(p: Pipeline, blocId: string, ou: Position): Appliquer {
  const bloc = blocParId(blocId);
  if (!bloc) return { ok: false, raison: `Bloc inconnu : ${blocId}.` };
  const etape = p.etapes.find((e) => e.id === ou.etape);
  if (!etape) return { ok: false, raison: `Étape inconnue : ${ou.etape}.` };

  const options = Object.fromEntries(bloc.champs.map((c) => [c.nom, c.exemple]));
  const modele = clone(p);
  const etapeM = modele.etapes.find((e) => e.id === ou.etape)!;

  if (bloc.genre === 'gate') {
    // Un job de sécurité par gate, ajouté à l'étape choisie.
    const job: Job = { id: idDisponible(modele, bloc.id), titre: bloc.titre, blocs: [{ id: `${bloc.id}-pose`, bloc: bloc.id, options }] };
    etapeM.jobs.push(job);
    return { ok: true, modele };
  }

  // Bloc « step » : rejoint le job indiqué (ou le premier job de l'étape).
  const job = etapeM.jobs.find((j) => j.id === ou.job) ?? etapeM.jobs[0];
  if (!job) return { ok: false, raison: `L’étape « ${etape.titre} » ne contient aucun job. Choisis une étape avec un job.` };
  const pose: BlocPose = { id: idDisponible(modele, bloc.id), bloc: bloc.id, options };
  const position = ou.apres ? job.blocs.findIndex((b) => b.id === ou.apres) + 1 : job.blocs.length;
  job.blocs.splice(position < 0 ? job.blocs.length : position, 0, pose);
  return { ok: true, modele };
}

function deplacer(p: Pipeline, id: string, ou: Position): Appliquer {
  const modele = clone(p);
  const etapeCible = modele.etapes.find((e) => e.id === ou.etape);
  if (!etapeCible) return { ok: false, raison: `Étape inconnue : ${ou.etape}.` };

  // Un id de job : déplacer tout le job.
  for (const etape of modele.etapes) {
    const index = etape.jobs.findIndex((j) => j.id === id);
    if (index >= 0) {
      const [job] = etape.jobs.splice(index, 1);
      const position = ou.apres ? etapeCible.jobs.findIndex((j) => j.id === ou.apres) + 1 : etapeCible.jobs.length;
      etapeCible.jobs.splice(position < 0 ? etapeCible.jobs.length : position, 0, job);
      return { ok: true, modele };
    }
  }

  // Un id de bloc : déplacer le bloc, éventuellement vers un autre job.
  for (const etape of modele.etapes) {
    for (const job of etape.jobs) {
      const index = job.blocs.findIndex((b) => b.id === id);
      if (index >= 0) {
        const [pose] = job.blocs.splice(index, 1);
        const jobCible = etapeCible.jobs.find((j) => j.id === ou.job) ?? etapeCible.jobs[0];
        if (!jobCible) return { ok: false, raison: `Choisis une autre étape : « ${etapeCible.titre} » ne contient aucun job.` };
        const position = ou.apres ? jobCible.blocs.findIndex((b) => b.id === ou.apres) + 1 : jobCible.blocs.length;
        jobCible.blocs.splice(position < 0 ? jobCible.blocs.length : position, 0, pose);
        return { ok: true, modele };
      }
    }
  }
  return { ok: false, raison: `Élément inconnu : ${id}.` };
}

function regler(p: Pipeline, id: string, options: Record<string, string>): Appliquer {
  for (const valeur of Object.values(options)) {
    const erreur = validerNom(valeur);
    if (erreur) return { ok: false, raison: erreur };
  }
  const modele = clone(p);
  for (const etape of modele.etapes) {
    for (const job of etape.jobs) {
      const pose = job.blocs.find((b) => b.id === id);
      if (pose) {
        pose.options = { ...pose.options, ...options };
        return { ok: true, modele };
      }
    }
  }
  return { ok: false, raison: `Bloc inconnu : ${id}.` };
}

function retirer(p: Pipeline, id: string): Appliquer {
  const modele = clone(p);
  for (const etape of modele.etapes) {
    const index = etape.jobs.findIndex((j) => j.id === id);
    if (index >= 0) {
      const job = etape.jobs[index];
      // Refuser si un bloc d'un autre job utilise l'artefact produit ici.
      const produit = artefactProduit(job);
      if (produit) {
        for (const autre of modele.etapes.flatMap((e) => e.jobs)) {
          if (autre === job) continue;
          if (autre.blocs.some((b) => artefactConsomme(b) === produit)) {
            return { ok: false, raison: `Le job « ${job.titre} » produit l’artefact « ${produit} ». Retire d’abord le bloc qui utilise cet artefact.` };
          }
        }
      }
      etape.jobs.splice(index, 1);
      return { ok: true, modele };
    }
  }
  for (const etape of modele.etapes) {
    for (const job of etape.jobs) {
      const index = job.blocs.findIndex((b) => b.id === id);
      if (index >= 0) {
        const pose = job.blocs[index];
        const produit = artefactProduitBloc(pose);
        if (produit) {
          for (const autre of modele.etapes.flatMap((e) => e.jobs)) {
            if (autre.blocs.some((b) => b.id !== pose.id && artefactConsomme(b) === produit)) {
              return { ok: false, raison: `Ce bloc produit l’artefact « ${produit} ». Retire d’abord le bloc qui utilise cet artefact.` };
            }
          }
        }
        job.blocs.splice(index, 1);
        return { ok: true, modele };
      }
    }
  }
  return { ok: false, raison: `Élément inconnu : ${id}.` };
}

function artefactProduit(job: Job): string | undefined {
  for (const b of job.blocs) {
    const produit = artefactProduitBloc(b);
    if (produit) return produit;
  }
  return undefined;
}

function artefactProduitBloc(b: BlocPose): string | undefined {
  if (b.bloc === 'artefact') return b.options.nom ?? 'dist';
  if (b.bloc === 'image') return 'image';
  return undefined;
}

function artefactConsomme(b: BlocPose): string | undefined {
  if (b.bloc === 'deployer') return b.options.artefact ?? 'image';
  return undefined;
}

// Sous-titre d'un job composé dans le schéma, calqué sur la maquette Relais :
// une matrice de versions affiche « Node.js 24 et 26 », un job d'image
// « Construction + publication », sinon la liste des blocs (sans Préparer).
function sousTitreJob(j: Job, langage: string, blocs: Bloc[]): string {
  const matrice = j.blocs.find((b) => b.bloc === 'matrice');
  if (matrice) {
    const versions = (matrice.options.versions ?? '24,26').split(',').map((v) => v.trim());
    const prefixe = ({ node: 'Node.js', python: 'Python', java: 'Java' } as Record<string, string>)[langage] ?? langage;
    return `${prefixe} ${versions.join(' et ')}`;
  }
  if (j.blocs.some((b) => b.bloc === 'image')) return 'Construction + publication';
  return blocs.filter((b) => b.id !== 'preparer').map((b) => b.titre).join(' + ');
}

// Graphe du modèle : un nœud par job, groupé par étape ; un job attend tous les
// jobs de l'étape précédente (ADR-0009). Un gate s'affiche par son nom d'outil
// et son domaine (« Gitleaks · Gate · secrets ») ; un job composé par son titre
// et un sous-titre calqué sur la maquette.
export function graphe(p: Pipeline): Graphe {
  const noeuds = p.etapes.flatMap((e) =>
    e.jobs.map((j) => {
      const blocs = j.blocs.map((b) => blocParId(b.bloc)).filter((b): b is NonNullable<typeof b> => Boolean(b));
      const gate = j.blocs.length === 1 ? blocParId(j.blocs[0].bloc) : undefined;
      const estGate = gate?.genre === 'gate';
      const titre = estGate ? (gate.outil ?? gate.titre) : j.titre;
      const detail = estGate
        ? `Gate · ${gate.domaine ?? gate.titre}`
        : sousTitreJob(j, p.projet.langage, blocs);
      return {
        id: j.id,
        titre,
        genre: estGate ? 'gate' : 'noeud',
        groupe: e.id,
        detail,
      };
    }),
  );
  const liens = [];
  for (let i = 0; i + 1 < p.etapes.length; i++) {
    for (const de of p.etapes[i].jobs) {
      for (const vers of p.etapes[i + 1].jobs) {
        liens.push({ de: de.id, vers: vers.id });
      }
    }
  }
  const groupes = p.etapes.map((e) => ({ id: e.id, titre: e.titre }));
  return { sens: 'LR', noeuds, liens, groupes };
}
