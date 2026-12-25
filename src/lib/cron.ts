// Analyse d'une expression cron Unix (5 champs), en français, avec les 5
// prochaines exécutions dans le fuseau choisi et les alertes du changement
// d'heure. Aucune dépendance : crontab(5) (Cronie) comme référence.

const NOMS_MOIS: Record<string, number> = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
const NOMS_JOURS: Record<string, number> = { sun: 0, mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6 };

type NomChamp = 'minute' | 'heure' | 'jour' | 'mois' | 'semaine';

const BORNES: Record<NomChamp, { min: number; max: number; noms: Record<string, number>; libelle: string }> = {
  minute: { min: 0, max: 59, noms: {}, libelle: 'la minute' },
  heure: { min: 0, max: 23, noms: {}, libelle: "l’heure" },
  jour: { min: 1, max: 31, noms: {}, libelle: 'le jour du mois' },
  mois: { min: 1, max: 12, noms: NOMS_MOIS, libelle: 'le mois' },
  semaine: { min: 0, max: 7, noms: NOMS_JOURS, libelle: 'le jour de la semaine' },
};

interface ChampAnalyse {
  matche(n: number): boolean;
  restreint: boolean;
  brut: string;
  noms: string[];
  pas: number | null;
}

class ErreurCron extends Error {}

function entiersDans(partie: string, nom: NomChamp): number[] {
  const { min, max, noms } = BORNES[nom];
  let texte = partie.toLowerCase();
  if (noms && texte in noms) texte = String(noms[texte]);

  // Pas un nombre : valeur nommée inconnue ou caractère parasite.
  if (!/^\d+$/.test(texte)) {
    if (texte === '') throw new ErreurCron(`${BORNES[nom].libelle} est vide.`);
    throw new ErreurCron(`valeur inconnue pour ${BORNES[nom].libelle} : « ${partie} ».`);
  }
  const v = Number(texte);
  // Jour de la semaine : 7 est accepté comme dimanche (crontab(5)).
  const haut = nom === 'semaine' ? 7 : max;
  if (v < min || v > haut) {
    throw new ErreurCron(`pour ${BORNES[nom].libelle}, choisis une valeur entre ${min} et ${haut}.`);
  }
  return [nom === 'semaine' && v === 7 ? 0 : v];
}

