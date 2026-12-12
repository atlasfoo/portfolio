import { execFileSync } from 'node:child_process';
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';

const scriptPath = fileURLToPath(
  new URL('./resolve-content-release.sh', import.meta.url),
);

const directories: string[] = [];

afterEach(() => {
  for (const directory of directories.splice(0)) {
    rmSync(directory, { recursive: true, force: true });
  }
});

type Git = (...args: string[]) => string;

type Repository = {
  cwd: string;
  git: Git;
};

function writeFile(cwd: string, relativePath: string, content: string) {
  const path = join(cwd, relativePath);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, content);
}

function commitFiles(
  repo: Repository,
  message: string,
  files: Record<string, string>,
) {
  for (const [path, content] of Object.entries(files)) {
    writeFile(repo.cwd, path, content);
  }
  repo.git('add', '-A');
  repo.git(
    '-c',
    'core.hooksPath=/dev/null',
    'commit',
    '--quiet',
    '-m',
    message,
  );
}

function commitEmpty(repo: Repository, message: string) {
  repo.git(
    '-c',
    'core.hooksPath=/dev/null',
    'commit',
    '--quiet',
    '--allow-empty',
    '-m',
    message,
  );
}

function repository(options: { tag?: string | null; version?: string } = {}) {
  const cwd = mkdtempSync(join(tmpdir(), 'portfolio-content-release-'));
  directories.push(cwd);
  const git: Git = (...args: string[]) =>
    execFileSync('git', args, { cwd, encoding: 'utf8' }).trim();
  git('init', '--quiet');
  git('config', 'user.name', 'Content Release Test');
  git('config', 'user.email', 'content-release@example.test');
  const repo: Repository = { cwd, git };
  const version = options.version ?? '1.2.3';
  commitFiles(repo, 'chore: initial site', {
    'package.json': `${JSON.stringify(
      { name: 'portfolio-test', version },
      null,
      2,
    )}\n`,
    'CHANGELOG.md': '# Changelog\n',
  });
  const tag = options.tag === undefined ? 'v1.0.0' : options.tag;
  if (tag !== null) git('tag', tag);
  return repo;
}

function snapshot(repo: Repository) {
  return {
    head: repo.git('rev-parse', 'HEAD'),
    tags: repo.git('tag', '--list'),
    packageJson: readFileSync(join(repo.cwd, 'package.json'), 'utf8'),
    changelog: readFileSync(join(repo.cwd, 'CHANGELOG.md'), 'utf8'),
  };
}

function resolve(repo: Repository, date?: string) {
  const env = { ...process.env };
  if (date === undefined) {
    delete env.CONTENT_RELEASE_DATE;
  } else {
    env.CONTENT_RELEASE_DATE = date;
  }
  const output = execFileSync('bash', [scriptPath], {
    cwd: repo.cwd,
    env,
    encoding: 'utf8',
  });
  return Object.fromEntries(
    output
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const separator = line.indexOf('=');
        return [line.slice(0, separator), line.slice(separator + 1)];
      }),
  );
}

