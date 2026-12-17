import { describe, expect, test } from 'vitest';
import {
  assertProjectFilterReferences,
  bilingualSchema,
  blogPostSchema,
  capabilitiesContentSchema,
  certificationSchema,
  contactContentSchema,
  filtersContentSchema,
  heroContentSchema,
  homeFileSchema,
  methodologyContentSchema,
  nonEmptyStringSchema,
  projectSchema,
  sectionsContentSchema,
  sectorsContentSchema,
  siteContentSchema,
  stackContentSchema,
} from './schemas';

/**
 * Failing-first (TDD red) unit tests for `src/lib/content/schemas.ts`.
 *
 * Covers Zod schemas for all 9 Home editorial YAML blocks, the `homeFileSchema`
 * union, `projects` and `certifications` collection entries, `blog`
 * frontmatter, and project-to-filter cross-reference validation.
 */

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
    { tone: 'prompt', en: '$ whoami', es: '$ whoami' },
    {
      tone: 'identity',
      en: 'Jerry Mejia<atlasfoo> · cloud_architect',
      es: 'Jerry Mejia<atlasfoo> · arquitecto_cloud',
    },
    { tone: 'muted', en: '{', es: '{' },
    { tone: 'muted', en: '  "years": 6,', es: '  "años": 6,' },
    {
      tone: 'success',
      en: '✓ build   ✓ tests   ✓ canary 100%',
      es: '✓ build   ✓ tests   ✓ canary 100%',
    },
    {
      tone: 'highlight',
      en: 'systems in production. business growing.',
      es: 'sistemas en producción. negocio creciendo.',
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
  order: 0,
  name: 'Poket',
  tags: ['pay', 'fin'],
  stack: ['React Native', 'Node.js', 'AWS'],
  kind: { en: 'Digital wallet · Payments', es: 'Billetera digital · Pagos' },
  description: {
    en: 'A wallet and payment acceptance product.',
    es: 'Billetera y aceptación de pagos.',
  },
};

describe('primitive content schemas', () => {
  test('nonEmptyStringSchema accepts non-empty strings and preserves whitespace', () => {
    const plain = nonEmptyStringSchema.safeParse('hello');
    expect(plain.success).toBe(true);
    if (plain.success) {
      expect(plain.data).toBe('hello');
    }

    const indented = nonEmptyStringSchema.safeParse('  "years": 6, ');
    expect(indented.success).toBe(true);
    if (indented.success) {
      expect(indented.data).toBe('  "years": 6, ');
    }
  });

  test('nonEmptyStringSchema rejects empty, whitespace-only, and non-string values', () => {
    for (const invalid of ['', '   ', '\t\n ', null, undefined, 42]) {
      expect(nonEmptyStringSchema.safeParse(invalid).success).toBe(false);
    }
  });

  test('bilingualSchema accepts valid { en, es } pairs and preserves whitespace', () => {
    const result = bilingualSchema.safeParse({
      en: '  Available  ',
      es: '  Disponible  ',
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data).toEqual({
        en: '  Available  ',
        es: '  Disponible  ',
      });
    }
  });

  test('bilingualSchema rejects empty strings, missing side, and extra strict keys', () => {
    const invalidCases: unknown[] = [
      { en: '', es: 'Hola' },
      { en: 'Hello', es: '   ' },
      { en: 'Hello' },
      { es: 'Hola' },
      { en: 'Hello', es: 'Hola', fr: 'Bonjour' },
      null,
      'Hello',
    ];
    for (const invalid of invalidCases) {
      expect(bilingualSchema.safeParse(invalid).success).toBe(false);
    }
  });
});

