import { existsSync, readFileSync } from 'node:fs';
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { describe, expect, test } from 'vitest';
import Layout from './Layout.astro';

async function render(props: { title: string; description?: string }) {
  const container = await AstroContainer.create();
  return container.renderToString(Layout, {
    props,
    slots: { default: '<p>page content</p>' },
  });
}

describe('Layout', () => {
  test('renders the title prop', async () => {
    const result = await render({ title: 'Jerry Mejía' });
    expect(result).toContain('<title>Jerry Mejía</title>');
  });

  test('renders the description prop as a meta tag', async () => {
    const result = await render({
      title: 'Jerry Mejía',
      description: 'Portfolio and design system.',
    });
    expect(result).toContain(
      '<meta name="description" content="Portfolio and design system.">',
    );
  });

  test('stamps data-theme on <html> before paint via an inline script', async () => {
    const result = await render({ title: 'Jerry Mejía' });
    expect(result).toMatch(/<html[^>]*data-theme="dark"/);
    expect(result).toContain('<script>(function(){');
    expect(result).toContain(
      "document.documentElement.setAttribute('data-theme'",
    );
  });

  test('stamps data-lang on <html> before paint via an inline script', async () => {
    const result = await render({ title: 'Jerry Mejía' });
    expect(result).toMatch(/<html[^>]*data-lang="en"/);
    expect(result).toContain(
      "document.documentElement.setAttribute('data-lang'",
    );
  });

  test('renders the background glow layer', async () => {
    const result = await render({ title: 'Jerry Mejía' });
    expect(result).toContain('data-glow-layer');
  });

  test('loads the three design-system font families', async () => {
    const result = await render({ title: 'Jerry Mejía' });
    expect(result).toContain('Instrument Serif');
    expect(result).toContain('Space Grotesk');
    expect(result).toContain('JetBrains Mono');
  });

  test('renders slotted page content', async () => {
    const result = await render({ title: 'Jerry Mejía' });
    expect(result).toContain('page content');
  });

  test('links all configured favicon, Apple, Android, and manifest assets', async () => {
    const result = await render({ title: 'Jerry Mejía' });
    const publicDir = new URL('../../public/', import.meta.url);

    const expectedLinks = [
      {
        tag: '<link rel="icon" type="image/svg+xml" href="/favicon.svg">',
        file: 'favicon.svg',
      },
      {
        tag: '<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png">',
        file: 'favicon-32x32.png',
      },
      {
        tag: '<link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png">',
        file: 'favicon-16x16.png',
      },
      {
        tag: '<link rel="icon" href="/favicon.ico" sizes="any">',
        file: 'favicon.ico',
      },
      {
        tag: '<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png">',
        file: 'apple-touch-icon.png',
      },
      {
        tag: '<link rel="manifest" href="/site.webmanifest">',
        file: 'site.webmanifest',
      },
    ];

    for (const { tag, file } of expectedLinks) {
      expect(result).toContain(tag);
      expect(
        existsSync(new URL(file, publicDir)),
        `${file} should exist in public/`,
      ).toBe(true);
    }

    const manifestRaw = readFileSync(
      new URL('site.webmanifest', publicDir),
      'utf-8',
    );
    const manifest = JSON.parse(manifestRaw) as {
      icons?: Array<{ src: string; sizes: string; type: string }>;
    };
    const iconSrcs = manifest.icons?.map((icon) => icon.src) ?? [];
    expect(iconSrcs).toContain('/android-chrome-192x192.png');
    expect(iconSrcs).toContain('/android-chrome-512x512.png');
    expect(existsSync(new URL('android-chrome-192x192.png', publicDir))).toBe(
      true,
    );
    expect(existsSync(new URL('android-chrome-512x512.png', publicDir))).toBe(
      true,
    );
  });
});