describe('resolve-content-release.sh (CMS-005)', () => {
  it.each([
    'src/content/posts/hello.md',
    'public/certs/example.pdf',
    'public/blog/hello.md',
    '.pages.yml',
  ])('releases content-only changes to %s', (path) => {
    const repo = repository();
    commitFiles(repo, 'chore(content): update content', {
      [path]: 'content\n',
    });
    const before = snapshot(repo);
    expect(resolve(repo, '20261120')).toEqual({
      mode: 'content',
      version: '1.2.3-post20261120',
      tag: 'v1.2.3-post20261120',
      prev_tag: 'v1.0.0',
    });
    expect(snapshot(repo)).toEqual(before);
  });

  it('uses the current UTC date when CONTENT_RELEASE_DATE is unset', () => {
    const repo = repository();
    commitFiles(repo, 'chore(content): update content', {
      'src/content/posts/hello.md': 'content\n',
    });
    const today = new Date().toISOString().slice(0, 10).replaceAll('-', '');
    expect(resolve(repo)).toEqual({
      mode: 'content',
      version: `1.2.3-post${today}`,
      tag: `v1.2.3-post${today}`,
      prev_tag: 'v1.0.0',
    });
  });

  it('suffixes .2 when the same-day post tag already exists', () => {
    const repo = repository();
    repo.git('tag', 'v1.2.3-post20261120');
    commitFiles(repo, 'chore(content): update content', {
      'src/content/posts/hello.md': 'content\n',
    });
    const before = snapshot(repo);
    expect(resolve(repo, '20261120')).toEqual({
      mode: 'content',
      version: '1.2.3-post20261120.2',
      tag: 'v1.2.3-post20261120.2',
      prev_tag: 'v1.2.3-post20261120',
    });
    expect(snapshot(repo)).toEqual(before);
  });

  it('suffixes .3 when the base and .2 post tags already exist', () => {
    const repo = repository();
    repo.git('tag', 'v1.2.3-post20261120');
    commitEmpty(repo, 'chore: intermediate commit');
    repo.git('tag', 'v1.2.3-post20261120.2');
    commitFiles(repo, 'chore(content): update content', {
      'src/content/posts/hello.md': 'content\n',
    });
    const before = snapshot(repo);
    expect(resolve(repo, '20261120')).toEqual({
      mode: 'content',
      version: '1.2.3-post20261120.3',
      tag: 'v1.2.3-post20261120.3',
      prev_tag: 'v1.2.3-post20261120.2',
    });
    expect(snapshot(repo)).toEqual(before);
  });

  it.each([
    '1.2.3-beta.1',
    '1.2.3+build.5',
  ])('strips the prerelease/build suffix from package.json version %s', (version) => {
    const repo = repository({ version });
    commitFiles(repo, 'chore(content): update content', {
      'src/content/posts/hello.md': 'content\n',
    });
    expect(resolve(repo, '20261120')).toEqual({
      mode: 'content',
      version: '1.2.3-post20261120',
      tag: 'v1.2.3-post20261120',
      prev_tag: 'v1.0.0',
    });
  });

  it('releases again the same day after an existing post tag', () => {
    const repo = repository();
    commitFiles(repo, 'chore(content): first update', {
      'src/content/posts/hello.md': 'first\n',
    });
    repo.git('tag', 'v1.2.3-post20261120');
    commitFiles(repo, 'chore(content): second update', {
      'src/content/posts/hello.md': 'second\n',
    });
    expect(resolve(repo, '20261120')).toEqual({
      mode: 'content',
      version: '1.2.3-post20261120.2',
      tag: 'v1.2.3-post20261120.2',
      prev_tag: 'v1.2.3-post20261120',
    });
  });

  it('releases on a later day after an existing post tag', () => {
    const repo = repository();
    commitFiles(repo, 'chore(content): first update', {
      'src/content/posts/hello.md': 'first\n',
    });
    repo.git('tag', 'v1.2.3-post20261120');
    commitFiles(repo, 'chore(content): second update', {
      'src/content/posts/hello.md': 'second\n',
    });
    expect(resolve(repo, '20261121')).toEqual({
      mode: 'content',
      version: '1.2.3-post20261121',
      tag: 'v1.2.3-post20261121',
      prev_tag: 'v1.2.3-post20261120',
    });
  });

  it.each([
    'feat(site): add page',
    'fix(site): repair page',
  ])('prefers code over content for a mixed commit: %s', (message) => {
    const repo = repository();
    commitFiles(repo, message, {
      'src/pages/index.astro': '<main />\n',
      'src/content/posts/hello.md': 'content\n',
    });
    expect(resolve(repo, '20261120')).toEqual({
      mode: 'code',
      version: '',
      tag: '',
      prev_tag: 'v1.0.0',
    });
  });

  it('prefers code over content for a breaking-change commit', () => {
    const repo = repository();
    commitFiles(repo, 'chore(infra)!: change provisioning contract', {
      'infra/index.ts': 'export {};\n',
      'src/content/posts/hello.md': 'content\n',
    });
    expect(resolve(repo, '20261120')).toEqual({
      mode: 'code',
      version: '',
      tag: '',
      prev_tag: 'v1.0.0',
    });
  });

  it.each([
    ['chore(deps): update dependencies', 'README.md'],
    ['docs: update runbook', 'README.md'],
    ['chore: update notes', '.ai/notes.md'],
  ])('reports none for non-releasable %s', (message, path) => {
    const repo = repository();
    commitFiles(repo, message, { [path]: 'changed\n' });
    expect(resolve(repo, '20261120')).toEqual({
      mode: 'none',
      version: '',
      tag: '',
      prev_tag: 'v1.0.0',
    });
  });

  it('reports none when a non-releasable commit only touches package.json', () => {
    const repo = repository();
    commitFiles(repo, 'chore(deps): update dependencies', {
      'package.json': `${JSON.stringify(
        { name: 'portfolio-test', version: '1.2.3', description: 'x' },
        null,
        2,
      )}\n`,
    });
    expect(resolve(repo, '20261120')).toEqual({
      mode: 'none',
      version: '',
      tag: '',
      prev_tag: 'v1.0.0',
    });
  });

  it('reports none when there are no changes since the last tag', () => {
    const repo = repository();
    expect(resolve(repo, '20261120')).toEqual({
      mode: 'none',
      version: '',
      tag: '',
      prev_tag: 'v1.0.0',
    });
  });

  it('releases content in a repository without prior tags', () => {
    const repo = repository({ tag: null });
    commitFiles(repo, 'chore(content): add content', {
      'src/content/posts/hello.md': 'content\n',
    });
    expect(resolve(repo, '20261120')).toEqual({
      mode: 'content',
      version: '1.2.3-post20261120',
      tag: 'v1.2.3-post20261120',
      prev_tag: '',
    });
  });

  it('prefers code in a repository without prior tags', () => {
    const repo = repository({ tag: null });
    commitFiles(repo, 'feat(site): add page', {
      'src/content/posts/hello.md': 'content\n',
    });
    expect(resolve(repo, '20261120')).toEqual({
      mode: 'code',
      version: '',
      tag: '',
      prev_tag: '',
    });
  });

  it('reports none in a repository without prior tags for chore only', () => {
    const repo = repository({ tag: null });
    commitFiles(repo, 'chore: update readme', {
      'README.md': 'readme\n',
    });
    expect(resolve(repo, '20261120')).toEqual({
      mode: 'none',
      version: '',
      tag: '',
      prev_tag: '',
    });
  });
});
