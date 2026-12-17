import { z } from 'astro/zod';

/* ------------------------------------------------------------------ */
/* Primitive schemas                                                   */
/* ------------------------------------------------------------------ */

/**
 * Validates a string containing at least one non-whitespace character while
 * preserving leading/trailing whitespace (e.g. terminal indentation).
 */
export const nonEmptyStringSchema = z
  .string()
  .refine((value) => value.trim().length > 0, {
    message: 'Value must be a non-empty string',
  });

/** Strict bilingual `{ en, es }` copy pair schema. */
export const bilingualSchema = z
  .object({
    en: nonEmptyStringSchema,
    es: nonEmptyStringSchema,
  })
  .strict();

/**
 * Validates ISO calendar month (`YYYY-MM`) or date (`YYYY-MM-DD`) strings.
 * A `Date` (Pages CMS unquoted YAML date at UTC midnight) is formatted from
 * UTC calendar fields; the output is always a string.
 */
export const isoDateStringSchema = z
  .union([z.string(), z.date()])
  .transform((value) => {
    if (!(value instanceof Date)) return value;
    const year = String(value.getUTCFullYear()).padStart(4, '0');
    const month = String(value.getUTCMonth() + 1).padStart(2, '0');
    const day = String(value.getUTCDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  })
  .pipe(
    z
      .string()
      .regex(
        /^\d{4}-(0[1-9]|1[0-2])(?:-(0[1-9]|[12]\d|3[01]))?$/,
        'Expected ISO date YYYY-MM or YYYY-MM-DD',
      ),
  );

/**
 * Parses a valid `Date` or non-empty date string into a `Date`, rejecting
 * empty strings, whitespace, `0`, `null`, `undefined`, and invalid dates.
 */
export const blogDateSchema = z
  .union([z.date(), nonEmptyStringSchema])
  .pipe(z.coerce.date());

/* ------------------------------------------------------------------ */
/* Home editorial block schemas                                        */
/* ------------------------------------------------------------------ */

const seoCopySchema = z
  .object({
    title: nonEmptyStringSchema,
    description: nonEmptyStringSchema,
  })
  .strict();

const navLinkSchema = z
  .object({
    id: nonEmptyStringSchema,
    href: nonEmptyStringSchema,
    label: bilingualSchema,
  })
  .strict();

const navLabelsSchema = z
  .object({
    brand: nonEmptyStringSchema,
    links: z.array(navLinkSchema),
    status: bilingualSchema,
    langToggle: bilingualSchema,
  })
  .strict();

const footerCopySchema = z
  .object({
    name: nonEmptyStringSchema,
    credit: bilingualSchema,
  })
  .strict();

/** Schema for `site.yaml` (SEO metadata, navigation labels, and footer). */
export const siteContentSchema = z
  .object({
    seo: seoCopySchema,
    nav: navLabelsSchema,
    footer: footerCopySchema,
  })
  .strict();

const heroCtaSchema = z
  .object({
    href: nonEmptyStringSchema,
    label: bilingualSchema,
  })
  .strict();

const heroStatSchema = z
  .object({
    id: nonEmptyStringSchema,
    value: nonEmptyStringSchema,
    label: bilingualSchema,
  })
  .strict();

const heroCopySchema = z
  .object({
    kicker: bilingualSchema,
    title: bilingualSchema,
    subtitle: bilingualSchema,
    ctaPrimary: heroCtaSchema,
    ctaSecondary: heroCtaSchema,
    stats: z.array(heroStatSchema),
  })
  .strict();

const terminalToneSchema = z.enum([
  'prompt',
  'success',
  'identity',
  'highlight',
  'muted',
]);

const terminalLineSchema = z
  .object({
    tone: terminalToneSchema,
    en: nonEmptyStringSchema,
    es: nonEmptyStringSchema,
  })
  .strict();

/** Schema for `hero.yaml` (hero copy, CTAs, stats, and animated terminal). */
export const heroContentSchema = z
  .object({
    hero: heroCopySchema,
    terminalTitle: nonEmptyStringSchema,
    terminalLines: z.array(terminalLineSchema),
  })
  .strict();

/** Pages CMS writes `{}` when an optional bilingual field is left blank. */
function blankOptionalBilingual(value: unknown): unknown {
  if (
    typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value) &&
    Object.keys(value).length === 0
  ) {
    return undefined;
  }
  return value;
}

