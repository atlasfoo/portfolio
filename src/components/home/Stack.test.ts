import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { expect, test } from 'vitest';
import { loadHomepageContent } from '../../lib/content/home';
import Stack from './Stack.astro';

test('renders both language variants of stack group labels', async () => {
  const { stackGroups } = await loadHomepageContent();
  const container = await AstroContainer.create();
  const result = await container.renderToString(Stack);

  for (const group of stackGroups) {
    expect(result).toContain(group.label.en);
    expect(result).toContain(group.label.es);
  }

  // Bilingual show/hide convention: both language variants render inline,
  // tagged for CSS to show/hide based on <html data-lang>.
  expect(result).toContain('data-lang-content="en"');
  expect(result).toContain('data-lang-content="es"');
});

test('renders tool item names from stack groups', async () => {
  const { stackGroups } = await loadHomepageContent();
  const container = await AstroContainer.create();
  const result = await container.renderToString(Stack);

  for (const group of stackGroups) {
    expect(result).toContain(group.items[0]);
  }
});

test('reuses the Chip component for tool items', async () => {
  const container = await AstroContainer.create();
  const result = await container.renderToString(Stack);

  // Chip's own classes — evidence the items aren't hand-rolled markup.
  expect(result).toContain('rounded-lg');
  expect(result).toContain('bg-panel');
});

test('renders the section eyebrow and title from content collections', async () => {
  const { sections } = await loadHomepageContent();
  const container = await AstroContainer.create();
  const result = await container.renderToString(Stack);

  expect(result).toContain(sections.stack.tag.en);
  expect(result).toContain(sections.stack.title.en);
  expect(result).toContain(sections.stack.title.es);
});

test('renders the title in the shared serif section-title treatment', async () => {
  const container = await AstroContainer.create();
  const result = await container.renderToString(Stack);

  expect(result).toMatch(/<h2[^>]*font-serif[^>]*>/);
  expect(result).not.toMatch(/<h2[^>]*font-sans[^>]*>/);
});

test("lays out the stack groups in the mock's auto-fit 4-column grid", async () => {
  const container = await AstroContainer.create();
  const result = await container.renderToString(Stack);

  expect(result).toMatch(
    /grid-cols-\[repeat\(auto-fit,minmax\(210px,1fr\)\)\]/,
  );
});

test('each group carries a left border and indent, with a mono uppercase label', async () => {
  const container = await AstroContainer.create();
  const result = await container.renderToString(Stack);

  expect(result).toMatch(/border-l[^"]*pl-\[18px\]/);
  expect(result).toMatch(
    /class="[^"]*font-mono[^"]*text-\[11px\][^"]*uppercase[^"]*tracking-\[0\.05em\][^"]*"/,
  );
});
