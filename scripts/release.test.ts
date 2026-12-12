import { execFileSync } from 'node:child_process';
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

const workflow = readFileSync(
  new URL('../.github/workflows/release.yml', import.meta.url),
  'utf8',
);

const resolverScript = readFileSync(
  new URL('./resolve-content-release.sh', import.meta.url),
  'utf8',
);

function stepScript(name: string) {
  const step = workflow
    .split(`      - name: ${name}\n`)[1]
    ?.split('\n      - name:')[0];
  const script = step?.split('        run: |\n')[1];
  if (!script) throw new Error(`Missing workflow script: ${name}`);
  // The last step in a job is followed by the next job, not another step.
  const lines: string[] = [];
  for (const line of script.split('\n')) {
    if (line !== '' && !line.startsWith('          ')) break;
    lines.push(line.replace(/^ {10}/, ''));
  }
  return lines.join('\n').replace(/\n+$/, '');
}

const directories: string[] = [];

afterEach(() => {
  for (const directory of directories.splice(0)) {
    rmSync(directory, { recursive: true, force: true });
  }
});

function repository() {
  const cwd = mkdtempSync(join(tmpdir(), 'portfolio-release-'));
  directories.push(cwd);
  mkdirSync(join(cwd, 'scripts'));
  writeFileSync(
    join(cwd, 'scripts', 'resolve-content-release.sh'),
    resolverScript,
  );
  const git = (...args: string[]) =>
    execFileSync('git', args, { cwd, encoding: 'utf8' }).trim();
  git('init', '--quiet');
  git('config', 'user.name', 'Release Test');
  git('config', 'user.email', 'release@example.test');
  const commit = (message: string) =>
    git(
      '-c',
      'core.hooksPath=/dev/null',
      'commit',
      '--allow-empty',
      '-m',
      message,
    );
  commit('feat: initial site');
  git('tag', 'v1.0.0');
  return { cwd, git, commit };
}

function runStep(cwd: string, name: string, env: Record<string, string> = {}) {
  const output = join(cwd, `output-${name.replaceAll(' ', '-')}`);
  writeFileSync(output, '');
  execFileSync('bash', ['-e', '-o', 'pipefail', '-c', stepScript(name)], {
    cwd,
    env: { ...process.env, ...env, GITHUB_OUTPUT: output },
  });
  return readFileSync(output, 'utf8').trim();
}

