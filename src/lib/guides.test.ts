import { describe, expect, it } from 'vitest';
import { guidePublie } from './guides.ts';

describe('guides publiés', () => {
  it('le guide ingress n’existe pas encore : aucun lien', () => {
    expect(guidePublie('k3d/ingress')).toBe(false);
  });

  it('un guide présent dans src/guides est reconnu', () => {
    expect(guidePublie('k3d/ingress', { '../guides/k3d/ingress.fr.md': '# Ingress' })).toBe(true);
  });
});
