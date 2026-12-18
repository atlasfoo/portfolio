import { readdirSync, readFileSync } from 'node:fs';
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { expect, test, vi } from 'vitest';

vi.mock('astro:assets', () => ({
  Font: () => null,
}));

import { loadHomepageContent } from '../lib/content/home';
import { PAGE_CONTAINER_CLASS } from '../lib/home/layout';
import Index from './index.astro';

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

test('renders every homepage section in order', async () => {
  const {
    nav,
    hero,
    sections,
    capabilities,
    stackGroups,
    sectors,
    methodology,
    certifications,
    footer,
  } = await loadHomepageContent();
  const container = await AstroContainer.create();
  const result = await container.renderToString(Index);

  const markers: Array<[string, string]> = [
    ['Nav', nav.brand],
    ['Hero', hero.title.en],
    ['ArchitectureSection', sections.architecture.title.en],
    ['Capabilities', capabilities[0].title.en],
    ['Stack', stackGroups[0].label.en],
    ['Sectors', sectors[0].title.en],
    ['Projects', sections.projects.title.en],
    ['Methodology', methodology.title.en],
    ['CertContact', certifications[0].name],
    ['Footer', footer.name],
  ];

  let previousIndex = -1;
  // The wordmark is `atlas` + `foo`, so the brand string is not contiguous in the HTML.
  const text = result.replace(/<[^>]+>/g, '');
  for (const [name, marker] of markers) {
    // Search forward from the last match, not from position 0 — some
    // markers collide (e.g. `nav.links[3].label.en` and
    // `sections.projects.title.en` are both literally "Projects"), so an
    // unanchored `indexOf` would keep finding the same earlier occurrence
    // (inside Nav's own link text) for every later section too.
    const index = text.indexOf(marker, previousIndex + 1);
    expect(
      index,
      `expected ${name} marker "${marker}" to appear after the previous section`,
    ).toBeGreaterThan(previousIndex);
    previousIndex = index;
  }
});

test('every Nav anchor href has a matching in-page id exactly once', async () => {
  const { nav } = await loadHomepageContent();
  const container = await AstroContainer.create();
  const result = await container.renderToString(Index);

  for (const link of nav.links) {
    expect(result).toContain(`href="${link.href}"`);

    const idAttr = `id="${link.id}"`;
    const occurrences = result.split(idAttr).length - 1;
    expect(occurrences, `expected exactly one "${idAttr}" in the page`).toBe(1);
  }
});

test('does not expose any /blog link in Nav or any blog page route under src/pages', async () => {
  const container = await AstroContainer.create();
  const result = await container.renderToString(Index);

  const navMatch = result.match(/<nav[\s\S]*?<\/nav>/)?.[0] ?? '';
  expect(navMatch).not.toMatch(/href="[^"]*\/blog\b/i);
  expect(navMatch).not.toContain('Blog');
  expect(navMatch).not.toContain('blog.html');

  const pageEntries = readdirSync(new URL('./', import.meta.url));
  expect(pageEntries.some((entry) => /^blog(?:\.|$)/i.test(entry))).toBe(false);
});

test('insets every top-level section in the shared page container', async () => {
  const container = await AstroContainer.create();
  const result = await container.renderToString(Index);

  // One container wrapper per top-level <section> (Hero, ArchitectureSection,
  // Capabilities, Stack, Sectors, Projects, Methodology, CertContact) — Nav's
  // own use of the same class is covered by Nav.test.ts.
  const occurrences = result.split(PAGE_CONTAINER_CLASS).length - 1;
  expect(occurrences).toBeGreaterThanOrEqual(8);
});

test('nav and favicon SVG show the atlasfoo isologo and wordmark, not jerry.mejia or the square dot', async () => {
  const container = await AstroContainer.create();
  const result = await container.renderToString(Index);

  const navMatch = result.match(/<nav[\s\S]*?<\/nav>/)?.[0] ?? '';

  // Nav brand shows atlasfoo and not jerry.mejia. Tags split atlas and foo.
  expect(navMatch.replace(/<[^>]+>/g, '')).toContain('atlasfoo');
  expect(navMatch).not.toContain('jerry.mejia');

  // Nav does not render the square dot
  expect(navMatch).not.toMatch(/<span[^>]*rounded-\[3px\][^>]*bg-primary/);
  expect(navMatch).not.toMatch(/<span[^>]*bg-primary[^>]*>\s*<\/span>/);

  // Favicon is linked and its SVG file contains the atlasfoo mark without invalid XML comments
  expect(result).toContain('href="/favicon.svg"');
  const faviconSvg = readFileSync(
    new URL('../../public/favicon.svg', import.meta.url),
    'utf-8',
  );
  expect(faviconSvg).toContain('atlasfoo');
  const xmlComments = faviconSvg.match(/<!--([\s\S]*?)-->/g) ?? [];
  for (const comment of xmlComments) {
    const inner = comment.slice(4, -3);
    expect(inner).not.toContain('--');
  }
});

test('wordmark text atlasfoo remains visible on the page if the nav SVG is absent', async () => {
  const container = await AstroContainer.create();
  const result = await container.renderToString(Index);

  const navMatch = result.match(/<nav[\s\S]*?<\/nav>/)?.[0] ?? '';
  const withoutSvg = navMatch.replace(/<svg[\s\S]*?<\/svg>/gi, '');
  expect(withoutSvg.replace(/<[^>]+>/g, '')).toContain('atlasfoo');
});

test('home head uses the design SEO title and description from content collections', async () => {
  const { seo } = await loadHomepageContent();
  const container = await AstroContainer.create();
  const result = await container.renderToString(Index);

  expect(result).toContain(`<title>${escapeHtml(seo.title)}</title>`);
  expect(result).toContain(
    `<meta name="description" content="${escapeHtml(seo.description)}">`,
  );
});

test('homepage renders the certification slider with published certifications only', async () => {
  const { certifications } = await loadHomepageContent();
  const container = await AstroContainer.create();
  const result = await container.renderToString(Index);

  const expectedPosition = `01 / ${String(certifications.length).padStart(2, '0')}`;
  expect(result).toContain(expectedPosition);

  for (const cert of certifications) {
    expect(result).toContain(cert.name);
  }
  expect(result).not.toContain('Scrum Foundation Professional Certification');
});
