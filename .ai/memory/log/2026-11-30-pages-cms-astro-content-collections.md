---
type: log-entry
date: 2026-12-12
slug: pages-cms-astro-content-collections
kind: work-closure
depth: spec
adr: ADR-006
---

# Astro Content Collections, Pages CMS Configuration, and Content-Only Releases

## What happened

Decoupled all editorial homepage content from TypeScript into Astro 7 Content Collections, added a bilingual Markdown blog collection and root Pages CMS configuration, and extended the release pipeline for dated content-only deploys while preserving 100% static output ([ADR-003](../decisions/003-workers-static-assets-over-pages.md), [ADR-004](../decisions/004-pulumi-wrangler-boundary.md)):

- Defined Zod schemas (`src/lib/content/schemas.ts`), registered four Astro 7 `glob` collections (`home`, `projects`, `certifications`, `blog`) in `src/content.config.ts`, migrated all homepage copy/SEO into 16 YAML files under `src/content/{home,projects,certifications}` (plus `src/content/blog/{en,es}/.gitkeep`), and built the typed loader `src/lib/content/home.ts` with Vitest `astro sync` integration (`vitest.global-setup.ts`).
- Extracted the architecture diagram topology to `src/lib/home/architecture-graph.ts`, refactored React islands (`ProjectsGrid.tsx`, `HeroTerminal.tsx`, `ArchitectureDiagram.tsx`) and all homepage `.astro` sections/page to consume `loadHomepageContent()` via props, removed `src/content/homepage.ts` and `src/content/homepage.test.ts`, and kept `/blog` routes and Nav links absent.
- Configured root `.pages.yml` (media `public/certs` and `public/blog`, reusable bilingual components, all Home YAML files, `projects`, `certifications`, `Blog (EN)`/`Blog (ES)`, and `commitlint`-verified `settings.commit.templates`) with consistency tests in `src/lib/content/pages-cms-config.test.ts`.
- Implemented read-only `scripts/resolve-content-release.sh` (with 22 temp-repo tests in `scripts/resolve-content-release.test.ts`) and updated `.github/workflows/release.yml` (plus `scripts/release.test.ts`) so content-only pushes publish `v<base>-post<YYYYMMDD>` (and `.2`/`.3` same-day collision tags) and GitHub Releases reusing `dist-<version>.tar.gz` → `deploy.yml` without modifying `package.json` or `CHANGELOG.md`.

## Criteria delivered

- `CMS-001` — Colecciones de contenido del Home validadas con Zod en Astro 7 — delivered
- `CMS-002` — Paridad del Home e islas React desacopladas con grafo técnico en código — delivered
- `CMS-003` — Colección bilingüe de Blog preparada sin exponer rutas ni enlace en Nav — delivered
- `CMS-004` — Configuración completa de Pages CMS (`.pages.yml`) alineada al esquema y `commitlint` — delivered *(commit template key superseded by approved corrective `CMS-006`)*
- `CMS-005` — Pipeline de release para cambios exclusivos de contenido con tag `-postYYYYMMDD` — delivered
- `CMS-006` — Plantillas de commit de Pages CMS bajo `settings.commit.templates` y límite de longitud `commitlint` — delivered *(corrective)*

## Phases executed

| # | Theme | Notable result |
|---|---|---|
| 1 | Esquemas Zod, colecciones y capa de carga | `schemas.ts`, 16 YAML files + `blog/{en,es}/.gitkeep`, `content.config.ts`, `home.ts`, and `vitest.global-setup.ts` (`T-001`–`T-006`, commit `ef4e0a6`) |
| 2 | Extracción del grafo técnico y migración del Home e islas | `architecture-graph.ts`, prop-driven React islands, all `.astro` sections migrated, legacy `homepage.ts` removed (`T-007`–`T-012`, commit `6afc9ad`) |
| 3 | Configuración de Pages CMS (`.pages.yml`) | Root `.pages.yml`, `public/blog/.gitkeep`, and `pages-cms-config.test.ts` validating paths, fields, and `commitlint` templates (`T-013`–`T-014`, commit `d38a062`) |
| 4 | Pipeline CI/CD para releases de contenido | `resolve-content-release.sh`, 22 resolver tests, updated `release.yml`, and 16 workflow tests (`T-015`–`T-017`, commit `c3db800`) |

