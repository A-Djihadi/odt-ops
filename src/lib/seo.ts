// Construction des données structurées et des métadonnées (ADR-0012).
import { SITE_NAME, SITE_URL } from '../config.ts';
import type { Outil } from './types.ts';
import { sansAccentsGraves } from './fiche.ts';
import type { Fiche } from './fiche.ts';

export function titrePage(outil: Outil): string {
  return `${outil.titreSeo ?? outil.titre} · ${SITE_NAME}`;
}

export function jsonLdOutil(outil: Outil, fiche: Fiche, url: string): object {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': ['SoftwareApplication', 'WebApplication'],
        name: outil.titre,
        description: outil.resume,
        applicationCategory: 'DeveloperApplication',
        operatingSystem: 'Web',
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'EUR' },
        url,
        inLanguage: 'fr',
        author: { '@type': 'Person', name: 'Djihadi Ahamdy' },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Outils', item: `${SITE_URL}/` },
          { '@type': 'ListItem', position: 2, name: outil.titre, item: url },
        ],
      },
      {
        '@type': 'FAQPage',
        mainEntity: fiche.faq.map((q) => ({
          '@type': 'Question',
          name: q.question,
          acceptedAnswer: { '@type': 'Answer', text: sansAccentsGraves(q.reponse) },
        })),
      },
    ],
  };
}

export function jsonLdConstructeur(nom: string, description: string, fiche: Fiche, url: string): object {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': ['SoftwareApplication', 'WebApplication'],
        name: nom,
        description,
        applicationCategory: 'DeveloperApplication',
        operatingSystem: 'Web',
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'EUR' },
        url,
        inLanguage: 'fr',
        author: { '@type': 'Person', name: 'Djihadi Ahamdy' },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Outils', item: `${SITE_URL}/` },
          { '@type': 'ListItem', position: 2, name: nom, item: url },
        ],
      },
      {
        '@type': 'FAQPage',
        mainEntity: fiche.faq.map((q) => ({
          '@type': 'Question',
          name: q.question,
          acceptedAnswer: { '@type': 'Answer', text: sansAccentsGraves(q.reponse) },
        })),
      },
    ],
  };
}

export function jsonLdAccueil(): object {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        name: SITE_NAME,
        url: `${SITE_URL}/`,
        inLanguage: 'fr',
        author: { '@type': 'Person', name: 'Djihadi Ahamdy' },
      },
      { '@type': 'Person', name: 'Djihadi Ahamdy', url: `${SITE_URL}/` },
    ],
  };
}
