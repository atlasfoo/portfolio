import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import lint from '@commitlint/lint';
import load from '@commitlint/load';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { blogPostSchema, certificationSchema, projectSchema } from './schemas';

/**
 * Failing-first (TDD red) consistency and commitlint tests for `.pages.yml`.
 *
 * Covers CMS-004 and CMS-006:
 *  - Structural validation of `media`, `components`, `content`, and
 *    `settings.commit.templates` (explicitly rejecting legacy `messages`).
 *  - Filesystem existence and kind checks (`file` vs `collection` / directory)
 *    without path traversal outside the repository root.
 *  - Dynamic alignment against every Home YAML file, `projects`,
 *    `certifications`, and bilingual `Blog (EN)` / `Blog (ES)` collections.
 *  - Validation of interpolated commit templates against
 *    `commitlint.config.mjs` (`@commitlint/config-conventional`, header <= 100).
 */

type CommitlintRules = Parameters<typeof lint>[1];
type CommitlintParserOpts = NonNullable<
  Parameters<typeof lint>[2]
>['parserOpts'];

interface ValidatePagesCmsOptions {
  rootDir: string;
  commitlintRules: CommitlintRules;
  commitlintParserOpts: CommitlintParserOpts;
}

type UnknownRecord = Record<string, unknown>;

const ROOT_DIR = resolve(fileURLToPath(new URL('../../..', import.meta.url)));
const PAGES_CMS_CONFIG_PATH = join(ROOT_DIR, '.pages.yml');
const COMMIT_OPERATIONS = ['create', 'update', 'delete', 'rename'] as const;

const COMMIT_TOKEN_VALUES: Readonly<Record<string, string>> = {
  '{action}': 'update',
  '{path}': 'src/content/certifications/01-aws-saa.yaml',
  '{filename}': '01-aws-saa.yaml',
  '{oldPath}': 'src/content/certifications/01-aws-saa.yaml',
  '{newPath}': 'src/content/certifications/02-scrum-sfpc.yaml',
  '{oldFilename}': '01-aws-saa.yaml',
  '{newFilename}': '02-scrum-sfpc.yaml',
};

function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function resolveInsideRoot(rootDir: string, relPath: string): string | null {
  if (!isNonEmptyString(relPath)) return null;
  if (relPath.startsWith('/') || relPath.endsWith('/')) return null;

  const resolved = resolve(rootDir, relPath);
  const rel = relative(rootDir, resolved);
  if (!rel || rel.startsWith('..') || rel.includes(`..${'/'}`)) {
    return null;
  }
  return resolved;
}

function collectTopLevelFieldNames(fields: unknown): Set<string> {
  const names = new Set<string>();
  if (!Array.isArray(fields)) return names;
  for (const field of fields) {
    if (isRecord(field) && isNonEmptyString(field.name)) {
      names.add(field.name);
    }
  }
  return names;
}

function readYamlTopLevelKeys(filePath: string): string[] {
  const parsed: unknown = parse(readFileSync(filePath, 'utf8'));
  return isRecord(parsed) ? Object.keys(parsed) : [];
}