## Decisions and deviations

- **Vitest + Astro Content Collections:** `vitest.global-setup.ts` loads `astro` via `createRequire(import.meta.url)` to run `sync()` cleanly outside Vite's `astro` alias, and `vitest.config.ts` narrowed `coverage.include` from `src/**` to `src/**/*.{ts,tsx,astro}` to avoid `RolldownError` on YAML/placeholder files while keeping all 80% thresholds intact.
- **Zod string/date rules:** `nonEmptyStringSchema` uses `.refine((v) => v.trim().length > 0)` instead of `.trim()` to preserve leading indentation in `terminalLines`; `blogDateSchema` rejects `null`, `0`, and empty strings.
- **Approved Phase 3 amendment (`CMS-006`):** Official Pages CMS docs use `settings.commit.templates` (not `settings.commit.messages`), and `rename` uses `{oldFilename}`/`{newFilename}` so interpolated headers stay within `commitlint`'s 100-character limit.
- **Content-release resolution:** `scripts/resolve-content-release.sh` resolves `prev_tag` via two-step tie-breaking (`git describe` + `git tag --points-at --sort=-v:refname`), gives `mode=code` precedence on `feat`/`fix`/breaking commits, and `release.yml` fetches full history in `publish` (`fetch-depth: 0`) to build content release notes; `scripts/release.test.ts` was updated in `T-017` alongside `release.yml`.
- **Execution & verification routing:** Phases 2–3 fell back sequentially inline after native Antigravity `executor-*` subagents lacked write/command tools; Phase 4 (`T-015`–`T-017`) and `validate` (`verify`, `ctx_fce6be691f7d`) ran cleanly via Rung 1 `jaiba-orca-orchestrator` with zero fallbacks.
- **Pages CMS live UI watch-out (non-blocking):** `verify` noted that `.pages.yml` marks `es`/`en` `required: true` in reusable bilingual components used on optional fields and sets `default: ''` on optional date fields, whereas `schemas.ts` rejects `""`. Observe during first live Pages CMS edit and add optional components / `"" -> undefined` preprocessing if Pages CMS persists empty strings.
- **Waived gate checks:** None.

## ADR proposals & brain updates

### Proposed `ADR-006` (status: Proposed)

- **Title:** Git-based Content Management via Astro Content Collections, Pages CMS, and Dated Content-Only Releases
- **Status:** Proposed (enact via `jaiba-init:update-brain`)
- **Context:** Editorial updates previously required editing `src/content/homepage.ts` and issuing semver code releases (`feat:`/`fix:`), creating friction for routine copy and upcoming blog posts while [scope](../identity/scope.md) excludes server-side CMS/auth/backends and [ADR-003](../decisions/003-workers-static-assets-over-pages.md) requires pure Workers Static Assets.
- **Decision:** Store editorial content in YAML (`src/content/{home,projects,certifications}`) and bilingual Markdown (`src/content/blog/{en,es}`) validated by Astro 7 Content Collections (`src/content.config.ts`, `src/lib/content/schemas.ts`), manage edits through Git-based **Pages CMS** (`.pages.yml`, external GitHub App, zero runtime/bundle footprint, YAML/Markdown only to avoid Biome JSON conflicts, `settings.commit.templates` passing `commitlint`), keep technical diagram topology in code (`src/lib/home/architecture-graph.ts`), and publish content-only pushes via dated tags `v<base>-post<YYYYMMDD>` (`.2`/`.3` same-day suffixes) without mutating `package.json` or `CHANGELOG.md`.
- **Alternatives considered:** Keeping copy in TypeScript (high friction for blog/copy updates); adopting a hosted headless CMS or SSR backend (violates static-only architecture and [ADR-003](../decisions/003-workers-static-assets-over-pages.md)); bumping semver on every content edit (pollutes `package.json` and `CHANGELOG.md`).
- **Consequences:** Zero server/runtime overhead and strict build-time schema validation; requires installing the external Pages CMS GitHub App; `release.yml` maintains two release paths (`mode=code` semver vs `mode=content` dated tags) feeding the same `build` tarball and `deploy.yml`.

