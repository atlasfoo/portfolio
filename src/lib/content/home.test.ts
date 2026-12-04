import { describe, expect, test } from 'vitest';
import type { HomepageContent, RawHomepageEntries } from './home';
import { assembleHomepageContent, loadHomepageContent } from './home';

/**
 * Failing-first (TDD red) tests for `src/lib/content/home.ts`.
 *
 * Covers:
 *  - Integration loading of the real `src/content/` collections (`home`,
 *    `projects`, `certifications`) through `loadHomepageContent()` inside Vitest.
 *  - Deterministic ordering, `published: true` certification filtering, EN/ES
 *    non-empty bilingual parity, and `projects[].tags` → `filters[].id`
 *    referential integrity.
 *  - Pure `assembleHomepageContent(raw)` unit behavior for sorting, tie-breaking,
 *    filtering, missing home entries, schema failures, and unknown filter tags.
 */

interface Bilingual {
  en: string;
  es: string;
}

const REQUIRED_HOME_IDS = [
  'site',
  'hero',
  'sections',
  'capabilities',
  'stack',
  'sectors',
  'filters',
  'methodology',
  'contact',
] as const;

const EXPECTED_HOMEPAGE_KEYS: ReadonlyArray<keyof HomepageContent> = [
  'seo',
  'nav',
  'footer',
  'hero',
  'terminalTitle',
  'terminalLines',
  'sections',
  'projectsEmptyState',
  'certTag',
  'capabilities',
  'stackGroups',
  'sectors',
  'defaultFilterId',
  'filters',
  'projects',
  'methodology',
  'certifications',
  'contact',
];

function isBilingual(value: unknown): value is Bilingual {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as Bilingual).en === 'string' &&
    typeof (value as Bilingual).es === 'string'
  );
}

/** Recursively walks any value and collects every `{ en, es }` leaf. */
function collectBilingual(value: unknown, acc: Bilingual[] = []): Bilingual[] {
  if (isBilingual(value)) {
    acc.push(value);
    return acc;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      collectBilingual(item, acc);
    }
    return acc;
  }
  if (value !== null && typeof value === 'object') {
    for (const nested of Object.values(value)) {
      collectBilingual(nested, acc);
    }
  }
  return acc;
}

/** Ensures no nested object exposes only one side of an `{ en, es }` pair. */
function assertNoPartialBilingualObjects(value: unknown, path: string): void {
  if (Array.isArray(value)) {
    for (const [index, item] of value.entries()) {
      assertNoPartialBilingualObjects(item, `${path}[${index}]`);
    }
    return;
  }
  if (value !== null && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    const hasEn = Object.hasOwn(record, 'en');
    const hasEs = Object.hasOwn(record, 'es');
    expect(
      hasEn === hasEs,
      `${path}: found asymmetric bilingual object (en=${String(hasEn)}, es=${String(hasEs)})`,
    ).toBe(true);
    for (const [key, nested] of Object.entries(record)) {
      assertNoPartialBilingualObjects(nested, `${path}.${key}`);
    }
  }
}

function expectAllNonEmptyBilingual(source: unknown, label: string): void {
  const entries = collectBilingual(source);
  expect(
    entries.length,
    `${label}: expected at least one bilingual ({ en, es }) entry`,
  ).toBeGreaterThan(0);
  for (const entry of entries) {
    expect(
      entry.en.trim().length,
      `${label}: found a bilingual entry with an empty "en" value`,
    ).toBeGreaterThan(0);
    expect(
      entry.es.trim().length,
      `${label}: found a bilingual entry with an empty "es" value`,
    ).toBeGreaterThan(0);
  }
}

/* ------------------------------------------------------------------ */
/* Unit test fixtures                                                  */
/* ------------------------------------------------------------------ */

const validSiteContent = {
  seo: {
    title: 'Jerry Mejía — Software Architect & AWS Cloud Engineer',
    description:
      'Portfolio of Jerry Mejía, Software Architect & AWS Cloud Engineer.',
  },
  nav: {
    brand: 'atlasfoo',
    links: [
      {
        id: 'architecture',
        href: '#architecture',
        label: { en: 'Architecture', es: 'Arquitectura' },
      },
      {
        id: 'projects',
        href: '#projects',
        label: { en: 'Projects', es: 'Proyectos' },
      },
    ],
    status: { en: 'Available', es: 'Disponible' },
    langToggle: { en: 'ES', es: 'EN' },
  },
  footer: {
    name: 'Jerry Mejía',
    credit: {
      en: 'Designed and built by Jerry Mejía',
      es: 'Diseñado y construido por Jerry Mejía',
    },
  },
};