function validateMediaEntries(
  media: unknown,
  rootDir: string,
  errors: string[],
): Set<string> {
  const mediaNames = new Set<string>();
  if (!Array.isArray(media) || media.length === 0) {
    errors.push('Top-level "media" must be a non-empty array.');
    return mediaNames;
  }

  for (const [index, entry] of media.entries()) {
    if (!isRecord(entry)) {
      errors.push(`media[${index}] must be an object.`);
      continue;
    }

    const label = isNonEmptyString(entry.name)
      ? `media "${entry.name}"`
      : `media[${index}]`;

    if (!isNonEmptyString(entry.name)) {
      errors.push(`media[${index}] is missing a non-empty "name".`);
    } else if (mediaNames.has(entry.name)) {
      errors.push(`Duplicate media name "${entry.name}".`);
    } else {
      mediaNames.add(entry.name);
    }

    if (!isNonEmptyString(entry.output) || !entry.output.startsWith('/')) {
      errors.push(
        `${label} "output" must be a non-empty path starting with "/".`,
      );
    } else if (entry.output.length > 1 && entry.output.endsWith('/')) {
      errors.push(`${label} "output" must not end with "/".`);
    }

    if (!isNonEmptyString(entry.input)) {
      errors.push(`${label} is missing a non-empty "input" directory.`);
      continue;
    }

    const resolvedInput = resolveInsideRoot(rootDir, entry.input);
    if (!resolvedInput) {
      errors.push(
        `${label} "input" ("${entry.input}") must be a relative path inside the repository without leading or trailing slashes.`,
      );
      continue;
    }

    if (!existsSync(resolvedInput) || !statSync(resolvedInput).isDirectory()) {
      errors.push(
        `${label} "input" directory does not exist on disk: ${entry.input}`,
      );
    }
  }

  return mediaNames;
}

function inspectFieldTree(
  fields: unknown,
  ownerLabel: string,
  componentNames: ReadonlySet<string>,
  mediaNames: ReadonlySet<string>,
  errors: string[],
): void {
  if (!Array.isArray(fields) || fields.length === 0) {
    errors.push(`${ownerLabel} must declare a non-empty "fields" array.`);
    return;
  }

  for (const [index, field] of fields.entries()) {
    if (!isRecord(field)) {
      errors.push(`${ownerLabel}.fields[${index}] must be an object.`);
      continue;
    }

    const fieldLabel = isNonEmptyString(field.name)
      ? `${ownerLabel}.fields["${field.name}"]`
      : `${ownerLabel}.fields[${index}]`;

    if (!isNonEmptyString(field.name)) {
      errors.push(`${fieldLabel} is missing a non-empty "name".`);
    }

    const hasType = isNonEmptyString(field.type);
    const hasComponent = isNonEmptyString(field.component);
    if (!hasType && !hasComponent) {
      errors.push(`${fieldLabel} must declare either "type" or "component".`);
    }

    if (hasComponent && !componentNames.has(field.component as string)) {
      errors.push(
        `${fieldLabel} references unknown component "${String(field.component)}".`,
      );
    }

    if (isRecord(field.options) && typeof field.options.media === 'string') {
      if (!mediaNames.has(field.options.media)) {
        errors.push(
          `${fieldLabel} references unknown media library "${field.options.media}".`,
        );
      }
    }

    if (field.fields !== undefined) {
      inspectFieldTree(
        field.fields,
        fieldLabel,
        componentNames,
        mediaNames,
        errors,
      );
    }
  }
}

function validateComponents(
  components: unknown,
  mediaNames: ReadonlySet<string>,
  errors: string[],
): Set<string> {
  const componentNames = new Set<string>();
  if (!isRecord(components)) {
    errors.push('Top-level "components" must be an object.');
    return componentNames;
  }

  for (const [name, definition] of Object.entries(components)) {
    if (!isRecord(definition)) {
      errors.push(`Component "${name}" must be an object.`);
      continue;
    }
    componentNames.add(name);
    if (!isNonEmptyString(definition.type)) {
      errors.push(`Component "${name}" must declare a "type".`);
    }
  }

  for (const [name, definition] of Object.entries(components)) {
    if (!isRecord(definition)) continue;
    if (definition.fields !== undefined || definition.type === 'object') {
      inspectFieldTree(
        definition.fields,
        `components.${name}`,
        componentNames,
        mediaNames,
        errors,
      );
    }
  }

  for (const requiredComponent of ['bilingual', 'bilingualText'] as const) {
    const def = components[requiredComponent];
    if (!isRecord(def) || def.type !== 'object') {
      errors.push(
        `Required component "${requiredComponent}" with type "object" is missing.`,
      );
      continue;
    }
    const fieldNames = collectTopLevelFieldNames(def.fields);
    if (!fieldNames.has('es') || !fieldNames.has('en')) {
      errors.push(
        `Component "${requiredComponent}" must define both "es" and "en" fields.`,
      );
    }
  }

  return componentNames;
}