describe('siteContentSchema', () => {
  test('accepts valid site editorial content', () => {
    expect(siteContentSchema.safeParse(validSiteContent).success).toBe(true);
  });

  test('rejects missing fields, empty bilingual entries, and unknown keys', () => {
    const invalidCases: unknown[] = [
      { ...validSiteContent, seo: undefined },
      { ...validSiteContent, nav: undefined },
      { ...validSiteContent, footer: undefined },
      {
        ...validSiteContent,
        seo: { ...validSiteContent.seo, title: '   ' },
      },
      {
        ...validSiteContent,
        nav: { ...validSiteContent.nav, brand: '' },
      },
      {
        ...validSiteContent,
        nav: {
          ...validSiteContent.nav,
          status: { en: '', es: 'Disponible' },
        },
      },
      {
        ...validSiteContent,
        nav: {
          ...validSiteContent.nav,
          links: [
            {
              id: 'arch',
              href: '#arch',
              label: { en: 'Arch', es: '   ' },
            },
          ],
        },
      },
      {
        ...validSiteContent,
        footer: {
          ...validSiteContent.footer,
          credit: { en: 'Credit', es: '' },
        },
      },
      { ...validSiteContent, extraKey: 'unexpected' },
      {
        ...validSiteContent,
        seo: { ...validSiteContent.seo, extra: 'unexpected' },
      },
      {
        ...validSiteContent,
        nav: { ...validSiteContent.nav, extra: 'unexpected' },
      },
      {
        ...validSiteContent,
        nav: {
          ...validSiteContent.nav,
          links: [{ ...validSiteContent.nav.links[0], extra: 'unexpected' }],
        },
      },
      {
        ...validSiteContent,
        footer: { ...validSiteContent.footer, extra: 'unexpected' },
      },
    ];
    for (const invalid of invalidCases) {
      expect(siteContentSchema.safeParse(invalid).success).toBe(false);
    }
  });
});

describe('heroContentSchema', () => {
  test('accepts valid hero + terminal content and preserves leading indentation', () => {
    const result = heroContentSchema.safeParse(validHeroContent);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.terminalLines[3].en).toBe('  "years": 6,');
      expect(result.data.terminalLines[3].es).toBe('  "años": 6,');
    }
  });

  test('rejects missing fields, invalid tone, empty bilinguals, and unknown keys', () => {
    const invalidCases: unknown[] = [
      { ...validHeroContent, hero: undefined },
      { ...validHeroContent, terminalTitle: '   ' },
      { ...validHeroContent, terminalLines: undefined },
      {
        ...validHeroContent,
        hero: {
          ...validHeroContent.hero,
          title: { en: '', es: 'Título' },
        },
      },
      {
        ...validHeroContent,
        hero: {
          ...validHeroContent.hero,
          ctaPrimary: { href: '', label: { en: 'Talk', es: 'Hablemos' } },
        },
      },
      {
        ...validHeroContent,
        hero: {
          ...validHeroContent.hero,
          stats: [{ id: 'years', value: '06', label: { en: 'y', es: '  ' } }],
        },
      },
      {
        ...validHeroContent,
        terminalLines: [{ tone: 'error', en: 'fail', es: 'fallo' }],
      },
      {
        ...validHeroContent,
        terminalLines: [{ tone: 'prompt', en: '   ', es: '$ whoami' }],
      },
      { ...validHeroContent, extra: 'unexpected' },
      {
        ...validHeroContent,
        hero: { ...validHeroContent.hero, extra: 'unexpected' },
      },
      {
        ...validHeroContent,
        terminalLines: [
          { tone: 'prompt', en: '$ whoami', es: '$ whoami', extra: true },
        ],
      },
    ];
    for (const invalid of invalidCases) {
      expect(heroContentSchema.safeParse(invalid).success).toBe(false);
    }
  });
});

describe('sectionsContentSchema', () => {
  test('accepts valid section headers with optional lead and hint', () => {
    expect(sectionsContentSchema.safeParse(validSectionsContent).success).toBe(
      true,
    );
  });

  test('treats an empty Pages CMS bilingual object as an omitted lead or hint', () => {
    const result = sectionsContentSchema.safeParse({
      ...validSectionsContent,
      capabilities: {
        ...validSectionsContent.capabilities,
        lead: {},
        hint: {},
      },
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.capabilities.lead).toBeUndefined();
      expect(result.data.capabilities.hint).toBeUndefined();
    }
  });

  test('rejects missing sections, empty bilinguals, and unknown keys', () => {
    const invalidCases: unknown[] = [
      { ...validSectionsContent, projects: undefined },
      { ...validSectionsContent, projectsEmptyState: undefined },
      { ...validSectionsContent, certTag: { en: 'CERT', es: '' } },
      {
        ...validSectionsContent,
        architecture: {
          ...validSectionsContent.architecture,
          index: '  ',
        },
      },
      {
        ...validSectionsContent,
        architecture: {
          ...validSectionsContent.architecture,
          hint: { en: '', es: 'pista' },
        },
      },
      {
        ...validSectionsContent,
        capabilities: {
          ...validSectionsContent.capabilities,
          title: { en: 'Capabilities', es: '   ' },
        },
      },
      { ...validSectionsContent, extra: 'unexpected' },
      {
        ...validSectionsContent,
        stack: { ...validSectionsContent.stack, extra: 'unexpected' },
      },
    ];
    for (const invalid of invalidCases) {
      expect(sectionsContentSchema.safeParse(invalid).success).toBe(false);
    }
  });
});