### Proposed constitutive updates for `jaiba-init:update-brain`

- **`decision`:** Add `ADR-006` above.
- **`scope` ([scope.md](../identity/scope.md)):** Clarify that a Git-based static CMS (Pages CMS, no runtime backend/auth/persistence) is in scope and update the Blog bullet now that the `blog` collection/schema exists (UI/routes still out of scope).
- **`architecture` ([architecture.md](../identity/architecture.md)):** Document Astro 7 Content Collections (`src/content.config.ts`, `src/lib/content/{schemas,home}.ts`) and `vitest.global-setup.ts`.
- **`convention` ([conventions.md](../identity/conventions.md)):** Replace the outdated `src/content/homepage.ts` reference with `src/lib/content/home.ts` (Content Collections) and resolve the existing `[NEEDS CLARIFICATION]` on phase-wise `chore(wip)` vs single close commit.
- **`reference` (new `references/pages-cms.md`):** Index Pages CMS (`pagescms.org`, `.pages.yml`, external GitHub App, `settings.commit.templates`, and optional-field watch-out).
- **`reference` ([github-actions.md](../references/github-actions.md)):** Document `scripts/resolve-content-release.sh` and the `mode=content` (`v<base>-post<YYYYMMDD>`) branch in `release.yml`.

## Pointers

- Branch & commits on `feature/pages-cms` ahead of `master` (`24f2da8`): `ef4e0a6`, `6afc9ad`, `d38a062`, `c3db800`
- Proposed ADR: `ADR-006`
- Prior logs: [`2026-11-17-home-od-refresh.md`](./2026-11-17-home-od-refresh.md), [`2026-09-21-devops-foundation.md`](./2026-09-21-devops-foundation.md), [`2026-08-16-portfolio-homepage.md`](./2026-08-16-portfolio-homepage.md)
- Governing concepts: [quality-gate](../identity/quality-gate.md), [conventions](../identity/conventions.md), [scope](../identity/scope.md), [cloudflare](../references/cloudflare.md), [github-actions](../references/github-actions.md)

## Suggested final commit

```
feat(content): migrate homepage to Astro Content Collections and Pages CMS

Decouple homepage copy into Zod-validated YAML collections and prepare a
bilingual blog collection, add root Pages CMS configuration (.pages.yml),
and enable dated content-only releases (v<base>-post<YYYYMMDD>) in
release.yml without mutating package.json or CHANGELOG.md.
```

*(Note: Phase 4 already committed `c3db800` as `feat(release): add dated content-only release flow`; committing the archived closure log separately can use `docs(memory): record pages-cms work closure log`, while the message above fits a squash-merge PR title/body.)*

## Gate at close

Pass | `bun run test` 40 files 361/361 · `bun run test:coverage` 90.58% stmts / 84.21% branch / 98.55% funcs / 92.09% lines (>=80%) · `bun run check` 94 files clean · `bun run typecheck` 83 files 0 errors · `bun run lint:actions` clean · `bun run build` static (`dist/index.html`, no `/blog` HTML routes) · `verify` (`ctx_fce6be691f7d`) 6/6 criteria `met` (`CMS-001`–`CMS-006` `delivered`), 0 waivers.

<!-- jaiba-close-v1
contract jaiba-memory-surface 1.1.0
binding filesystem
project github.com/atlasfoo/portfolio
context ctx-198d5f92700528a8
scope 700e7603d162879fed4f0eb51f0960dc7f2ab3c5
close 2026-11-30-pages-cms-astro-content-collections
body 146d7011e2442446caff79a193cff9de63b2c785
plan.md 45d47afed1147211be89ace711f01d4eae16eb9c
tasks.md 730d566208f67be4c8855a01a7d94b3319d0f91a
walkthrough.md 815f8af68f460c4bb8aeb0677b026f7e237c6f27
PRD.md 910da3e69d060658c99756bd60c14c48c13ae926
.gitignore absent
-->