const validHeroContent = {
  hero: {
    kicker: {
      en: 'Software Architect · AWS Cloud',
      es: 'Arquitecto de Software · Nube AWS',
    },
    title: {
      en: 'I build what the business never sees — but feels every day.',
      es: 'Construyo lo que el negocio no ve, pero siente cada día.',
    },
    subtitle: {
      en: 'Cloud software architect designing distributed systems on AWS.',
      es: 'Arquitecto de software diseñando sistemas distribuidos en AWS.',
    },
    ctaPrimary: {
      href: '#contact',
      label: { en: 'Let’s talk', es: 'Hablemos' },
    },
    ctaSecondary: {
      href: '#projects',
      label: { en: 'See projects', es: 'Ver proyectos' },
    },
    stats: [
      {
        id: 'years',
        value: '06',
        label: { en: 'years of experience', es: 'años de experiencia' },
      },
    ],
  },
  terminalTitle: '~/atlasfoo — zsh',
  terminalLines: [
    { tone: 'prompt' as const, en: '$ whoami', es: '$ whoami' },
    {
      tone: 'identity' as const,
      en: 'Jerry Mejia<atlasfoo> · cloud_architect',
      es: 'Jerry Mejia<atlasfoo> · arquitecto_cloud',
    },
    { tone: 'muted' as const, en: '{', es: '{' },
    { tone: 'muted' as const, en: '  "years": 6,', es: '  "años": 6,' },
    {
      tone: 'success' as const,
      en: '✓ build   ✓ tests   ✓ canary 100%',
      es: '✓ build   ✓ tests   ✓ canary 100%',
    },
  ],
};

const validSectionsContent = {
  architecture: {
    index: '01',
    tag: { en: 'LIVE ARCHITECTURE', es: 'ARQUITECTURA EN VIVO' },
    title: {
      en: 'One architecture, told live',
      es: 'Una arquitectura, contada en vivo',
    },
    lead: {
      en: 'Decoupled layers and async communication.',
      es: 'Capas desacopladas y comunicación asíncrona.',
    },
    hint: {
      en: '// hover or tap each piece',
      es: '// pasa el cursor o toca cada pieza',
    },
  },
  capabilities: {
    index: '02',
    tag: { en: 'CAPABILITIES', es: 'CAPACIDADES' },
    title: { en: 'What I do well', es: 'Lo que hago bien' },
  },
  stack: {
    index: '03',
    tag: { en: 'STACK', es: 'STACK' },
    title: { en: 'Tools I’m fluent in', es: 'Herramientas que domino' },
  },
  sectors: {
    index: '04',
    tag: { en: 'DOMAINS', es: 'DOMINIOS' },
    title: { en: 'Where I’ve left a mark', es: 'Dónde he dejado huella' },
    lead: {
      en: 'Six years across regulated sectors.',
      es: 'Seis años en sectores regulados.',
    },
  },
  projects: {
    index: '05',
    tag: { en: 'PROJECTS', es: 'PROYECTOS' },
    title: { en: 'Projects', es: 'Proyectos' },
    lead: {
      en: 'Systems taken to production.',
      es: 'Sistemas llevados a producción.',
    },
  },
  projectsEmptyState: {
    en: 'No projects match this filter.',
    es: 'Ningún proyecto coincide con este filtro.',
  },
  certTag: { en: 'CERTIFICATION', es: 'CERTIFICACIÓN' },
};

const validCapabilitiesContent = {
  capabilities: [
    {
      number: '01',
      title: { en: 'Distributed systems', es: 'Sistemas distribuidos' },
      description: {
        en: 'Decoupled microservices that scale independently.',
        es: 'Microservicios desacoplados que escalan por separado.',
      },
    },
  ],
};

const validStackContent = {
  groups: [
    {
      id: 'cloud',
      label: { en: 'Containers & Cloud', es: 'Contenedores & Nube' },
      items: ['AWS', 'Amazon ECS', 'Kubernetes'],
    },
  ],
};