describe('capabilitiesContentSchema', () => {
  test('accepts valid capabilities list', () => {
    expect(
      capabilitiesContentSchema.safeParse(validCapabilitiesContent).success,
    ).toBe(true);
  });

  test('rejects missing fields, empty bilinguals, and unknown keys', () => {
    const invalidCases: unknown[] = [
      {},
      {
        capabilities: [
          { title: { en: 'A', es: 'B' }, description: { en: 'C', es: 'D' } },
        ],
      },
      {
        capabilities: [
          {
            number: '',
            title: { en: 'A', es: 'B' },
            description: { en: 'C', es: 'D' },
          },
        ],
      },
      {
        capabilities: [
          {
            number: '01',
            title: { en: '  ', es: 'B' },
            description: { en: 'C', es: 'D' },
          },
        ],
      },
      { ...validCapabilitiesContent, extra: 'unexpected' },
      {
        capabilities: [
          { ...validCapabilitiesContent.capabilities[0], extra: 'unexpected' },
        ],
      },
    ];
    for (const invalid of invalidCases) {
      expect(capabilitiesContentSchema.safeParse(invalid).success).toBe(false);
    }
  });
});

describe('stackContentSchema', () => {
  test('accepts valid stack groups', () => {
    expect(stackContentSchema.safeParse(validStackContent).success).toBe(true);
  });

  test('rejects missing fields, empty items, empty bilinguals, and unknown keys', () => {
    const invalidCases: unknown[] = [
      {},
      {
        groups: [
          { id: '', label: { en: 'Cloud', es: 'Nube' }, items: ['AWS'] },
        ],
      },
      {
        groups: [
          { id: 'cloud', label: { en: '', es: 'Nube' }, items: ['AWS'] },
        ],
      },
      {
        groups: [
          { id: 'cloud', label: { en: 'Cloud', es: 'Nube' }, items: ['  '] },
        ],
      },
      { ...validStackContent, extra: 'unexpected' },
      {
        groups: [{ ...validStackContent.groups[0], extra: 'unexpected' }],
      },
    ];
    for (const invalid of invalidCases) {
      expect(stackContentSchema.safeParse(invalid).success).toBe(false);
    }
  });
});

describe('sectorsContentSchema', () => {
  test('accepts valid sectors list', () => {
    expect(sectorsContentSchema.safeParse(validSectorsContent).success).toBe(
      true,
    );
  });

  test('rejects missing fields, empty bilinguals, and unknown keys', () => {
    const invalidCases: unknown[] = [
      {},
      {
        sectors: [
          {
            id: '  ',
            title: { en: 'Fin', es: 'Fin' },
            description: { en: 'Desc', es: 'Desc' },
          },
        ],
      },
      {
        sectors: [
          {
            id: 'fin',
            title: { en: 'Fin', es: 'Fin' },
            description: { en: '', es: 'Desc' },
          },
        ],
      },
      { ...validSectorsContent, extra: 'unexpected' },
      {
        sectors: [{ ...validSectorsContent.sectors[0], extra: 'unexpected' }],
      },
    ];
    for (const invalid of invalidCases) {
      expect(sectorsContentSchema.safeParse(invalid).success).toBe(false);
    }
  });
});