describe('release workflow with real Git history', () => {
  it('skips maintenance commits and reports no release successfully', () => {
    const { cwd, commit } = repository();
    for (const message of [
      'chore(infra): use environment token',
      'docs: update runbook',
      'ci: adjust pipeline',
    ])
      commit(message);
    expect(runStep(cwd, 'Resolve release mode')).toBe(
      'mode=none\nversion=\ntag=\nprev_tag=v1.0.0',
    );
    expect(
      runStep(cwd, 'Check whether a release was created', {
        RELEASE_MODE: 'none',
        PRE_BUMP_SHA: '',
      }),
    ).toBe('released=false');
  });

  it.each([
    'feat(site): add portfolio',
    'fix(site): repair link',
    'chore(infra)!: change provisioning contract',
    'refactor: revise config\n\nBREAKING CHANGE: remove old config',
    'refactor: revise config\n\nBREAKING-CHANGE: remove old config',
  ])('allows a release for %s', (message) => {
    const { cwd, commit } = repository();
    commit(message);
    expect(runStep(cwd, 'Resolve release mode')).toBe(
      'mode=code\nversion=\ntag=\nprev_tag=v1.0.0',
    );
  });

  it('includes unreleased fixes preceding a maintenance commit', () => {
    const { cwd, commit } = repository();
    commit('fix: repair link');
    commit('docs: update runbook');
    expect(runStep(cwd, 'Resolve release mode')).toBe(
      'mode=code\nversion=\ntag=\nprev_tag=v1.0.0',
    );
  });

  it('keeps changes from prereleases in the release window', () => {
    const { cwd, git, commit } = repository();
    commit('feat: add portfolio');
    git('tag', 'v1.1.0-beta.1');
    commit('chore: update tooling');
    expect(runStep(cwd, 'Resolve release mode')).toContain(
      'mode=code\nversion=\ntag=\n',
    );
  });

  it('handles a repository without a release tag', () => {
    const { cwd, git } = repository();
    git('tag', '-d', 'v1.0.0');
    expect(runStep(cwd, 'Resolve release mode')).toBe(
      'mode=code\nversion=\ntag=\nprev_tag=',
    );
  });

  it('reports a release only when the bump creates a commit', () => {
    const { cwd, git, commit } = repository();
    const before = git('rev-parse', 'HEAD');
    expect(
      runStep(cwd, 'Check whether a release was created', {
        RELEASE_MODE: 'code',
        PRE_BUMP_SHA: before,
      }),
    ).toBe('released=false');
    commit('chore(release): 1.1.0');
    expect(
      runStep(cwd, 'Check whether a release was created', {
        RELEASE_MODE: 'code',
        PRE_BUMP_SHA: before,
      }),
    ).toBe('released=true');
  });

  it('resolves content path changes to a dated post tag', () => {
    const { cwd, git, commit } = repository();
    mkdirSync(join(cwd, 'src', 'content'), { recursive: true });
    writeFileSync(join(cwd, 'package.json'), '{"version":"1.2.3"}\n');
    writeFileSync(join(cwd, 'src', 'content', 'essay.md'), '# Essay\n');
    git('add', 'package.json', 'src/content/essay.md');
    commit('content: publish essay');

    expect(
      runStep(cwd, 'Resolve release mode', {
        CONTENT_RELEASE_DATE: '20261210',
      }),
    ).toBe(
      [
        'mode=content',
        'version=1.2.3-post20261210',
        'tag=v1.2.3-post20261210',
        'prev_tag=v1.0.0',
      ].join('\n'),
    );
  });

  it('reports a release for content mode without a version bump', () => {
    const { cwd } = repository();
    expect(
      runStep(cwd, 'Check whether a release was created', {
        RELEASE_MODE: 'content',
        PRE_BUMP_SHA: '',
      }),
    ).toBe('released=true');
  });

  it('exposes the content version and tag', () => {
    const { cwd } = repository();
    expect(
      runStep(cwd, 'Expose version and tag', {
        RELEASE_MODE: 'content',
        CONTENT_VERSION: '1.2.3-post20261210',
        CONTENT_TAG: 'v1.2.3-post20261210',
      }),
    ).toBe('version=1.2.3-post20261210\ntag=v1.2.3-post20261210');
  });

  it('exposes the package version for a code release', () => {
    const { cwd } = repository();
    writeFileSync(join(cwd, 'package.json'), '{"version":"1.4.0"}\n');
    expect(
      runStep(cwd, 'Expose version and tag', {
        RELEASE_MODE: 'code',
      }),
    ).toBe('version=1.4.0\ntag=v1.4.0');
  });

  it('writes content release notes since the previous tag', () => {
    const { cwd, git, commit } = repository();
    commit('content: add a post');
    const short = git('log', '-1', '--format=%h');
    runStep(cwd, 'Generate content release notes', {
      TAG: 'v1.0.0-post20261210',
      PREV_TAG: 'v1.0.0',
    });
    expect(readFileSync(join(cwd, 'release-notes.md'), 'utf8')).toBe(
      [
        '## Content release v1.0.0-post20261210',
        '',
        `- content: add a post (${short})`,
        '',
      ].join('\n'),
    );
  });

  it('writes content release notes from history when there is no previous tag', () => {
    const { cwd, git } = repository();
    git('tag', '-d', 'v1.0.0');
    const short = git('log', '-1', '--format=%h');
    runStep(cwd, 'Generate content release notes', {
      TAG: 'v1.0.0-post20261210',
      PREV_TAG: '',
    });
    expect(readFileSync(join(cwd, 'release-notes.md'), 'utf8')).toBe(
      [
        '## Content release v1.0.0-post20261210',
        '',
        `- feat: initial site (${short})`,
        '',
      ].join('\n'),
    );
  });
});