const validSectorsContent = {
  sectors: [
    {
      id: 'financial',
      title: { en: 'Financial sector', es: 'Sector financiero' },
      description: {
        en: 'Banking, transactions and regulatory compliance.',
        es: 'Banca, transacciones y cumplimiento regulatorio.',
      },
    },
  ],
};

const validFiltersContent = {
  defaultFilterId: 'all',
  filters: [
    { id: 'all', label: { en: 'All', es: 'Todos' }, matchesAll: true },
    { id: 'fin', label: { en: 'Financial', es: 'Financiero' } },
    { id: 'pay', label: { en: 'Payments', es: 'Pagos' }, matchesAll: false },
  ],
};

const validMethodologyContent = {
  index: '06',
  tag: { en: 'METHODOLOGY', es: 'METODOLOGÍA' },
  title: { en: 'How I build today', es: 'Cómo construyo hoy' },
  body: {
    en: 'I weave AI agents into my own development methodology.',
    es: 'Integro agentes de IA dentro de una metodología propia.',
  },
  tools: ['OpenCode', 'Claude Code'],
  terminal: {
    command: '$ opencode --role architect',
    comment: {
      en: '# agentic dev + human judgment',
      es: '# desarrollo agéntico + criterio humano',
    },
    done: [
      { en: 'architecture proposed', es: 'arquitectura propuesta' },
      { en: 'tests generated', es: 'tests generados' },
    ],
    running: { en: '> building', es: '> construyendo' },
  },
};

const validContactContent = {
  title: { en: 'Let’s talk about your system', es: 'Hablemos de tu sistema' },
  lead: {
    en: 'Recruiter or client: reach out.',
    es: 'Reclutador o cliente: escríbeme.',
  },
  links: [
    {
      id: 'email',
      href: 'mailto:iscomejia15@outlook.com',
      label: 'iscomejia15@outlook.com',
      external: false,
    },
    {
      id: 'github',
      href: 'https://github.com/atlasfoo',
      label: 'github/atlasfoo',
      external: true,
    },
  ],
};

const validProject = {
  order: 1,
  name: 'Poket',
  tags: ['pay', 'fin'],
  stack: ['React Native', 'Node.js', 'AWS'],
  kind: { en: 'Digital wallet · Payments', es: 'Billetera digital · Pagos' },
  description: {
    en: 'A wallet and payment acceptance product.',
    es: 'Billetera y aceptación de pagos.',
  },
};

const validPublishedCertification = {
  order: 1,
  published: true,
  badge: { top: 'AWS', bottom: 'CERTIFIED' },
  image: '/certs/cert-aws-saa.png',
  name: 'AWS Certified Solutions Architect',
  issuer: 'Amazon Web Services',
  dates: {
    issued: { en: 'Issued', es: 'Emitido' },
    expires: { en: 'Expires', es: 'Vence' },
  },
  issued: '2024-03-15',
  expires: '2027-03-15',
  status: { en: 'Active · Verifiable', es: 'Vigente · Verificable' },
};

function buildValidRawEntries(
  overrides: Partial<RawHomepageEntries> = {},
): RawHomepageEntries {
  return {
    homeEntries: [
      { id: 'site', data: validSiteContent },
      { id: 'hero', data: validHeroContent },
      { id: 'sections', data: validSectionsContent },
      { id: 'capabilities', data: validCapabilitiesContent },
      { id: 'stack', data: validStackContent },
      { id: 'sectors', data: validSectorsContent },
      { id: 'filters', data: validFiltersContent },
      { id: 'methodology', data: validMethodologyContent },
      { id: 'contact', data: validContactContent },
    ],
    projects: [validProject],
    certifications: [validPublishedCertification],
    ...overrides,
  };
}

function captureThrownError(fn: () => unknown): unknown {
  try {
    fn();
  } catch (error) {
    return error;
  }
  return undefined;
}

/* ------------------------------------------------------------------ */
/* Integration tests against real src/content/ collections             */
/* ------------------------------------------------------------------ */

