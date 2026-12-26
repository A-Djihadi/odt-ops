import { SITE_URL } from '../config.ts';
import { outils, urlOutil } from '../outils/index.ts';

const PAGES_FIXES = ['/github-actions/', '/gitlab-ci/', '/azure-pipelines/', '/jenkins/', '/jenkins-shared-library/'];

export function GET() {
  const urls = [`${SITE_URL}/`, ...outils.map((o) => `${SITE_URL}${urlOutil(o.slug)}`), ...PAGES_FIXES.map((p) => `${SITE_URL}${p}`)];
  const corps = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
    .map((u) => `  <url><loc>${u}</loc></url>`)
    .join('\n')}\n</urlset>\n`;
  return new Response(corps, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8' },
  });
}