function validateContentEntries(
  content: unknown,
  rootDir: string,
  componentNames: ReadonlySet<string>,
  mediaNames: ReadonlySet<string>,
  errors: string[],
): Map<string, UnknownRecord> {
  const byPath = new Map<string, UnknownRecord>();
  const seenNames = new Set<string>();

  if (!Array.isArray(content) || content.length === 0) {
    errors.push('Top-level "content" must be a non-empty array.');
    return byPath;
  }

  for (const [index, entry] of content.entries()) {
    if (!isRecord(entry)) {
      errors.push(`content[${index}] must be an object.`);
      continue;
    }

    const label = isNonEmptyString(entry.name)
      ? `content "${entry.name}"`
      : `content[${index}]`;

    if (!isNonEmptyString(entry.name)) {
      errors.push(`content[${index}] is missing a non-empty "name".`);
    } else if (seenNames.has(entry.name)) {
      errors.push(`Duplicate content entry name "${entry.name}".`);
    } else {
      seenNames.add(entry.name);
    }

    if (entry.type !== 'file' && entry.type !== 'collection') {
      errors.push(`${label} "type" must be "file" or "collection".`);
    }

    if (!isNonEmptyString(entry.format)) {
      errors.push(`${label} is missing a non-empty "format".`);
    }

    if (!isNonEmptyString(entry.path)) {
      errors.push(`${label} is missing a non-empty "path".`);
    } else {
      const resolvedPath = resolveInsideRoot(rootDir, entry.path);
      if (!resolvedPath) {
        errors.push(
          `${label} "path" ("${entry.path}") must be a relative path inside the repository without leading or trailing slashes.`,
        );
      } else if (!existsSync(resolvedPath)) {
        errors.push(`${label} path does not exist on disk: ${entry.path}`);
      } else {
        const stats = statSync(resolvedPath);
        if (entry.type === 'file' && !stats.isFile()) {
          errors.push(
            `${label} declares type "file" but "${entry.path}" is not a file.`,
          );
        }
        if (entry.type === 'collection' && !stats.isDirectory()) {
          errors.push(
            `${label} declares type "collection" but "${entry.path}" is not a directory.`,
          );
        }
      }

      if (byPath.has(entry.path)) {
        errors.push(`Duplicate content path "${entry.path}".`);
      } else {
        byPath.set(entry.path, entry);
      }
    }

    inspectFieldTree(entry.fields, label, componentNames, mediaNames, errors);
  }

  return byPath;
}

function validateExpectedFields(
  entry: UnknownRecord,
  expectedKeys: Iterable<string>,
  entryDescription: string,
  errors: string[],
): void {
  const actualFields = collectTopLevelFieldNames(entry.fields);
  for (const key of expectedKeys) {
    if (!actualFields.has(key)) {
      errors.push(
        `${entryDescription} (${String(entry.path)}) is missing field "${key}".`,
      );
    }
  }
}

