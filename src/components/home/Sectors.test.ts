import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { expect, test } from 'vitest';
import { loadHomepageContent } from '../../lib/content/home';
import Sectors from './Sectors.astro';

test('renders both language variants of all configured sector titles', async () => {
  const { sectors } = await loadHomepageContent();
  const container = await AstroContainer.create();
  const result = await container.renderToString(Sectors);

  for (const sector of sectors) {
    expect(result).toContain(sector.title.en);
    expect(result).toContain(sector.title.es);
  }

  // Bilingual show/hide convention: both language variants render inline,
  // tagged for CSS to show/hide based on <html data-lang>.
  expect(result).toContain('data-lang-content="en"');
  expect(result).toContain('data-lang-content="es"');
});

test('renders sector description text in both languages', async () => {
  const { sectors } = await loadHomepageContent();
  const container = await AstroContainer.create();
  const result = await container.renderToString(Sectors);

  for (const sector of sectors) {
    expect(result).toContain(sector.description.en);
    expect(result).toContain(sector.description.es);
  }
});

test('renders a rounded-square marker for each configured sector entry', async () => {
  const { sectors } = await loadHomepageContent();
  const container = await AstroContainer.create();
  const result = await container.renderToString(Sectors);

  const markerMatches = result.match(/rounded-\[3px\] bg-primary/g) ?? [];
  expect(markerMatches.length).toBeGreaterThanOrEqual(sectors.length);
});

test('renders the section eyebrow, title and lead from content collections', async () => {
  const { sections } = await loadHomepageContent();
  const container = await AstroContainer.create();
  const result = await container.renderToString(Sectors);

  expect(result).toContain(sections.sectors.tag.en);
  expect(result).toContain(sections.sectors.title.en);
  expect(result).toContain(sections.sectors.title.es);
  expect(sections.sectors.lead).toBeDefined();
  expect(result).toContain(sections.sectors.lead?.en ?? '');
  expect(result).toContain(sections.sectors.lead?.es ?? '');
});

test('renders the title in the shared serif section-title treatment', async () => {
  const container = await AstroContainer.create();
  const result = await container.renderToString(Sectors);

  expect(result).toMatch(/<h2[^>]*font-serif[^>]*>/);
  expect(result).not.toMatch(/<h2[^>]*font-sans[^>]*>/);
});

test('renders each sector entry as its own individually-bordered card, not a fused hairline-divider block', async () => {
  const { sectors } = await loadHomepageContent();
  const container = await AstroContainer.create();
  const result = await container.renderToString(Sectors);

  const cardMatches = result.match(/rounded-\[13px\] border/g) ?? [];
  expect(cardMatches.length).toBeGreaterThanOrEqual(sectors.length);
});

test("lays out entries in the mock's auto-fill 4-column grid", async () => {
  const container = await AstroContainer.create();
  const result = await container.renderToString(Sectors);

  expect(result).toMatch(
    /grid-cols-\[repeat\(auto-fill,minmax\(255px,1fr\)\)\]/,
  );
});

test('marker is a rounded square, not a circle; description drops the mono font', async () => {
  const container = await AstroContainer.create();
  const result = await container.renderToString(Sectors);

  expect(result).toMatch(/rounded-\[3px\][^"]*bg-primary/);
  expect(result).not.toMatch(/font-mono[^"]*text-muted[^"]*text-sm/);
});

test('cards carry a hover border/background transition', async () => {
  const container = await AstroContainer.create();
  const result = await container.renderToString(Sectors);

  expect(result).toMatch(/transition-\[border-color,background-color\]/);
});
