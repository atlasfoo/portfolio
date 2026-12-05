import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { expect, test } from 'vitest';
import { loadHomepageContent } from '../../lib/content/home';
import Capabilities from './Capabilities.astro';

test('renders all capability numbers from content collections as eyebrows', async () => {
  const { capabilities } = await loadHomepageContent();
  const container = await AstroContainer.create();
  const result = await container.renderToString(Capabilities);

  for (const capability of capabilities) {
    expect(result).toContain(capability.number);
  }
});

test('renders both language variants of every capability title', async () => {
  const { capabilities } = await loadHomepageContent();
  const container = await AstroContainer.create();
  const result = await container.renderToString(Capabilities);

  for (const capability of capabilities) {
    expect(result).toContain(capability.title.en);
    expect(result).toContain(capability.title.es);
  }

  // Bilingual show/hide convention: both language variants render inline,
  // tagged for CSS to show/hide based on <html data-lang>.
  expect(result).toContain('data-lang-content="en"');
  expect(result).toContain('data-lang-content="es"');
});

test('renders capability description text in both languages', async () => {
  const { capabilities } = await loadHomepageContent();
  const container = await AstroContainer.create();
  const result = await container.renderToString(Capabilities);

  const [firstCapability] = capabilities;
  expect(result).toContain(firstCapability.description.en);
  expect(result).toContain(firstCapability.description.es);
});

test('reuses the Card component for each entry', async () => {
  const container = await AstroContainer.create();
  const result = await container.renderToString(Capabilities);

  // Card's own wrapper class — evidence the cards aren't hand-rolled markup.
  expect(result).toContain('rounded-[14px]');
});

test("each card carries the mock's hover lift/border/background treatment", async () => {
  const container = await AstroContainer.create();
  const result = await container.renderToString(Capabilities);

  expect(result).toMatch(/hover:-translate-y-1/);
  expect(result).toMatch(/rounded-\[14px\]/);
});

test('renders the title in the shared serif section-title treatment', async () => {
  const container = await AstroContainer.create();
  const result = await container.renderToString(Capabilities);

  expect(result).toMatch(/<h2[^>]*font-serif[^>]*>/);
  expect(result).not.toMatch(/<h2[^>]*font-sans[^>]*>/);
});

test('renders the section eyebrow and title from content collections', async () => {
  const { sections } = await loadHomepageContent();
  const container = await AstroContainer.create();
  const result = await container.renderToString(Capabilities);

  expect(result).toContain(sections.capabilities.tag.en);
  expect(result).toContain(sections.capabilities.tag.es);
  expect(result).toContain(sections.capabilities.title.en);
  expect(result).toContain(sections.capabilities.title.es);
});
