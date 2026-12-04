import { getCollection } from 'astro:content';
import {
  assertProjectFilterReferences,
  type Bilingual,
  type Capability,
  type CertificationEntry,
  type ContactCopy,
  capabilitiesContentSchema,
  certificationSchema,
  contactContentSchema,
  type FilterDef,
  type FooterCopy,
  filtersContentSchema,
  type HeroCopy,
  heroContentSchema,
  type MethodologyCopy,
  methodologyContentSchema,
  type NavLabels,
  type ProjectEntry,
  projectSchema,
  type SectionCopy,
  type Sector,
  type SeoCopy,
  type StackGroup,
  sectionsContentSchema,
  sectorsContentSchema,
  siteContentSchema,
  stackContentSchema,
  type TerminalLine,
} from './schemas';

/**
 * Raw collection payloads passed into `assembleHomepageContent` before per-entry
 * schema validation, filtering, and deterministic sorting.
 */
export interface RawHomepageEntries {
  homeEntries: ReadonlyArray<{ id: string; data: unknown }>;
  projects: readonly unknown[];
  certifications: readonly unknown[];
}

/**
 * Validated, ordered homepage content assembled from the `home`, `projects`,
 * and `certifications` Astro content collections.
 */
export interface HomepageContent {
  seo: SeoCopy;
  nav: NavLabels;
  footer: FooterCopy;
  hero: HeroCopy;
  terminalTitle: string;
  terminalLines: readonly TerminalLine[];
  sections: SectionCopy;
  projectsEmptyState: Bilingual;
  certTag: Bilingual;
  capabilities: readonly Capability[];
  stackGroups: readonly StackGroup[];
  sectors: readonly Sector[];
  defaultFilterId: string;
  filters: readonly FilterDef[];
  projects: readonly ProjectEntry[];
  methodology: MethodologyCopy;
  certifications: readonly CertificationEntry[];
  contact: ContactCopy;
}

function requireHomeEntry<T>(
  entries: ReadonlyMap<string, unknown>,
  id: string,
  schema: { parse: (input: unknown) => T },
): T {
  if (!entries.has(id)) {
    throw new Error(`Missing required home content entry "${id}"`);
  }
  return schema.parse(entries.get(id));
}

function sortByOrderThenName<T extends { order: number; name: string }>(
  items: readonly T[],
): T[] {
  return [...items].sort(
    (a, b) => a.order - b.order || a.name.localeCompare(b.name),
  );
}

/**
 * Validates raw `home`, `projects`, and `certifications` collection payloads,
 * filters unpublished certifications, checks project-to-filter references,
 * and returns a deterministically sorted `HomepageContent` object without
 * mutating caller inputs.
 */
export function assembleHomepageContent(
  raw: RawHomepageEntries,
): HomepageContent {
  const entryMap = new Map<string, unknown>();
  for (const entry of raw.homeEntries) {
    entryMap.set(entry.id, entry.data);
  }

  const site = requireHomeEntry(entryMap, 'site', siteContentSchema);
  const hero = requireHomeEntry(entryMap, 'hero', heroContentSchema);
  const sectionsEntry = requireHomeEntry(
    entryMap,
    'sections',
    sectionsContentSchema,
  );
  const capabilitiesEntry = requireHomeEntry(
    entryMap,
    'capabilities',
    capabilitiesContentSchema,
  );
  const stackEntry = requireHomeEntry(entryMap, 'stack', stackContentSchema);
  const sectorsEntry = requireHomeEntry(
    entryMap,
    'sectors',
    sectorsContentSchema,
  );
  const filtersEntry = requireHomeEntry(
    entryMap,
    'filters',
    filtersContentSchema,
  );
  const methodology = requireHomeEntry(
    entryMap,
    'methodology',
    methodologyContentSchema,
  );
  const contact = requireHomeEntry(entryMap, 'contact', contactContentSchema);

  const projects = sortByOrderThenName(
    raw.projects.map((entry) => projectSchema.parse(entry)),
  );
  assertProjectFilterReferences(projects, filtersEntry.filters);

  const certifications = sortByOrderThenName(
    raw.certifications
      .map((entry) => certificationSchema.parse(entry))
      .filter((cert) => cert.published === true),
  );

  return {
    seo: site.seo,
    nav: site.nav,
    footer: site.footer,
    hero: hero.hero,
    terminalTitle: hero.terminalTitle,
    terminalLines: hero.terminalLines,
    sections: {
      architecture: sectionsEntry.architecture,
      capabilities: sectionsEntry.capabilities,
      stack: sectionsEntry.stack,
      sectors: sectionsEntry.sectors,
      projects: sectionsEntry.projects,
    },
    projectsEmptyState: sectionsEntry.projectsEmptyState,
    certTag: sectionsEntry.certTag,
    capabilities: capabilitiesEntry.capabilities,
    stackGroups: stackEntry.groups,
    sectors: sectorsEntry.sectors,
    defaultFilterId: filtersEntry.defaultFilterId,
    filters: filtersEntry.filters,
    projects,
    methodology,
    certifications,
    contact,
  };
}

/**
 * Loads and assembles all homepage content directly from `src/content/` via
 * Astro's `astro:content` collection API.
 */
export async function loadHomepageContent(): Promise<HomepageContent> {
  const [homeEntries, projectEntries, certificationEntries] = await Promise.all(
    [
      getCollection('home'),
      getCollection('projects'),
      getCollection('certifications'),
    ],
  );

  return assembleHomepageContent({
    homeEntries,
    projects: projectEntries.map((entry) => entry.data),
    certifications: certificationEntries.map((entry) => entry.data),
  });
}