describe('filtersContentSchema', () => {
  test('accepts valid filters with matching defaultFilterId', () => {
    expect(filtersContentSchema.safeParse(validFiltersContent).success).toBe(
      true,
    );
  });

  test('rejects duplicate ids, unknown defaultFilterId, invalid fields, and unknown keys', () => {
    const invalidCases: unknown[] = [
      {},
      {
        defaultFilterId: 'nonexistent',
        filters: validFiltersContent.filters,
      },
      {
        defaultFilterId: 'all',
        filters: [],
      },
      {
        defaultFilterId: 'fin',
        filters: [
          { id: 'fin', label: { en: 'Financial', es: 'Financiero' } },
          { id: 'fin', label: { en: 'Finance', es: 'Finanzas' } },
        ],
      },
      {
        defaultFilterId: 'all',
        filters: [
          {
            id: 'all',
            label: { en: 'All', es: 'Todos' },
            matchesAll: 'true',
          },
        ],
      },
      {
        defaultFilterId: 'all',
        filters: [{ id: 'all', label: { en: '', es: 'Todos' } }],
      },
      { ...validFiltersContent, extra: 'unexpected' },
      {
        ...validFiltersContent,
        filters: [{ ...validFiltersContent.filters[0], extra: 'unexpected' }],
      },
    ];
    for (const invalid of invalidCases) {
      expect(filtersContentSchema.safeParse(invalid).success).toBe(false);
    }
  });
});

describe('methodologyContentSchema', () => {
  test('accepts valid methodology block', () => {
    expect(
      methodologyContentSchema.safeParse(validMethodologyContent).success,
    ).toBe(true);
  });

  test('rejects missing fields, empty tools/bilinguals, and unknown keys', () => {
    const invalidCases: unknown[] = [
      { ...validMethodologyContent, index: undefined },
      { ...validMethodologyContent, tools: ['   '] },
      {
        ...validMethodologyContent,
        body: { en: 'Body', es: '' },
      },
      {
        ...validMethodologyContent,
        terminal: { ...validMethodologyContent.terminal, command: '' },
      },
      {
        ...validMethodologyContent,
        terminal: {
          ...validMethodologyContent.terminal,
          done: [{ en: '', es: 'hecho' }],
        },
      },
      { ...validMethodologyContent, extra: 'unexpected' },
      {
        ...validMethodologyContent,
        terminal: {
          ...validMethodologyContent.terminal,
          extra: 'unexpected',
        },
      },
    ];
    for (const invalid of invalidCases) {
      expect(methodologyContentSchema.safeParse(invalid).success).toBe(false);
    }
  });
});

describe('contactContentSchema', () => {
  test('accepts valid contact block', () => {
    expect(contactContentSchema.safeParse(validContactContent).success).toBe(
      true,
    );
  });

  test('rejects missing fields, non-boolean external, empty strings, and unknown keys', () => {
    const invalidCases: unknown[] = [
      { ...validContactContent, title: undefined },
      {
        ...validContactContent,
        lead: { en: 'Reach out', es: '  ' },
      },
      {
        ...validContactContent,
        links: [
          {
            id: 'github',
            href: 'https://github.com/atlasfoo',
            label: 'github/atlasfoo',
            external: 'true',
          },
        ],
      },
      {
        ...validContactContent,
        links: [
          {
            id: '',
            href: 'https://github.com/atlasfoo',
            label: 'github/atlasfoo',
            external: true,
          },
        ],
      },
      { ...validContactContent, extra: 'unexpected' },
      {
        ...validContactContent,
        links: [{ ...validContactContent.links[0], extra: 'unexpected' }],
      },
    ];
    for (const invalid of invalidCases) {
      expect(contactContentSchema.safeParse(invalid).success).toBe(false);
    }
  });
});

describe('homeFileSchema', () => {
  test('accepts every valid Home editorial block', () => {
    const validBlocks = [
      validSiteContent,
      validHeroContent,
      validSectionsContent,
      validCapabilitiesContent,
      validStackContent,
      validSectorsContent,
      validFiltersContent,
      validMethodologyContent,
      validContactContent,
    ];
    for (const block of validBlocks) {
      expect(homeFileSchema.safeParse(block).success).toBe(true);
    }
  });

  test('rejects empty objects, unknown top-level keys, and malformed structures', () => {
    const invalidCases: unknown[] = [
      {},
      { ...validSiteContent, unexpected: true },
      { ...validHeroContent, unexpected: true },
      { ...validFiltersContent, defaultFilterId: 'missing' },
      { seo: validSiteContent.seo },
      'not-an-object',
    ];
    for (const invalid of invalidCases) {
      expect(homeFileSchema.safeParse(invalid).success).toBe(false);
    }
  });
});