function validateRepositoryCoverage(
  rawConfig: UnknownRecord,
  byPath: ReadonlyMap<string, UnknownRecord>,
  rootDir: string,
  errors: string[],
): void {
  const mediaList = Array.isArray(rawConfig.media) ? rawConfig.media : [];
  for (const expectedMedia of [
    { name: 'certs', input: 'public/certs', output: '/certs' },
    { name: 'blog', input: 'public/blog', output: '/blog' },
  ]) {
    const match = mediaList.find(
      (item) => isRecord(item) && item.name === expectedMedia.name,
    );
    if (
      !isRecord(match) ||
      match.input !== expectedMedia.input ||
      match.output !== expectedMedia.output
    ) {
      errors.push(
        `Missing or mismatched media library "${expectedMedia.name}" (${expectedMedia.input} -> ${expectedMedia.output}).`,
      );
    }
  }

  const homeDir = resolve(rootDir, 'src/content/home');
  const homeFiles = existsSync(homeDir)
    ? readdirSync(homeDir)
        .filter((file) => file.endsWith('.yaml'))
        .sort()
    : [];

  if (homeFiles.length === 0) {
    errors.push('No Home YAML files found in src/content/home.');
  }

  for (const file of homeFiles) {
    const relPath = `src/content/home/${file}`;
    const entry = byPath.get(relPath);
    if (!entry) {
      errors.push(`Missing content file mapping for "${relPath}".`);
      continue;
    }
    if (entry.type !== 'file' || entry.format !== 'yaml') {
      errors.push(
        `Content entry "${relPath}" must use type "file" and format "yaml".`,
      );
    }
    const yamlKeys = readYamlTopLevelKeys(join(homeDir, file));
    validateExpectedFields(entry, yamlKeys, `Home file "${file}"`, errors);
  }

  const projectsEntry = byPath.get('src/content/projects');
  if (!projectsEntry) {
    errors.push('Missing content collection for "src/content/projects".');
  } else {
    if (
      projectsEntry.type !== 'collection' ||
      projectsEntry.format !== 'yaml'
    ) {
      errors.push(
        'Collection "src/content/projects" must use type "collection" and format "yaml".',
      );
    }
    const projectKeys = new Set<string>(Object.keys(projectSchema.shape));
    const projectsDir = resolve(rootDir, 'src/content/projects');
    if (existsSync(projectsDir)) {
      for (const file of readdirSync(projectsDir).filter((f) =>
        f.endsWith('.yaml'),
      )) {
        for (const key of readYamlTopLevelKeys(join(projectsDir, file))) {
          projectKeys.add(key);
        }
      }
    }
    validateExpectedFields(
      projectsEntry,
      projectKeys,
      'Projects collection',
      errors,
    );
  }

  const certsEntry = byPath.get('src/content/certifications');
  if (!certsEntry) {
    errors.push('Missing content collection for "src/content/certifications".');
  } else {
    if (certsEntry.type !== 'collection' || certsEntry.format !== 'yaml') {
      errors.push(
        'Collection "src/content/certifications" must use type "collection" and format "yaml".',
      );
    }
    const certKeys = new Set<string>(Object.keys(certificationSchema.shape));
    const certsDir = resolve(rootDir, 'src/content/certifications');
    if (existsSync(certsDir)) {
      for (const file of readdirSync(certsDir).filter((f) =>
        f.endsWith('.yaml'),
      )) {
        for (const key of readYamlTopLevelKeys(join(certsDir, file))) {
          certKeys.add(key);
        }
      }
    }
    validateExpectedFields(
      certsEntry,
      certKeys,
      'Certifications collection',
      errors,
    );
  }

  const expectedBlogKeys = [...Object.keys(blogPostSchema.shape), 'body'];
  for (const blogSpec of [
    { path: 'src/content/blog/en', label: 'Blog (EN)' },
    { path: 'src/content/blog/es', label: 'Blog (ES)' },
  ]) {
    const blogEntry = byPath.get(blogSpec.path);
    if (!blogEntry) {
      errors.push(`Missing content collection for "${blogSpec.path}".`);
      continue;
    }
    if (
      blogEntry.type !== 'collection' ||
      blogEntry.format !== 'yaml-frontmatter'
    ) {
      errors.push(
        `Collection "${blogSpec.path}" must use type "collection" and format "yaml-frontmatter".`,
      );
    }
    if (blogEntry.label !== blogSpec.label) {
      errors.push(
        `Collection "${blogSpec.path}" must declare label "${blogSpec.label}".`,
      );
    }
    const excluded = Array.isArray(blogEntry.exclude) ? blogEntry.exclude : [];
    if (!excluded.includes('.gitkeep')) {
      errors.push(`Collection "${blogSpec.path}" must exclude ".gitkeep".`);
    }
    validateExpectedFields(
      blogEntry,
      expectedBlogKeys,
      `Collection "${blogSpec.label}"`,
      errors,
    );
  }
}

