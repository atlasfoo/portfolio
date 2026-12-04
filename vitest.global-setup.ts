import { copyFileSync, existsSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';

/**
 * Ensures Astro's content collection types and data store exist before Vitest
 * workers import `astro:content`.
 *
 * `getViteConfig` invokes `createVite(..., { sync: false })`, which injects a
 * `/^astro$/` Vite alias pointing to Astro's empty type stub and sets
 * `command: 'serve'`, where `astroContentVirtualModPlugin` reads
 * `.astro/data-store.json` while `astro sync` writes
 * `node_modules/.astro/data-store.json`. Loading `astro` via Node's
 * `createRequire` bypasses Vite's alias and `ModuleRunner` so programmatic
 * `sync` runs natively.
 */
export default async function setup(): Promise<void> {
  const root = process.cwd();
  const require = createRequire(import.meta.url);
  const { sync } = require('astro') as typeof import('astro');

  await sync({ root, logLevel: 'silent' });
  const cachedStore = resolve(
    root,
    'node_modules',
    '.astro',
    'data-store.json',
  );
  const devStore = resolve(root, '.astro', 'data-store.json');
  if (existsSync(cachedStore)) {
    mkdirSync(resolve(root, '.astro'), { recursive: true });
    copyFileSync(cachedStore, devStore);
  }
}
