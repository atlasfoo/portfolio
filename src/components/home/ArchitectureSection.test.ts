import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { expect, test } from 'vitest';
import { loadHomepageContent } from '../../lib/content/home';
import ArchitectureSection from './ArchitectureSection.astro';

test('renders the architecture section heading and lede in both languages', async () => {
  const { sections } = await loadHomepageContent();
  const container = await AstroContainer.create();
  const result = await container.renderToString(ArchitectureSection);

  expect(result).toContain(sections.architecture.tag.en);
  expect(result).toContain(sections.architecture.tag.es);

  expect(result).toContain(sections.architecture.title.en);
  expect(result).toContain(sections.architecture.title.es);

  expect(sections.architecture.lead).toBeDefined();
  expect(result).toContain(sections.architecture.lead?.en ?? '');
  expect(result).toContain(sections.architecture.lead?.es ?? '');

  // Bilingual show/hide convention: both language variants render inline,
  // tagged for CSS to show/hide based on <html data-lang>.
  expect(result).toContain('data-lang-content="en"');
  expect(result).toContain('data-lang-content="es"');
});

test('no longer renders the hover/tap hint in the section header (it moved into the diagram detail panel)', async () => {
  const { sections } = await loadHomepageContent();
  const container = await AstroContainer.create();
  const result = await container.renderToString(ArchitectureSection);

  const header = result.split('<div class="mt-4 md:mt-8">')[0];
  expect(sections.architecture.hint).toBeDefined();
  expect(header).not.toContain(sections.architecture.hint?.en ?? '');
  expect(header).not.toContain(sections.architecture.hint?.es ?? '');
});

test('mounts ArchitectureDiagram as a client:visible island', async () => {
  const container = await AstroContainer.create();
  const result = await container.renderToString(ArchitectureSection);

  expect(result).toContain('astro-island');
  expect(result).toMatch(/component-url="[^"]*ArchitectureDiagram[^"]*"/);
  expect(result).toMatch(/client="visible"/);
});

test('renders the title in the shared serif section-title treatment', async () => {
  const container = await AstroContainer.create();
  const result = await container.renderToString(ArchitectureSection);

  expect(result).toMatch(/<h2[^>]*font-serif[^>]*>/);
  expect(result).not.toMatch(/<h2[^>]*font-sans[^>]*>/);
});

test('wraps the diagram in a responsive md: breakpoint so it stacks below the lede on narrow viewports', async () => {
  const container = await AstroContainer.create();
  const result = await container.renderToString(ArchitectureSection);

  expect(result).toMatch(/class="[^"]*\bmd:[a-zA-Z0-9_-]+[^"]*"/);
});