describe('loadHomepageContent (src/content integration)', () => {
  test('resolves cleanly in Vitest and returns all expected homepage blocks', async () => {
    const content: HomepageContent = await loadHomepageContent();

    expect(Object.keys(content).sort()).toEqual(
      [...EXPECTED_HOMEPAGE_KEYS].sort(),
    );
    for (const key of EXPECTED_HOMEPAGE_KEYS) {
      expect(
        content[key],
        `Missing homepage block "${String(key)}"`,
      ).toBeDefined();
    }

    expect(content.terminalTitle.trim().length).toBeGreaterThan(0);
    expect(content.terminalLines.length).toBeGreaterThan(0);
    expect(content.capabilities.length).toBeGreaterThan(0);
    expect(content.stackGroups.length).toBeGreaterThan(0);
    expect(content.sectors.length).toBeGreaterThan(0);
    expect(content.filters.length).toBeGreaterThan(0);
    expect(content.projects.length).toBeGreaterThan(0);
    expect(content.certifications.length).toBeGreaterThan(0);
    expect(content.methodology.tools.length).toBeGreaterThan(0);
    expect(content.contact.links.length).toBeGreaterThan(0);
  });

  test('preserves EN/ES non-empty parity across every translatable block', async () => {
    const content = await loadHomepageContent();

    assertNoPartialBilingualObjects(content, 'HomepageContent');

    const translatableBlocks: ReadonlyArray<readonly [string, unknown]> = [
      ['nav', content.nav],
      ['footer', content.footer],
      ['hero', content.hero],
      ['terminalLines', content.terminalLines],
      ['sections', content.sections],
      ['projectsEmptyState', content.projectsEmptyState],
      ['certTag', content.certTag],
      ['capabilities', content.capabilities],
      ['stackGroups', content.stackGroups],
      ['sectors', content.sectors],
      ['filters', content.filters],
      ['projects', content.projects],
      ['methodology', content.methodology],
      ['certifications', content.certifications],
      ['contact', content.contact],
    ];

    for (const [label, block] of translatableBlocks) {
      expectAllNonEmptyBilingual(block, label);
    }
  });

  test('provides non-empty SEO title and description', async () => {
    const content = await loadHomepageContent();

    expect(typeof content.seo.title).toBe('string');
    expect(content.seo.title.trim().length).toBeGreaterThan(0);
    expect(typeof content.seo.description).toBe('string');
    expect(content.seo.description.trim().length).toBeGreaterThan(0);
  });

  test('excludes any /blog link from navigation', async () => {
    const content = await loadHomepageContent();

    expect(content.nav.links.length).toBeGreaterThan(0);
    for (const link of content.nav.links) {
      expect(link.href.toLowerCase()).not.toContain('blog');
    }
  });

  test('preserves leading indentation on indented JSON terminal lines', async () => {
    const content = await loadHomepageContent();

    expect(
      content.terminalLines.some(
        (line) => line.en.startsWith('  ') && line.es.startsWith('  '),
      ),
    ).toBe(true);
  });

  test('returns non-empty projects sorted ascending deterministically by order', async () => {
    const content = await loadHomepageContent();

    expect(content.projects.length).toBeGreaterThan(0);
    for (let i = 1; i < content.projects.length; i += 1) {
      expect(content.projects[i - 1].order).toBeLessThanOrEqual(
        content.projects[i].order,
      );
    }
  });

  test('resolves defaultFilterId and every project tag to a defined filter id', async () => {
    const content = await loadHomepageContent();

    const filterIds = new Set(content.filters.map((filter) => filter.id));
    expect(filterIds.size).toBeGreaterThan(0);
    expect(filterIds.has(content.defaultFilterId)).toBe(true);

    for (const project of content.projects) {
      expect(
        project.tags.length,
        `Project "${project.name}" must declare at least one tag`,
      ).toBeGreaterThan(0);
      for (const tag of project.tags) {
        expect(
          filterIds.has(tag),
          `Project "${project.name}" references unknown filter tag "${tag}"`,
        ).toBe(true);
      }
    }
  });

  test('returns non-empty published certifications sorted by order and excludes unpublished entries', async () => {
    const content = await loadHomepageContent();

    expect(content.certifications.length).toBeGreaterThan(0);
    expect(
      content.certifications.every((cert) => cert.published === true),
    ).toBe(true);
    expect(
      content.certifications.some((cert) => cert.name.includes('SFPC')),
    ).toBe(false);

    for (let i = 1; i < content.certifications.length; i += 1) {
      expect(content.certifications[i - 1].order).toBeLessThanOrEqual(
        content.certifications[i].order,
      );
    }
  });
});

