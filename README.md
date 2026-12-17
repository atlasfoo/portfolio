# Portfolio

[![Astro](https://img.shields.io/badge/Astro-BC52EE?logo=astro&logoColor=white&style=for-the-badge)](https://astro.build)
[![Bun](https://img.shields.io/badge/Bun-000000?logo=bun&logoColor=white&style=for-the-badge)](https://bun.sh)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-06B6D4?logo=tailwindcss&logoColor=white&style=for-the-badge)](https://tailwindcss.com)
[![Anime.js](https://img.shields.io/badge/Anime.js-252525?style=for-the-badge)](https://animejs.com)

[![Build](https://github.com/atlasfoo/portfolio/actions/workflows/pr-check.yml/badge.svg)](https://github.com/atlasfoo/portfolio/actions/workflows/pr-check.yml)
[![Release](https://github.com/atlasfoo/portfolio/actions/workflows/release.yml/badge.svg)](https://github.com/atlasfoo/portfolio/actions/workflows/release.yml)
[![Deploy](https://github.com/atlasfoo/portfolio/actions/workflows/deploy.yml/badge.svg)](https://github.com/atlasfoo/portfolio/actions/workflows/deploy.yml)

Personal site: an Astro page whose copy lives in content files, with a few React islands for interaction.

## Requirements

- [Bun](https://bun.sh) 1.4.2. GitHub workflows install this version with `oven-sh/setup-bun`. Bun is the package manager (`bun install`, including `--frozen-lockfile` in CI).
- Node.js `>=22.12.0`, from `engines` in `package.json`. Astro’s check and the Cloudflare deploy tooling run on Node.

## Scripts

From the repository root:

| Command | What it does |
| --- | --- |
| `bun install` | Install dependencies |
| `bun run dev` | Astro dev server |
| `bun run build` | Production build into `dist/` |
| `bun run preview` | Serve the production build locally |
| `bun run test` | Vitest |
| `bun run typecheck` | `astro check` |
| `bun run check` | Biome lint and format check |
| `bun run lint:actions` | Lint `.github/workflows` with actionlint |

Pull requests to `master` run those checks in [PR Check](https://github.com/atlasfoo/portfolio/actions/workflows/pr-check.yml): Biome, typecheck, tests with coverage, actionlint, and a build smoke step. That workflow also lints commit messages and the PR title with commitlint.

## Architecture

`src/pages/index.astro` is the homepage. It loads copy through `loadHomepageContent` and renders Astro sections (navigation, hero, capabilities, stack, sectors, projects, methodology, contact, footer). Styling is Tailwind CSS 4, wired as a Vite plugin in `astro.config.mjs`. Google fonts (Instrument Serif, Space Grotesk, JetBrains Mono) are configured there as well.

Interactive pieces are React components, mounted with `@astrojs/react` and `client:visible`: the hero terminal, the architecture diagram, the projects grid, and the certification slider. Anime.js drives the diagram’s stage motion in `ArchitectureDiagram.tsx`. The rest of the page stays static Astro.

Editorial content is YAML under `src/content/home`, `src/content/projects`, and `src/content/certifications`, plus a Markdown blog collection under `src/content/blog`. `src/content.config.ts` defines those Astro collections. Schemas in `src/lib/content/schemas.ts` validate each file, and `src/lib/content/home.ts` assembles the homepage from the `home`, `projects`, and `certifications` collections.

## Deploy

A push to `master` runs [Release](https://github.com/atlasfoo/portfolio/actions/workflows/release.yml). It either bumps the package version and changelog for a code change, or tags a content-only release, then builds `dist/`, packs a tarball, and publishes a GitHub Release.

Publishing that release (or a manual run) starts [Deploy](https://github.com/atlasfoo/portfolio/actions/workflows/deploy.yml). The job downloads the release tarball and uploads it with Wrangler to the Cloudflare Worker named in `wrangler.jsonc`, which serves `dist/` as static assets. It then promotes that Worker version to 100%.

Pulumi in `infra/` creates the Worker and its custom domain. Wrangler deploys the assets into that same Worker; Pulumi does not ship the site bundle. Changes under `infra/` run [Infra](https://github.com/atlasfoo/portfolio/actions/workflows/infra.yml): `pulumi preview` on pull requests and `pulumi up` on `master`. Local equivalents are `bun run infra:preview` and `bun run infra:up`.