const optionalBilingualSchema = z.preprocess(
  blankOptionalBilingual,
  bilingualSchema.optional(),
);

const sectionHeaderSchema = z
  .object({
    index: nonEmptyStringSchema,
    tag: bilingualSchema,
    title: bilingualSchema,
    lead: optionalBilingualSchema,
    hint: optionalBilingualSchema,
  })
  .strict();

/** Schema for `sections.yaml` (section headers, empty state, and cert tag). */
export const sectionsContentSchema = z
  .object({
    architecture: sectionHeaderSchema,
    capabilities: sectionHeaderSchema,
    stack: sectionHeaderSchema,
    sectors: sectionHeaderSchema,
    projects: sectionHeaderSchema,
    projectsEmptyState: bilingualSchema,
    certTag: bilingualSchema,
  })
  .strict();

const capabilitySchema = z
  .object({
    number: nonEmptyStringSchema,
    title: bilingualSchema,
    description: bilingualSchema,
  })
  .strict();

/** Schema for `capabilities.yaml`. */
export const capabilitiesContentSchema = z
  .object({
    capabilities: z.array(capabilitySchema).min(1),
  })
  .strict();

const stackGroupSchema = z
  .object({
    id: nonEmptyStringSchema,
    label: bilingualSchema,
    items: z.array(nonEmptyStringSchema).min(1),
  })
  .strict();

/** Schema for `stack.yaml`. */
export const stackContentSchema = z
  .object({
    groups: z.array(stackGroupSchema),
  })
  .strict();

const sectorSchema = z
  .object({
    id: nonEmptyStringSchema,
    title: bilingualSchema,
    description: bilingualSchema,
  })
  .strict();

/** Schema for `sectors.yaml`. */
export const sectorsContentSchema = z
  .object({
    sectors: z.array(sectorSchema),
  })
  .strict();

const filterDefSchema = z
  .object({
    id: nonEmptyStringSchema,
    label: bilingualSchema,
    matchesAll: z.boolean().optional(),
  })
  .strict();

/**
 * Schema for `filters.yaml`, enforcing non-empty unique filter IDs and a valid
 * `defaultFilterId` reference.
 */
export const filtersContentSchema = z
  .object({
    defaultFilterId: nonEmptyStringSchema,
    filters: z.array(filterDefSchema).min(1),
  })
  .strict()
  .superRefine((data, ctx) => {
    const seenIds = new Set<string>();
    for (const [index, filter] of data.filters.entries()) {
      if (seenIds.has(filter.id)) {
        ctx.addIssue({
          code: 'custom',
          path: ['filters', index, 'id'],
          message: `Duplicate filter id "${filter.id}"`,
        });
      }
      seenIds.add(filter.id);
    }

    if (!seenIds.has(data.defaultFilterId)) {
      ctx.addIssue({
        code: 'custom',
        path: ['defaultFilterId'],
        message: `defaultFilterId "${data.defaultFilterId}" does not match any filter id`,
      });
    }
  });

const methodologyTerminalSchema = z
  .object({
    command: nonEmptyStringSchema,
    comment: bilingualSchema,
    done: z.array(bilingualSchema),
    running: bilingualSchema,
  })
  .strict();

/** Schema for `methodology.yaml`. */
export const methodologyContentSchema = z
  .object({
    index: nonEmptyStringSchema,
    tag: bilingualSchema,
    title: bilingualSchema,
    body: bilingualSchema,
    tools: z.array(nonEmptyStringSchema),
    terminal: methodologyTerminalSchema,
  })
  .strict();