function interpolateCommitTemplate(
  template: string,
  operation: (typeof COMMIT_OPERATIONS)[number],
): string {
  let rendered = template;
  for (const [token, value] of Object.entries(COMMIT_TOKEN_VALUES)) {
    const replacement = token === '{action}' ? operation : value;
    rendered = rendered.replaceAll(token, replacement);
  }
  return rendered;
}

async function validateCommitTemplates(
  settings: unknown,
  options: ValidatePagesCmsOptions,
  errors: string[],
): Promise<void> {
  if (!isRecord(settings) || !isRecord(settings.commit)) {
    errors.push('Top-level "settings.commit" object is required.');
    return;
  }

  if ('messages' in settings.commit) {
    errors.push(
      'Invalid key "settings.commit.messages": Pages CMS requires "settings.commit.templates".',
    );
  }

  if (!isRecord(settings.commit.templates)) {
    errors.push('Missing "settings.commit.templates" object.');
    return;
  }

  const templates = settings.commit.templates;
  for (const operation of COMMIT_OPERATIONS) {
    const template = templates[operation];
    if (!isNonEmptyString(template)) {
      errors.push(
        `Missing or empty commit template for operation "${operation}" under settings.commit.templates.`,
      );
      continue;
    }

    const rendered = interpolateCommitTemplate(template, operation);
    const outcome = await lint(rendered, options.commitlintRules, {
      parserOpts: options.commitlintParserOpts,
    });

    if (!outcome.valid) {
      const ruleErrors = outcome.errors
        .map((err) => `${err.name}: ${err.message}`)
        .join('; ');
      errors.push(
        `Commit template "${operation}" ("${rendered}") failed commitlint: ${ruleErrors}`,
      );
    }
  }
}

/**
 * Validates a parsed `.pages.yml` object against repository paths,
 * Astro Content Collection schemas, internal references, and commitlint.
 */
async function validatePagesCmsConfig(
  rawConfig: unknown,
  options: ValidatePagesCmsOptions,
): Promise<string[]> {
  const errors: string[] = [];
  if (!isRecord(rawConfig)) {
    return ['Root .pages.yml value must be a YAML mapping/object.'];
  }

  const mediaNames = validateMediaEntries(
    rawConfig.media,
    options.rootDir,
    errors,
  );
  const componentNames = validateComponents(
    rawConfig.components,
    mediaNames,
    errors,
  );
  const byPath = validateContentEntries(
    rawConfig.content,
    options.rootDir,
    componentNames,
    mediaNames,
    errors,
  );
  validateRepositoryCoverage(rawConfig, byPath, options.rootDir, errors);
  await validateCommitTemplates(rawConfig.settings, options, errors);

  return errors;
}