/* ------------------------------------------------------------------ */
/* Pure unit tests for assembleHomepageContent(raw)                    */
/* ------------------------------------------------------------------ */

describe('assembleHomepageContent (unit)', () => {
  test('assembles all home blocks regardless of entry order', () => {
    const base = buildValidRawEntries();
    const reversedHomeEntries = [...base.homeEntries].reverse();

    const result = assembleHomepageContent({
      ...base,
      homeEntries: reversedHomeEntries,
    });

    expect(result.seo).toEqual(validSiteContent.seo);
    expect(result.nav).toEqual(validSiteContent.nav);
    expect(result.footer).toEqual(validSiteContent.footer);
    expect(result.hero).toEqual(validHeroContent.hero);
    expect(result.terminalTitle).toBe(validHeroContent.terminalTitle);
    expect(result.terminalLines).toEqual(validHeroContent.terminalLines);
    expect(result.sections).toEqual({
      architecture: validSectionsContent.architecture,
      capabilities: validSectionsContent.capabilities,
      stack: validSectionsContent.stack,
      sectors: validSectionsContent.sectors,
      projects: validSectionsContent.projects,
    });
    expect(result.projectsEmptyState).toEqual(
      validSectionsContent.projectsEmptyState,
    );
    expect(result.certTag).toEqual(validSectionsContent.certTag);
    expect(result.capabilities).toEqual(validCapabilitiesContent.capabilities);
    expect(result.stackGroups).toEqual(validStackContent.groups);
    expect(result.sectors).toEqual(validSectorsContent.sectors);
    expect(result.defaultFilterId).toBe(validFiltersContent.defaultFilterId);
    expect(result.filters).toEqual(validFiltersContent.filters);
    expect(result.projects).toEqual([validProject]);
    expect(result.methodology).toEqual(validMethodologyContent);
    expect(result.certifications).toEqual([validPublishedCertification]);
    expect(result.contact).toEqual(validContactContent);
  });

  test('sorts out-of-order projects and certifications ascending by order with deterministic name tie-breaker', () => {
    const inputProjects = [
      { ...validProject, order: 2, name: 'Gamma' },
      { ...validProject, order: 1, name: 'Zeta' },
      { ...validProject, order: 2, name: 'Alpha' },
      { ...validProject, order: 0, name: 'Zero' },
      { ...validProject, order: 2, name: 'Beta' },
    ];
    const inputCertifications = [
      { ...validPublishedCertification, order: 3, name: 'Delta Cert' },
      { ...validPublishedCertification, order: 1, name: 'Omega Cert' },
      { ...validPublishedCertification, order: 3, name: 'Alpha Cert' },
      { ...validPublishedCertification, order: 3, name: 'Beta Cert' },
    ];

    const result = assembleHomepageContent(
      buildValidRawEntries({
        projects: inputProjects,
        certifications: inputCertifications,
      }),
    );

    expect(result.projects.map((project) => project.name)).toEqual([
      'Zero',
      'Zeta',
      'Alpha',
      'Beta',
      'Gamma',
    ]);
    expect(result.certifications.map((cert) => cert.name)).toEqual([
      'Omega Cert',
      'Alpha Cert',
      'Beta Cert',
      'Delta Cert',
    ]);

    expect(inputProjects.map((project) => project.name)).toEqual([
      'Gamma',
      'Zeta',
      'Alpha',
      'Zero',
      'Beta',
    ]);
    expect(inputCertifications.map((cert) => cert.name)).toEqual([
      'Delta Cert',
      'Omega Cert',
      'Alpha Cert',
      'Beta Cert',
    ]);
  });

  test('filters out certifications where published is false and handles all-unpublished edge cases', () => {
    const mixedResult = assembleHomepageContent(
      buildValidRawEntries({
        certifications: [
          {
            ...validPublishedCertification,
            order: 0,
            published: false,
            name: 'Unpublished Zero',
          },
          {
            ...validPublishedCertification,
            order: 2,
            published: true,
            name: 'Published Two',
          },
          {
            ...validPublishedCertification,
            order: 1,
            published: true,
            name: 'Published One',
          },
          {
            ...validPublishedCertification,
            order: 3,
            published: false,
            name: 'Unpublished Three',
          },
        ],
      }),
    );

    expect(mixedResult.certifications.map((cert) => cert.name)).toEqual([
      'Published One',
      'Published Two',
    ]);
    expect(
      mixedResult.certifications.every((cert) => cert.published === true),
    ).toBe(true);

    const allUnpublishedResult = assembleHomepageContent(
      buildValidRawEntries({
        certifications: [
          {
            ...validPublishedCertification,
            order: 1,
            published: false,
            name: 'Draft A',
          },
          {
            ...validPublishedCertification,
            order: 2,
            published: false,
            name: 'Draft B',
          },
        ],
      }),
    );
    expect(allUnpublishedResult.certifications).toEqual([]);

    const emptyResult = assembleHomepageContent(
      buildValidRawEntries({ certifications: [] }),
    );
    expect(emptyResult.certifications).toEqual([]);
  });

  test.each(
    REQUIRED_HOME_IDS,
  )('throws explicitly naming missing required home entry "%s"', (missingId) => {
    const base = buildValidRawEntries();
    const caught = captureThrownError(() =>
      assembleHomepageContent({
        ...base,
        homeEntries: base.homeEntries.filter((entry) => entry.id !== missingId),
      }),
    );

    expect(caught).toBeInstanceOf(Error);
    if (caught instanceof Error) {
      expect(caught.message).toContain(missingId);
    }
  });

  test('throws explicitly when a home entry contains invalid data', () => {
    const base = buildValidRawEntries();

    const invalidCases: ReadonlyArray<RawHomepageEntries> = [
      {
        ...base,
        homeEntries: base.homeEntries.map((entry) =>
          entry.id === 'site'
            ? {
                id: 'site',
                data: {
                  ...validSiteContent,
                  nav: {
                    ...validSiteContent.nav,
                    status: { en: '', es: 'Disponible' },
                  },
                },
              }
            : entry,
        ),
      },
      {
        ...base,
        homeEntries: base.homeEntries.map((entry) =>
          entry.id === 'hero'
            ? {
                id: 'hero',
                data: {
                  ...validHeroContent,
                  hero: {
                    ...validHeroContent.hero,
                    title: { en: 'Valid title', es: '   ' },
                  },
                },
              }
            : entry,
        ),
      },
      {
        ...base,
        homeEntries: base.homeEntries.map((entry) =>
          entry.id === 'filters'
            ? {
                id: 'filters',
                data: {
                  ...validFiltersContent,
                  defaultFilterId: 'nonexistent',
                },
              }
            : entry,
        ),
      },
      {
        ...base,
        homeEntries: base.homeEntries.map((entry) =>
          entry.id === 'sections'
            ? {
                id: 'sections',
                data: {
                  ...validSectionsContent,
                  certTag: undefined,
                },
              }
            : entry,
        ),
      },
    ];

    for (const invalidRaw of invalidCases) {
      const caught = captureThrownError(() =>
        assembleHomepageContent(invalidRaw),
      );
      expect(caught).toBeInstanceOf(Error);
      if (caught instanceof Error) {
        expect(caught.message.trim().length).toBeGreaterThan(0);
      }
    }
  });

  test('throws explicitly when a project or certification entry fails schema validation', () => {
    const invalidProjectError = captureThrownError(() =>
      assembleHomepageContent(
        buildValidRawEntries({
          projects: [{ ...validProject, tags: [] }],
        }),
      ),
    );
    expect(invalidProjectError).toBeInstanceOf(Error);

    const invalidCertError = captureThrownError(() =>
      assembleHomepageContent(
        buildValidRawEntries({
          certifications: [
            {
              order: 1,
              name: 'Missing Published Flag',
              issuer: 'Issuer',
            },
          ],
        }),
      ),
    );
    expect(invalidCertError).toBeInstanceOf(Error);
  });

  test('throws explicitly naming project and tag when a project references an unknown filter tag', () => {
    const caught = captureThrownError(() =>
      assembleHomepageContent(
        buildValidRawEntries({
          projects: [
            {
              ...validProject,
              name: 'OrphanProject',
              tags: ['pay', 'missing-filter'],
            },
          ],
        }),
      ),
    );

    expect(caught).toBeInstanceOf(Error);
    if (caught instanceof Error) {
      expect(caught.message).toContain('OrphanProject');
      expect(caught.message).toContain('missing-filter');
    }
  });
});