const contactLinkSchema = z
  .object({
    id: nonEmptyStringSchema,
    href: nonEmptyStringSchema,
    label: nonEmptyStringSchema,
    external: z.boolean(),
  })
  .strict();

/** Schema for `contact.yaml`. */
export const contactContentSchema = z
  .object({
    title: bilingualSchema,
    lead: bilingualSchema,
    links: z.array(contactLinkSchema),
  })
  .strict();

/** Discriminated union schema covering all 9 Home editorial YAML files. */
export const homeFileSchema = z.union([
  siteContentSchema,
  heroContentSchema,
  sectionsContentSchema,
  capabilitiesContentSchema,
  stackContentSchema,
  sectorsContentSchema,
  filtersContentSchema,
  methodologyContentSchema,
  contactContentSchema,
]);

/* ------------------------------------------------------------------ */
/* Collection schemas                                                  */
/* ------------------------------------------------------------------ */

/** Schema for entries in the `projects` YAML collection. */
export const projectSchema = z.object({
  order: z.number().int().nonnegative(),
  name: nonEmptyStringSchema,
  tags: z.array(nonEmptyStringSchema).min(1),
  stack: z.array(nonEmptyStringSchema).min(1),
  kind: bilingualSchema,
  description: bilingualSchema,
});

/** Schema for entries in the `certifications` YAML collection. */
export const certificationSchema = z.object({
  order: z.number().int().nonnegative(),
  published: z.boolean(),
  badge: z
    .object({
      top: nonEmptyStringSchema,
      bottom: nonEmptyStringSchema,
    })
    .optional(),
  image: nonEmptyStringSchema.optional(),
  name: nonEmptyStringSchema,
  issuer: nonEmptyStringSchema,
  dates: z
    .object({
      issued: bilingualSchema,
      expires: bilingualSchema,
    })
    .optional(),
  issued: isoDateStringSchema.optional(),
  expires: isoDateStringSchema.optional(),
  status: bilingualSchema.optional(),
  credential: z
    .object({
      label: bilingualSchema,
      href: nonEmptyStringSchema,
    })
    .optional(),
});

/** Schema for frontmatter in the `blog` Markdown/MDX collection. */
export const blogPostSchema = z.object({
  title: nonEmptyStringSchema,
  description: nonEmptyStringSchema,
  publishedAt: blogDateSchema,
  updatedAt: blogDateSchema.optional(),
  tags: z.array(nonEmptyStringSchema).default([]),
  draft: z.boolean().default(true),
  cover: nonEmptyStringSchema.optional(),
  translationKey: nonEmptyStringSchema.optional(),
});

/* ------------------------------------------------------------------ */
/* Shared TypeScript types                                             */
/* ------------------------------------------------------------------ */

/** A translatable string in both supported languages (`en` and `es`). */
export type Bilingual = z.infer<typeof bilingualSchema>;

/** SEO metadata for the site document head. */
export type SeoCopy = z.infer<typeof seoCopySchema>;

/** Navigation anchor item. */
export type NavLink = z.infer<typeof navLinkSchema>;

/** Navigation bar brand, links, availability status, and toggle labels. */
export interface NavLabels {
  brand: string;
  links: readonly NavLink[];
  status: Bilingual;
  langToggle: Bilingual;
}

/** Footer identity and credit copy. */
export type FooterCopy = z.infer<typeof footerCopySchema>;

/** Parsed `site.yaml` content block. */
export interface SiteContent {
  seo: SeoCopy;
  nav: NavLabels;
  footer: FooterCopy;
}

/** Hero highlight metric tile. */
export type HeroStat = z.infer<typeof heroStatSchema>;

/** Hero section copy, CTAs, and summary stats. */
export interface HeroCopy {
  kicker: Bilingual;
  title: Bilingual;
  subtitle: Bilingual;
  ctaPrimary: { href: string; label: Bilingual };
  ctaSecondary: { href: string; label: Bilingual };
  stats: readonly HeroStat[];
}

/** Visual tone for an animated hero terminal line. */
export type TerminalTone = z.infer<typeof terminalToneSchema>;