function createValidSampleConfig(rootDir: string): UnknownRecord {
  const homeDir = resolve(rootDir, 'src/content/home');
  const homeEntries = readdirSync(homeDir)
    .filter((file) => file.endsWith('.yaml'))
    .sort()
    .map((file) => ({
      name: `home-${file.replace(/\.yaml$/, '')}`,
      type: 'file',
      path: `src/content/home/${file}`,
      format: 'yaml',
      fields: readYamlTopLevelKeys(join(homeDir, file)).map((key) => ({
        name: key,
        type: 'string',
      })),
    }));

  const projectFields = Object.keys(projectSchema.shape).map((key) => ({
    name: key,
    type: key === 'kind' || key === 'description' ? undefined : 'string',
    component:
      key === 'kind'
        ? 'bilingual'
        : key === 'description'
          ? 'bilingualText'
          : undefined,
  }));

  const certFields = Object.keys(certificationSchema.shape).map((key) => ({
    name: key,
    type: key === 'image' ? 'image' : 'string',
    options: key === 'image' ? { media: 'certs' } : undefined,
  }));

  const blogFields = [...Object.keys(blogPostSchema.shape), 'body'].map(
    (key) => ({
      name: key,
      type: key === 'cover' ? 'image' : 'string',
      options: key === 'cover' ? { media: 'blog' } : undefined,
    }),
  );

  return {
    media: [
      {
        name: 'certs',
        input: 'public/certs',
        output: '/certs',
      },
      {
        name: 'blog',
        input: 'public/blog',
        output: '/blog',
      },
    ],
    components: {
      bilingual: {
        type: 'object',
        fields: [
          { name: 'es', type: 'string' },
          { name: 'en', type: 'string' },
        ],
      },
      bilingualText: {
        type: 'object',
        fields: [
          { name: 'es', type: 'text' },
          { name: 'en', type: 'text' },
        ],
      },
    },
    content: [
      ...homeEntries,
      {
        name: 'projects',
        type: 'collection',
        path: 'src/content/projects',
        format: 'yaml',
        fields: projectFields,
      },
      {
        name: 'certifications',
        type: 'collection',
        path: 'src/content/certifications',
        format: 'yaml',
        fields: certFields,
      },
      {
        name: 'blog-en',
        label: 'Blog (EN)',
        type: 'collection',
        path: 'src/content/blog/en',
        format: 'yaml-frontmatter',
        exclude: ['.gitkeep'],
        fields: blogFields,
      },
      {
        name: 'blog-es',
        label: 'Blog (ES)',
        type: 'collection',
        path: 'src/content/blog/es',
        format: 'yaml-frontmatter',
        exclude: ['.gitkeep'],
        fields: blogFields,
      },
    ],
    settings: {
      content: { merge: true },
      commit: {
        templates: {
          create: 'chore(content): create {path}',
          update: 'chore(content): update {path}',
          delete: 'chore(content): delete {path}',
          rename: 'chore(content): rename {oldFilename} to {newFilename}',
        },
      },
    },
  };
}