describe('projectSchema', () => {
  test('accepts valid project entries including order 0', () => {
    expect(projectSchema.safeParse(validProject).success).toBe(true);
    expect(projectSchema.safeParse({ ...validProject, order: 4 }).success).toBe(
      true,
    );
  });

  test('rejects negative/decimal order, empty tags/stack, and empty bilingual strings', () => {
    const invalidCases: unknown[] = [
      { ...validProject, order: -1 },
      { ...validProject, order: 1.5 },
      { ...validProject, order: '0' },
      { ...validProject, name: '   ' },
      { ...validProject, tags: [] },
      { ...validProject, tags: [''] },
      { ...validProject, stack: [] },
      { ...validProject, stack: ['   '] },
      { ...validProject, kind: { en: '', es: 'Billetera' } },
      { ...validProject, description: { en: 'Wallet', es: '  ' } },
      { ...validProject, tags: undefined },
    ];
    for (const invalid of invalidCases) {
      expect(projectSchema.safeParse(invalid).success).toBe(false);
    }
  });
});

describe('certificationSchema', () => {
  test('accepts minimal required fields and full optional certification entries', () => {
    const minimalPublished = {
      order: 0,
      published: true,
      name: 'AWS Certified Solutions Architect',
      issuer: 'Amazon Web Services',
    };
    const minimalDraft = {
      order: 1,
      published: false,
      name: 'Scrum Foundation Professional Certification',
      issuer: 'CertiProf',
    };
    const fullCert = {
      order: 0,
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
      expires: '2027-03',
      status: { en: 'Active · Verifiable', es: 'Vigente · Verificable' },
      credential: {
        label: { en: 'View credential', es: 'Ver credencial' },
        href: 'https://www.credly.com/badges/example',
      },
    };

    expect(certificationSchema.safeParse(minimalPublished).success).toBe(true);
    expect(certificationSchema.safeParse(minimalDraft).success).toBe(true);
    expect(certificationSchema.safeParse(fullCert).success).toBe(true);
  });

  test('accepts Pages CMS Date values for issued and expires as UTC YYYY-MM-DD strings', () => {
    const result = certificationSchema.safeParse({
      order: 1,
      published: true,
      name: 'AWS Certified Solutions Architect Associate',
      issuer: 'Amazon Web Services',
      issued: new Date(Date.UTC(2026, 0, 3)),
      expires: new Date(Date.UTC(2029, 0, 3)),
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.issued).toBe('2026-01-03');
      expect(result.data.expires).toBe('2029-01-03');
    }
  });

  test('rejects missing published, invalid order, and malformed dates', () => {
    const base = {
      order: 0,
      published: true,
      name: 'AWS Certified Solutions Architect',
      issuer: 'Amazon Web Services',
    };
    const invalidCases: unknown[] = [
      { order: 0, name: base.name, issuer: base.issuer },
      { ...base, published: 'true' },
      { ...base, order: -1 },
      { ...base, order: 0.5 },
      { ...base, name: '' },
      { ...base, issuer: '   ' },
      { ...base, issued: '2024-13-01' },
      { ...base, issued: '2024-00-01' },
      { ...base, issued: 'not-a-date' },
      { ...base, issued: '24-03-15' },
      { ...base, expires: '2027-13' },
      { ...base, expires: '' },
      { ...base, issued: new Date(Number.NaN) },
      { ...base, expires: new Date(Number.NaN) },
      { ...base, status: { en: 'Active', es: '' } },
      { ...base, badge: { top: '', bottom: 'CERTIFIED' } },
      {
        ...base,
        credential: {
          label: { en: '', es: 'Ver credencial' },
          href: 'https://www.credly.com/badges/example',
        },
      },
    ];
    for (const invalid of invalidCases) {
      expect(certificationSchema.safeParse(invalid).success).toBe(false);
    }
  });
});

