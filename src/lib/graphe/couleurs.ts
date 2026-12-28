// Couleurs claires du thème Relais, lues depuis tokens.json (source unique).
// Utilisées pour les attributs du SVG exporté ; le CSS de la page peut les
// surcharger en mode sombre.
import jetons from '../../../design/relais/tokens.json';

export const claires = {
  bg: jetons.light.bg,
  panel: jetons.light.panel,
  tint: jetons.light.tint,
  line: jetons.light.line,
  text: jetons.light.text,
  muted: jetons.light.muted,
  accent: jetons.light.accent,
  danger: jetons.light.danger,
  warning: jetons.light.warning,
};

// Police des textes du SVG exporté (repli sans empattement hors du site).
export const police = jetons.base.ui;