describe('.pages.yml Pages CMS configuration', () => {
  let validationOptions: ValidatePagesCmsOptions;

  beforeAll(async () => {
    const loaded = await load(
      {},
      { file: 'commitlint.config.mjs', cwd: ROOT_DIR },
    );
    validationOptions = {
      rootDir: ROOT_DIR,
      commitlintRules: loaded.rules,
      commitlintParserOpts: loaded.parserPreset
        ?.parserOpts as CommitlintParserOpts,
    };
  });

  describe('happy path — repository .pages.yml', () => {
    it('exists at repository root and passes full schema, path, and commitlint validation', async () => {
      expect(
        existsSync(PAGES_CMS_CONFIG_PATH),
        '.pages.yml must exist at repository root',
      ).toBe(true);

      const parsed: unknown = parse(
        readFileSync(PAGES_CMS_CONFIG_PATH, 'utf8'),
      );
      const errors = await validatePagesCmsConfig(parsed, validationOptions);
      expect(errors).toEqual([]);
    });

    it('declares commit templates under settings.commit.templates that interpolate within 100 chars and pass commitlint', async () => {
      expect(
        existsSync(PAGES_CMS_CONFIG_PATH),
        '.pages.yml must exist at repository root',
      ).toBe(true);

      const parsed = parse(
        readFileSync(PAGES_CMS_CONFIG_PATH, 'utf8'),
      ) as UnknownRecord;
      const settings = parsed.settings as UnknownRecord;
      const commit = settings.commit as UnknownRecord;
      expect(commit).not.toHaveProperty('messages');

      const templates = commit.templates as Record<string, string>;
      for (const operation of COMMIT_OPERATIONS) {
        const rendered = interpolateCommitTemplate(
          templates[operation],
          operation,
        );
        expect(rendered.length).toBeLessThanOrEqual(100);
        const outcome = await lint(
          rendered,
          validationOptions.commitlintRules,
          {
            parserOpts: validationOptions.commitlintParserOpts,
          },
        );
        expect(outcome.valid).toBe(true);
      }
    });
  });

  describe('sad paths — consistency validator rejections', () => {
    let sadRootDir: string;
    let sadOptions: ValidatePagesCmsOptions;

    beforeAll(() => {
      sadRootDir = mkdtempSync(join(tmpdir(), 'pages-cms-sad-'));
      for (const dir of [
        'public/certs',
        'public/blog',
        'src/content/home',
        'src/content/projects',
        'src/content/certifications',
        'src/content/blog/en',
        'src/content/blog/es',
      ]) {
        mkdirSync(join(sadRootDir, dir), { recursive: true });
      }
      writeFileSync(
        join(sadRootDir, 'src/content/home/site.yaml'),
        'seo: {}\nnav: {}\nfooter: {}\n',
      );
      writeFileSync(
        join(sadRootDir, 'src/content/home/hero.yaml'),
        'hero: {}\nterminalTitle: ""\nterminalLines: []\n',
      );
      writeFileSync(
        join(sadRootDir, 'src/content/projects/01-sample.yaml'),
        'order: 1\nname: Sample\ntags: []\nstack: []\nkind: {}\ndescription: {}\n',
      );
      writeFileSync(
        join(sadRootDir, 'src/content/certifications/01-sample.yaml'),
        'order: 1\npublished: true\nname: Sample\nissuer: AWS\n',
      );
      sadOptions = {
        ...validationOptions,
        rootDir: sadRootDir,
      };
    });

    afterAll(() => {
      if (sadRootDir) {
        rmSync(sadRootDir, { recursive: true, force: true });
      }
    });

    it('accepts a valid baseline fixture before applying negative mutations', async () => {
      const errors = await validatePagesCmsConfig(
        createValidSampleConfig(sadRootDir),
        sadOptions,
      );
      expect(errors).toEqual([]);
    });

    it('rejects a nonexistent media.input directory', async () => {
      const config = createValidSampleConfig(sadRootDir);
      const media = config.media as UnknownRecord[];
      media[1].input = 'public/nonexistent';

      const errors = await validatePagesCmsConfig(config, sadOptions);
      expect(errors.some((err) => err.includes('public/nonexistent'))).toBe(
        true,
      );
    });

    it('rejects nonexistent content[].path entries for both files and collections', async () => {
      const config = createValidSampleConfig(sadRootDir);
      const content = config.content as UnknownRecord[];
      content[0].path = 'src/content/home/missing.yaml';
      content.push({
        name: 'broken-collection',
        type: 'collection',
        path: 'src/content/nonexistent',
        format: 'yaml',
        fields: [{ name: 'title', type: 'string' }],
      });

      const errors = await validatePagesCmsConfig(config, sadOptions);
      expect(
        errors.some((err) => err.includes('src/content/home/missing.yaml')),
      ).toBe(true);
      expect(
        errors.some((err) => err.includes('src/content/nonexistent')),
      ).toBe(true);
    });

    it('rejects file/collection type mismatches against filesystem entries', async () => {
      const config = createValidSampleConfig(sadRootDir);
      const content = config.content as UnknownRecord[];
      const siteEntry = content.find(
        (entry) => entry.path === 'src/content/home/site.yaml',
      );
      const projectsEntry = content.find(
        (entry) => entry.path === 'src/content/projects',
      );
      expect(siteEntry).toBeDefined();
      expect(projectsEntry).toBeDefined();
      if (siteEntry) siteEntry.type = 'collection';
      if (projectsEntry) projectsEntry.type = 'file';

      const errors = await validatePagesCmsConfig(config, sadOptions);
      expect(errors.some((err) => err.includes('not a directory'))).toBe(true);
      expect(errors.some((err) => err.includes('not a file'))).toBe(true);
    });

    it('rejects missing Home YAML coverage and missing Blog (EN) / Blog (ES) collections', async () => {
      const config = createValidSampleConfig(sadRootDir);
      config.content = (config.content as UnknownRecord[]).filter(
        (entry) =>
          entry.path !== 'src/content/home/hero.yaml' &&
          entry.path !== 'src/content/blog/es',
      );

      const errors = await validatePagesCmsConfig(config, sadOptions);
      expect(
        errors.some((err) => err.includes('src/content/home/hero.yaml')),
      ).toBe(true);
      expect(errors.some((err) => err.includes('src/content/blog/es'))).toBe(
        true,
      );
    });

    it('rejects unknown component and options.media references', async () => {
      const config = createValidSampleConfig(sadRootDir);
      const content = config.content as UnknownRecord[];
      const projectsEntry = content.find(
        (entry) => entry.path === 'src/content/projects',
      );
      const certsEntry = content.find(
        (entry) => entry.path === 'src/content/certifications',
      );
      if (projectsEntry) {
        const fields = projectsEntry.fields as UnknownRecord[];
        fields.push({
          name: 'nested',
          type: 'object',
          fields: [{ name: 'extra', component: 'missingComponent' }],
        });
      }
      if (certsEntry) {
        const fields = certsEntry.fields as UnknownRecord[];
        fields.push({
          name: 'altImage',
          type: 'image',
          options: { media: 'unknownMedia' },
        });
      }

      const errors = await validatePagesCmsConfig(config, sadOptions);
      expect(
        errors.some((err) =>
          err.includes('unknown component "missingComponent"'),
        ),
      ).toBe(true);
      expect(
        errors.some((err) =>
          err.includes('unknown media library "unknownMedia"'),
        ),
      ).toBe(true);
    });

    it('rejects legacy settings.commit.messages without settings.commit.templates and missing operation keys', async () => {
      const legacyConfig = createValidSampleConfig(sadRootDir);
      const legacySettings = legacyConfig.settings as UnknownRecord;
      legacySettings.commit = {
        messages: {
          create: 'chore(content): create {path}',
          update: 'chore(content): update {path}',
          delete: 'chore(content): delete {path}',
          rename: 'chore(content): rename {oldFilename} to {newFilename}',
        },
      };

      const legacyErrors = await validatePagesCmsConfig(
        legacyConfig,
        sadOptions,
      );
      expect(
        legacyErrors.some((err) => err.includes('settings.commit.messages')),
      ).toBe(true);
      expect(
        legacyErrors.some((err) => err.includes('settings.commit.templates')),
      ).toBe(true);

      const incompleteConfig = createValidSampleConfig(sadRootDir);
      const incompleteSettings = incompleteConfig.settings as UnknownRecord;
      const incompleteCommit = incompleteSettings.commit as UnknownRecord;
      const templates = incompleteCommit.templates as UnknownRecord;
      delete templates.rename;

      const incompleteErrors = await validatePagesCmsConfig(
        incompleteConfig,
        sadOptions,
      );
      expect(incompleteErrors.some((err) => err.includes('"rename"'))).toBe(
        true,
      );
    });

    it('rejects non-conventional commit templates and rename headers exceeding 100 chars', async () => {
      const nonConventionalConfig = createValidSampleConfig(sadRootDir);
      const ncCommit = (nonConventionalConfig.settings as UnknownRecord)
        .commit as UnknownRecord;
      const ncTemplates = ncCommit.templates as Record<string, string>;
      ncTemplates.update = 'Update {path} (via Pages CMS)';

      const ncErrors = await validatePagesCmsConfig(
        nonConventionalConfig,
        sadOptions,
      );
      expect(ncErrors.some((err) => err.includes('failed commitlint'))).toBe(
        true,
      );

      const longHeaderConfig = createValidSampleConfig(sadRootDir);
      const longCommit = (longHeaderConfig.settings as UnknownRecord)
        .commit as UnknownRecord;
      const longTemplates = longCommit.templates as Record<string, string>;
      longTemplates.rename = 'chore(content): rename {oldPath} to {newPath}';

      const longErrors = await validatePagesCmsConfig(
        longHeaderConfig,
        sadOptions,
      );
      expect(longErrors.some((err) => err.includes('header-max-length'))).toBe(
        true,
      );
    });
  });
});