describe('blogPostSchema', () => {
  test('accepts Date or ISO string publishedAt and applies tags/draft defaults', () => {
    const fromString = blogPostSchema.safeParse({
      title: 'Resilient systems on AWS',
      description: 'Patterns for predictable failure recovery.',
      publishedAt: '2026-11-30',
    });
    expect(fromString.success).toBe(true);
    if (fromString.success) {
      expect(fromString.data.tags).toEqual([]);
      expect(fromString.data.draft).toBe(true);
      expect(fromString.data.publishedAt).toBeInstanceOf(Date);
    }

    const fromDate = blogPostSchema.safeParse({
      title: 'Sistemas resilientes en AWS',
      description: 'Patrones para recuperación predecible ante fallos.',
      publishedAt: new Date('2026-11-30T00:00:00.000Z'),
    });
    expect(fromDate.success).toBe(true);
    if (fromDate.success) {
      expect(fromDate.data.publishedAt).toBeInstanceOf(Date);
    }
  });

  test('accepts all optional blog post fields', () => {
    const result = blogPostSchema.safeParse({
      title: 'Event-driven billing',
      description: 'Idempotency and outbox patterns at scale.',
      publishedAt: '2026-11-30',
      updatedAt: '2026-12-01',
      tags: ['aws', 'architecture'],
      draft: false,
      cover: '/blog/event-driven-billing.png',
      translationKey: 'event-driven-billing',
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.tags).toEqual(['aws', 'architecture']);
      expect(result.data.draft).toBe(false);
      expect(result.data.updatedAt).toBeInstanceOf(Date);
      expect(result.data.cover).toBe('/blog/event-driven-billing.png');
      expect(result.data.translationKey).toBe('event-driven-billing');
    }
  });

  test('rejects missing required fields and invalid publishedAt/updatedAt (including null, 0, empty)', () => {
    const base = {
      title: 'Resilient systems on AWS',
      description: 'Patterns for predictable failure recovery.',
      publishedAt: '2026-11-30',
    };
    const invalidCases: unknown[] = [
      { description: base.description, publishedAt: base.publishedAt },
      { title: base.title, publishedAt: base.publishedAt },
      { title: base.title, description: base.description },
      { ...base, title: '   ' },
      { ...base, description: '' },
      { ...base, publishedAt: null },
      { ...base, publishedAt: 0 },
      { ...base, publishedAt: '' },
      { ...base, publishedAt: '   ' },
      { ...base, publishedAt: 'not-a-date' },
      { ...base, updatedAt: null },
      { ...base, updatedAt: 0 },
      { ...base, updatedAt: '' },
      { ...base, updatedAt: 'not-a-date' },
      { ...base, draft: 'false' },
      { ...base, tags: [123] },
    ];
    for (const invalid of invalidCases) {
      expect(blogPostSchema.safeParse(invalid).success).toBe(false);
    }
  });
});

describe('assertProjectFilterReferences', () => {
  test('does not throw when every project tag matches a configured filter id', () => {
    expect(() =>
      assertProjectFilterReferences(
        [validProject],
        validFiltersContent.filters,
      ),
    ).not.toThrow();

    expect(() =>
      assertProjectFilterReferences([], validFiltersContent.filters),
    ).not.toThrow();
  });

  test('throws an Error naming the project and missing tag when a tag has no filter', () => {
    const projectWithUnknownTag = {
      ...validProject,
      name: 'OrphanProject',
      tags: ['pay', 'missing-filter'],
    };

    let caught: unknown;
    try {
      assertProjectFilterReferences(
        [projectWithUnknownTag],
        validFiltersContent.filters,
      );
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(Error);
    if (caught instanceof Error) {
      expect(caught.message).toContain('OrphanProject');
      expect(caught.message).toContain('missing-filter');
    }
  });

  test('throws an Error naming the project and tag when filters are empty', () => {
    let caught: unknown;
    try {
      assertProjectFilterReferences([validProject], []);
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(Error);
    if (caught instanceof Error) {
      expect(caught.message).toContain('Poket');
      expect(caught.message).toContain('pay');
    }
  });
});