/** Bilingual terminal output line paired with a visual tone. */
export type TerminalLine = z.infer<typeof terminalLineSchema>;

/** Parsed `hero.yaml` content block. */
export interface HeroContent {
  hero: HeroCopy;
  terminalTitle: string;
  terminalLines: readonly TerminalLine[];
}

/** Reusable numbered section header block. */
export type SectionHeader = z.infer<typeof sectionHeaderSchema>;

/** Core homepage section header map (`architecture` through `projects`). */
export type SectionCopy = Pick<
  SectionsContent,
  'architecture' | 'capabilities' | 'stack' | 'sectors' | 'projects'
>;

/** Parsed `sections.yaml` content block. */
export type SectionsContent = z.infer<typeof sectionsContentSchema>;

/** Individual capability card data. */
export type Capability = z.infer<typeof capabilitySchema>;

/** Parsed `capabilities.yaml` content block. */
export interface CapabilitiesContent {
  capabilities: readonly Capability[];
}

/** Technology stack category and its listed tools. */
export interface StackGroup {
  id: string;
  label: Bilingual;
  items: readonly string[];
}

/** Parsed `stack.yaml` content block. */
export interface StackContent {
  groups: readonly StackGroup[];
}

/** Industry/domain sector card data. */
export type Sector = z.infer<typeof sectorSchema>;

/** Parsed `sectors.yaml` content block. */
export interface SectorsContent {
  sectors: readonly Sector[];
}

/** Project filter button definition. */
export type FilterDef = z.infer<typeof filterDefSchema>;

/** Parsed `filters.yaml` content block. */
export interface FiltersContent {
  defaultFilterId: string;
  filters: readonly FilterDef[];
}

/** Displayable project shape shared with UI components. */
export interface Project {
  name: string;
  tags: string[];
  stack: readonly string[];
  kind: Bilingual;
  description: Bilingual;
}

/** Parsed `projects` collection entry including sort `order`. */
export type ProjectEntry = z.infer<typeof projectSchema>;

/** Parsed `methodology.yaml` content block. */
export interface MethodologyCopy {
  index: string;
  tag: Bilingual;
  title: Bilingual;
  body: Bilingual;
  tools: readonly string[];
  terminal: {
    command: string;
    comment: Bilingual;
    done: readonly Bilingual[];
    running: Bilingual;
  };
}

/** Displayable certification shape shared with UI components. */
export type CertCopy = Omit<CertificationEntry, 'order' | 'published'>;

/** Parsed `certifications` collection entry including `order` and `published`. */
export type CertificationEntry = z.infer<typeof certificationSchema>;

/** Contact action link item. */
export type ContactLink = z.infer<typeof contactLinkSchema>;

/** Parsed `contact.yaml` content block. */
export interface ContactCopy {
  title: Bilingual;
  lead: Bilingual;
  links: readonly ContactLink[];
}

/** Union of all parsed Home editorial content blocks. */
export type HomeFileContent =
  | SiteContent
  | HeroContent
  | SectionsContent
  | CapabilitiesContent
  | StackContent
  | SectorsContent
  | FiltersContent
  | MethodologyCopy
  | ContactCopy;

/** Parsed `blog` post frontmatter entry. */
export type BlogPost = z.infer<typeof blogPostSchema>;

/* ------------------------------------------------------------------ */
/* Referential validation                                              */
/* ------------------------------------------------------------------ */

/**
 * Ensures every project tag references a defined filter ID.
 *
 * @throws {Error} Naming the offending project and unknown tag.
 */
export function assertProjectFilterReferences(
  projects: readonly Pick<Project, 'name' | 'tags'>[],
  filters: readonly Pick<FilterDef, 'id'>[],
): void {
  const validFilterIds = new Set(filters.map((filter) => filter.id));
  for (const project of projects) {
    for (const tag of project.tags) {
      if (!validFilterIds.has(tag)) {
        throw new Error(
          `Project "${project.name}" references unknown filter tag "${tag}"`,
        );
      }
    }
  }
}