function analyserChamp(brut: string, nom: NomChamp): ChampAnalyse {
  const { min, max } = BORNES[nom];
  const haut = nom === 'semaine' ? 7 : max;
  if (/[?LW#]/.test(brut)) {
    throw new ErreurCron('Format Quartz : « ? », « L », « W » et « # » ne sont pas acceptés ici.');
  }
  if (brut.trim() === '') throw new ErreurCron(`Le champ « ${nom} » est vide.`);

  // Éclate la liste puis développe chaque terme en un ensemble de valeurs.
  const valeurs = new Set<number>();
  for (const terme of brut.split(',')) {
    const t = terme.trim();
    const pasMatch = t.match(/^(.*)\/(\d+)$/);
    const pas = pasMatch ? Number(pasMatch[2]) : 1;
    const base = pasMatch ? pasMatch[1] : t;
    if (pas < 1) throw new ErreurCron(`choisis un pas de 1 ou plus pour « ${nom} ».`);

    let debut: number;
    let fin: number;
    if (base === '*') {
      debut = min;
      fin = haut;
    } else {
      const plage = base.match(/^([^-]+)-([^-]+)$/);
      if (plage) {
        const d = entiersDans(plage[1], nom);
        const f = entiersDans(plage[2], nom);
        debut = d[0];
        fin = f[0];
        if (fin < debut) {
          // Plage inversée, par ex. « 5-1 » : crontab(5) l'accepte en bouclant.
          for (let v = debut; v <= haut; v++) valeurs.add(v);
          for (let v = min; v <= fin; v++) valeurs.add(v);
          continue;
        }
      } else {
        debut = entiersDans(base, nom)[0];
        fin = debut;
      }
    }
    if (pasMatch && base === '*') {
      for (let v = debut; v <= fin; v += pas) valeurs.add(v);
    } else if (pasMatch) {
      for (let v = debut; v <= fin; v += pas) valeurs.add(v);
    } else {
      for (let v = debut; v <= fin; v++) valeurs.add(v);
    }
  }

  const liste = [...valeurs].sort((a, b) => a - b);
  const pasGlobal = brut.match(/\/(\d+)/);
  return {
    matche: (n: number) => valeurs.has(n),
    restreint: brut.trim() !== '*',
    brut,
    noms: liste.map(String),
    pas: pasGlobal ? Number(pasGlobal[1]) : null,
  };
}

export interface AnalyseCron {
  phrase: string;
  champs: { nom: string; valeur: string; explication: string }[];
  executions: { instant: Date; mur: string }[];
  alertes: { niveau: 'info' | 'attention' | 'danger'; message: string }[];
}

export type ResultatAnalyse =
  | { ok: true; analyse: AnalyseCron }
  | { ok: false; erreur: string };

// --- Lecture et écriture d'une heure murale dans un fuseau (Intl). ---

interface Mur {
  annee: number;
  mois: number;
  jour: number;
  heure: number;
  minute: number;
  seconde: number;
  jourSemaine: number;
}

const JOURS_EN: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

function mur(date: Date, fuseau: string): Mur {
  const fmt = new Intl.DateTimeFormat('en-US', {
    timeZone: fuseau, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false, weekday: 'short',
  });
  const p: Record<string, string> = {};
  for (const part of fmt.formatToParts(date)) p[part.type] = part.value;
  return {
    annee: Number(p.year), mois: Number(p.month), jour: Number(p.day),
    heure: Number(p.hour), minute: Number(p.minute), seconde: Number(p.second),
    jourSemaine: JOURS_EN[p.weekday] ?? 0,
  };
}

function decalage(t: number, fuseau: string): number {
  const fmt = new Intl.DateTimeFormat('en-US', { timeZone: fuseau, timeZoneName: 'longOffset' });
  const nom = fmt.formatToParts(new Date(t)).find((p) => p.type === 'timeZoneName')?.value ?? '';
  const m = nom.match(/GMT([+-])(\d{2}):?(\d{2})?/);
  if (!m) return 0;
  const signe = m[1] === '+' ? 1 : -1;
  return signe * (Number(m[2]) * 60 + Number(m[3] ?? 0)) * 60000;
}

// Instant correspondant à une heure murale (convergence ; les heures
// inexistantes ou doublées sont résolues vers le premier instant valide).
function instantMur(fuseau: string, y: number, mo: number, j: number, h: number, mi: number): number {
  const utc = Date.UTC(y, mo - 1, j, h, mi);
  let t = utc - decalage(utc, fuseau);
  t = utc - decalage(t, fuseau);
  return t;
}

function chaineMur(m: Mur): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${m.annee}-${p(m.mois)}-${p(m.jour)}T${p(m.heure)}:${p(m.minute)}:${p(m.seconde)}`;
}

// Règle de crontab(5) : si l'un des deux champs de jour est restreint, la
// date concorde quand l'un OU l'autre correspond ; si les deux sont « * »,
// tous les jours concordent.
function jourConcorde(jour: ChampAnalyse, semaine: ChampAnalyse, dm: Mur): boolean {
  if (!jour.restreint && !semaine.restreint) return true;
  const okJour = jour.restreint && jour.matche(dm.jour);
  const okSemaine = semaine.restreint && semaine.matche(dm.jourSemaine);
  return okJour || okSemaine;
}

// --- Noms français des jours et des mois. ---

const JOURS_FR = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
const MOIS_FR = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];

function listeFrancaise(items: string[], conj = 'et'): string {
  if (items.length === 0) return '';
  if (items.length === 1) return items[0];
  return `${items.slice(0, -1).join(', ')} ${conj} ${items[items.length - 1]}`;
}

function consecutive(valeurs: number[]): boolean {
  for (let i = 1; i < valeurs.length; i++) if (valeurs[i] !== valeurs[i - 1] + 1) return false;
  return true;
}

function rendreJourSemaine(valeurs: number[]): string {
  const noms = valeurs.map((v) => JOURS_FR[v]);
  if (valeurs.length === 7) return 'chaque jour';
  if (valeurs.length === 1) return `le ${noms[0]}`;
  if (consecutive(valeurs)) return `du ${noms[0]} au ${noms[noms.length - 1]}`;
  return listeFrancaise(noms.map((n) => `le ${n}`));
}

function ordinal(n: number): string {
  return n === 1 ? '1er' : String(n);
}

function rendreJourMois(valeurs: number[]): string {
  if (valeurs.length === 1) return `le ${ordinal(valeurs[0])} du mois`;
  if (consecutive(valeurs)) return `du ${ordinal(valeurs[0])} au ${ordinal(valeurs[valeurs.length - 1])} du mois`;
  return `les ${listeFrancaise(valeurs.map(ordinal))} du mois`;
}

function explicationChamp(nom: NomChamp, champ: ChampAnalyse): string {
  const v = champ.noms.map(Number);
  if (!champ.restreint) return 'Toutes les valeurs';
  if (nom === 'semaine') return rendreJourSemaine(v);
  if (nom === 'mois') return listeFrancaise(v.map((m) => MOIS_FR[m - 1]));
  if (nom === 'jour') return rendreJourMois(v);
  return v.join(', ');
}

// Espace insécable (U+00A0) dans « 8 h » et « 8 h 30 » : sur iPhone, une
// espace normale laisse « 18 / h. » se couper en fin de ligne. Le bouton
// « Copier la phrase » normalise ces espaces en espaces normales (voir
// src/ui/client.ts, brancherCopie).
const NBSP = '\u00A0';

function fmtHeure(h: number): string {
  return `${h}${NBSP}h`;
}

function fmtHeureMinute(h: number, m: number): string {
  return `${h}${NBSP}h${NBSP}${String(m).padStart(2, '0')}`;
}

// Heure avec minute, mais « 8 h » tout court quand la minute est 0 (l'heure
// pile n'a pas besoin de « 00 »).
function fmtHeureMinuteSi(h: number, m: number): string {
  return m === 0 ? fmtHeure(h) : fmtHeureMinute(h, m);
}

function phraseHeure(minutes: ChampAnalyse, heures: ChampAnalyse): string {
  const mn = minutes.noms.map(Number);
  const hh = heures.noms.map(Number);
  const mTous = !minutes.restreint;
  const hTous = !heures.restreint;
  const pas = minutes.pas;
  // « toutes les N minutes » : champ minute = */N (part de 0, couvre 0..59).
  // N doit diviser 60, sinon la dernière exécution (ex. 56 pour */7) est suivie
  // d'un trou avant le retour à 0 : on énumère alors les minutes plus bas.
  const pasComplet = pas !== null && mn[0] === 0 && 60 % pas === 0 && mn.length === 60 / pas;

  if (mTous && hTous) return 'chaque minute';

  // Minutes régulières qui défilent (« toutes les N minutes »).
  if (pasComplet) {
    if (hTous) return `toutes les ${pas} minutes`;
    if (hh.length === 1) return `toutes les ${pas} minutes à ${fmtHeure(hh[0])}`;
    if (consecutive(hh)) {
      // Dernière exécution réelle dans la plage d'heures (ex. 18 h 50).
      return `toutes les ${pas} minutes, de ${fmtHeure(hh[0])} à ${fmtHeureMinute(hh[hh.length - 1], mn[mn.length - 1])}`;
    }
    return `toutes les ${pas} minutes à ${listeFrancaise(hh.map(fmtHeure))}`;
  }

  // Minutes libres (« * ») : chaque minute des heures visées.
  if (mTous) {
    if (hh.length === 1) return `chaque minute à ${fmtHeure(hh[0])}`;
    if (consecutive(hh)) return `chaque minute de ${fmtHeure(hh[0])} à ${fmtHeure(hh[hh.length - 1])}`;
    return `chaque minute à ${listeFrancaise(hh.map(fmtHeure))}`;
  }

  // Heures régulières (« toutes les N heures ») : champ heure = */N. N doit
  // diviser 24, sinon (ex. */5) la dernière exécution (20 h) précède 0 h et on
  // énumère les heures plus bas au lieu de prétendre un pas régulier.
  const pasHeures = heures.pas;
  const heuresRegulieres = pasHeures !== null && hh[0] === 0 && 24 % pasHeures === 0 && hh.length === 24 / pasHeures;
  if (heuresRegulieres) {
    if (mn.length === 1) {
      const m = mn[0];
      if (m === 0) return `toutes les ${pasHeures} heures`;
      return `toutes les ${pasHeures} heures, à la minute ${m}`;
    }
    return `toutes les ${pasHeures} heures, aux minutes ${listeFrancaise(mn.map(String))}`;
  }

  // Une seule minute.
  if (mn.length === 1) {
    const m = mn[0];
    if (m === 0) {
      if (hTous) return 'chaque heure';
      if (hh.length === 1) return hh[0] === 0 ? 'à minuit' : hh[0] === 12 ? 'à midi' : `à ${fmtHeure(hh[0])}`;
      if (consecutive(hh)) return `chaque heure, de ${fmtHeure(hh[0])} à ${fmtHeure(hh[hh.length - 1])}`;
      return `à ${listeFrancaise(hh.map(fmtHeure))}`;
    }
    if (hTous) return `à la minute ${m} de chaque heure`;
    if (hh.length === 1) return `à ${fmtHeureMinute(hh[0], m)}`;
    if (consecutive(hh)) return `chaque heure, de ${fmtHeureMinute(hh[0], m)} à ${fmtHeureMinute(hh[hh.length - 1], m)}`;
    // Jusqu'à quatre horaires : on donne chaque heure précise ; au-delà, on
    // regroupe par minute pour rester lisible.
    if (hh.length <= 4) return `à ${listeFrancaise(hh.map((h) => fmtHeureMinute(h, m)))}`;
    return `à la minute ${m}, à ${listeFrancaise(hh.map(fmtHeure))}`;
  }

  // Plusieurs minutes.
  const minutesTexte = `aux minutes ${listeFrancaise(mn.map(String))}`;
  if (hTous) return `${minutesTexte} de chaque heure`;
  if (hh.length === 1) {
    if (consecutive(mn)) return `de ${fmtHeureMinute(hh[0], mn[0])} à ${fmtHeureMinute(hh[0], mn[mn.length - 1])}`;
    return `à ${listeFrancaise(mn.map((m) => fmtHeureMinute(hh[0], m)))}`;
  }
  if (consecutive(hh)) return `${minutesTexte} de chaque heure, de ${fmtHeureMinuteSi(hh[0], mn[0])} à ${fmtHeureMinuteSi(hh[hh.length - 1], mn[mn.length - 1])}`;
  return `${minutesTexte} de chaque heure, à ${listeFrancaise(hh.map(fmtHeure))}`;
}

function phrase(m: ChampAnalyse, h: ChampAnalyse, j: ChampAnalyse, mo: ChampAnalyse, s: ChampAnalyse): string {
  const heure = phraseHeure(m, h);
  const mois = mo.restreint ? ` en ${explicationChamp('mois', mo)}` : '';

  let jours: string;
  if (j.restreint && s.restreint) {
    const sem = rendreJourSemaine(s.noms.map(Number)).replace(/^le /, 'chaque ');
    const jm = rendreJourMois(j.noms.map(Number)).replace(/^le /, 'chaque ');
    jours = `${sem} et ${jm}`;
  } else if (s.restreint) {
    jours = rendreJourSemaine(s.noms.map(Number));
  } else if (j.restreint) {
    jours = rendreJourMois(j.noms.map(Number));
  } else {
    jours = 'chaque jour';
  }

  if (heure === 'chaque minute') {
    const base = jours === 'chaque jour' ? 'Chaque minute' : `${jours}, chaque minute`;
    return base.charAt(0).toUpperCase() + base.slice(1) + '.';
  }

  const sep = /^(toutes les|chaque|de )/.test(heure) ? ', ' : ' ';
  const corps = `${jours}${sep}${heure}`;
  return corps.charAt(0).toUpperCase() + corps.slice(1) + mois + '.';
}

// Scan fin du jour de changement d'heure : trouve l'heure sautée (printemps)
// ou doublée (automne) et signale si l'expression cron la vise.
function scannerJourTransition(
  dm: Mur,
  heure: ChampAnalyse,
  minute: ChampAnalyse,
  fuseau: string,
  alertes: AnalyseCron['alertes'],
): void {
  const decalages: number[] = [];
  for (let h = 0; h <= 23; h++) {
    decalages.push(decalage(instantMur(fuseau, dm.annee, dm.mois, dm.jour, h, 0), fuseau));
  }
  const label = `${dm.jour} ${MOIS_FR[dm.mois - 1]} ${dm.annee}`;
  const minuteLibelle = String(minute.noms[0]).padStart(2, '0');
  for (let h = 0; h < 23; h++) {
    if (decalages[h + 1] > decalages[h]) {
      const sautee = h + 1;
      if (heure.matche(sautee)) {
        alertes.push({
          niveau: 'attention',
          message: `Le ${label}, ${String(sautee).padStart(2, '0')}:${minuteLibelle} tombe dans l’heure sautée au passage à l’heure d’été. La tâche ne démarrera pas à cette heure-là.`,
        });
      }
    } else if (decalages[h + 1] < decalages[h]) {
      const doublee = h;
      if (heure.matche(doublee)) {
        alertes.push({
          niveau: 'attention',
          message: `Le ${label}, il sera deux fois ${String(doublee).padStart(2, '0')}:${minuteLibelle} à cause du passage à l’heure d’hiver.`,
        });
      }
    }
  }
}

// --- Analyse complète. ---

export function analyserCron(expression: string, maintenant: Date, fuseau: string): ResultatAnalyse {
  const brut = expression.trim();
  if (brut === '') {
    return { ok: false, erreur: 'Expression Unix manquante. Essaie « 30 8 * * 1-5 ».' };
  }
  const champs = brut.split(/\s+/);
  if (champs.length === 6 || champs.length === 7) {
    return { ok: false, erreur: 'Format Quartz non pris en charge. Garde les cinq champs Unix, sans secondes ni année.' };
  }
  if (champs.length !== 5) {
    return { ok: false, erreur: 'Expression Unix : vérifie les cinq champs dans cet ordre : minute, heure, jour du mois, mois, jour de la semaine.' };
  }
  let minute: ChampAnalyse, heure: ChampAnalyse, jour: ChampAnalyse, mois: ChampAnalyse, semaine: ChampAnalyse;
  try {
    [minute, heure, jour, mois, semaine] = [
      analyserChamp(champs[0], 'minute'),
      analyserChamp(champs[1], 'heure'),
      analyserChamp(champs[2], 'jour'),
      analyserChamp(champs[3], 'mois'),
      analyserChamp(champs[4], 'semaine'),
    ];
  } catch (e) {
    if (e instanceof ErreurCron) return { ok: false, erreur: `Expression Unix : ${e.message}` };
    throw e;
  }

  const alertes: AnalyseCron['alertes'] = [];
  if (jour.restreint && semaine.restreint) {
    alertes.push({
      niveau: 'attention',
      message:
        "Tu as précisé le jour du mois et le jour de la semaine. Cron lance la tâche si l’un ou l’autre correspond.",
    });
  }

  const executions: AnalyseCron['executions'] = [];
  const limite = 400 * 24 * 60 * 60 * 1000; // au plus 400 jours
  const debutMur = mur(maintenant, fuseau);
  const debutJour = Date.UTC(debutMur.annee, debutMur.mois - 1, debutMur.jour);
  let compteur = 0;

  // Jour par jour, puis heure puis minute : candidates exactes.
  for (let jourOffset = 0; jourOffset < 400 && compteur < 5; jourOffset++) {
    const d = new Date(debutJour + jourOffset * 86400000);
    const dm = mur(d, fuseau);
    if (!mois.matche(dm.mois)) continue;
    if (!jourConcorde(jour, semaine, dm)) continue;
    for (const hh of heure.noms.map(Number)) {
      for (const mm of minute.noms.map(Number)) {
        const t = instantMur(fuseau, dm.annee, dm.mois, dm.jour, hh, mm);
        if (t <= maintenant.getTime()) continue;
        const w = mur(new Date(t), fuseau);
        // L'heure murale demandée doit exister telle quelle.
        if (w.heure !== hh || w.minute !== mm) continue;
        executions.push({ instant: new Date(t), mur: chaineMur(w) });
        compteur += 1;
        if (compteur >= 5) break;
      }
      if (compteur >= 5) break;
    }
  }

  // Alerte de changement d'heure (heure sautée ou doublée) dans l'année.
  // Le fuseau a-t-il un changement d'heure ? Sinon, aucun scan nécessaire.
  const decJanv = decalage(instantMur(fuseau, 2026, 1, 15, 12, 0), fuseau);
  const decJuil = decalage(instantMur(fuseau, 2026, 7, 15, 12, 0), fuseau);
  if (decJanv !== decJuil) {
    let decalageMidiPrecedent: number | null = null;
    for (let jourOffset = 0; jourOffset < 366; jourOffset++) {
      const d = new Date(debutJour + jourOffset * 86400000);
      const dm = mur(d, fuseau);
      const offMidi = decalage(instantMur(fuseau, dm.annee, dm.mois, dm.jour, 12, 0), fuseau);
      if (decalageMidiPrecedent !== null && offMidi !== decalageMidiPrecedent) {
        // Jour de changement : scan fin pour trouver l'heure sautée ou doublée.
        if (mois.matche(dm.mois) && jourConcorde(jour, semaine, dm)) {
          scannerJourTransition(dm, heure, minute, fuseau, alertes);
        }
      }
      decalageMidiPrecedent = offMidi;
    }
  }

  return {
    ok: true,
    analyse: {
      phrase: phrase(minute, heure, jour, mois, semaine),
      champs: [
        { nom: 'Minute', valeur: champs[0], explication: explicationChamp('minute', minute) },
        { nom: 'Heure', valeur: champs[1], explication: explicationChamp('heure', heure) },
        { nom: 'Jour du mois', valeur: champs[2], explication: explicationChamp('jour', jour) },
        { nom: 'Mois', valeur: champs[3], explication: explicationChamp('mois', mois) },
        { nom: 'Jour de la semaine', valeur: champs[4], explication: explicationChamp('semaine', semaine) },
      ],
      executions: executions.slice(0, 5),
      alertes,
    },
  };
}

export function formaterExecution(instant: Date, fuseau: string): { date: string; heure: string } {
  const dateFmt = new Intl.DateTimeFormat('fr-FR', {
    timeZone: fuseau, weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  });
  const heureFmt = new Intl.DateTimeFormat('fr-FR', {
    timeZone: fuseau, hour: '2-digit', minute: '2-digit', hour12: false,
  });
  // WebKit (iOS) insère parfois U+202F (espace fine insécable) dans les dates
  // et heures françaises. JetBrains Mono ne la contient pas ; on la remplace
  // par U+00A0 (insécable, présente dans toutes les polices du site).
  const normaliser = (s: string) => s.replace(/\u202F/g, '\u00A0');
  return { date: normaliser(dateFmt.format(instant)), heure: normaliser(heureFmt.format(instant)) };
}
