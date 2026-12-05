// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { TerminalLine } from '../../lib/content/schemas';
import type { Lang } from '../../lib/lang';
import { dispatchLangChange } from '../../lib/lang-client';
import HeroTerminal from './HeroTerminal';

const TEST_TITLE = 'fixture@terminal — zsh';

const TEST_LINES: readonly TerminalLine[] = [
  { tone: 'prompt', en: '$ fixture check', es: '$ fixture verificar' },
  { tone: 'success', en: '✓ fixture ready', es: '✓ fixture listo' },
  { tone: 'muted', en: 'fixture summary line', es: 'línea resumen fixture' },
];

function fullSnippet(lang: Lang): string {
  return TEST_LINES.map((line) => line[lang]).join('\n');
}

function stubMatchMedia(reducedMotion: boolean): void {
  vi.stubGlobal(
    'matchMedia',
    vi.fn().mockImplementation((query: string) => ({
      matches: reducedMotion && query === '(prefers-reduced-motion: reduce)',
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  );
}

beforeEach(() => {
  document.documentElement.dataset.lang = 'en';
});

afterEach(() => {
  cleanup();
  delete document.documentElement.dataset.lang;
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('HeroTerminal', () => {
  test('renders the injected window title and types out the English snippet over time', () => {
    stubMatchMedia(false);
    vi.useFakeTimers();

    render(<HeroTerminal title={TEST_TITLE} lines={TEST_LINES} />);
    expect(screen.getByText(TEST_TITLE)).toBeTruthy();

    const output = screen.getByTestId('hero-terminal-output');
    const fullEn = fullSnippet('en');

    act(() => {
      vi.advanceTimersByTime(200);
    });

    const midway = output.textContent ?? '';
    expect(midway.length).toBeGreaterThan(0);
    expect(midway.length).toBeLessThan(fullEn.length);
    expect(fullEn.startsWith(midway)).toBe(true);

    act(() => {
      vi.advanceTimersByTime(30_000);
    });

    expect(output.textContent).toBe(fullEn);
  });

  test('re-types the Spanish snippet when a langchange event fires', () => {
    stubMatchMedia(false);
    vi.useFakeTimers();

    render(<HeroTerminal title={TEST_TITLE} lines={TEST_LINES} />);
    const output = screen.getByTestId('hero-terminal-output');

    // Let the English snippet finish typing first.
    act(() => {
      vi.advanceTimersByTime(30_000);
    });
    expect(output.textContent).toBe(fullSnippet('en'));

    // Mirrors LangToggle.astro: the `data-lang` attribute is updated before
    // the `langchange` event is dispatched.
    act(() => {
      document.documentElement.dataset.lang = 'es';
      dispatchLangChange('es');
    });

    const fullEs = fullSnippet('es');

    // The reveal restarts from scratch for the new language.
    const restarted = output.textContent ?? '';
    expect(restarted.length).toBeLessThan(fullEs.length);
    expect(fullEs.startsWith(restarted)).toBe(true);

    act(() => {
      vi.advanceTimersByTime(200);
    });

    const midway = output.textContent ?? '';
    expect(midway.length).toBeGreaterThan(0);
    expect(midway.length).toBeLessThan(fullEs.length);
    expect(fullEs.startsWith(midway)).toBe(true);

    act(() => {
      vi.advanceTimersByTime(30_000);
    });

    expect(output.textContent).toBe(fullEs);
  });

  test('renders the full snippet instantly with no stepped reveal under prefers-reduced-motion', () => {
    stubMatchMedia(true);
    vi.useFakeTimers();

    render(<HeroTerminal title={TEST_TITLE} lines={TEST_LINES} />);
    const output = screen.getByTestId('hero-terminal-output');
    const fullEn = fullSnippet('en');

    // Full text is present immediately, before any timer has run.
    expect(output.textContent).toBe(fullEn);

    // Advancing timers changes nothing — there is no stepped reveal to run.
    act(() => {
      vi.advanceTimersByTime(30_000);
    });
    expect(output.textContent).toBe(fullEn);
  });
});
