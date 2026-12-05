// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, test } from 'vitest';
import type {
  Bilingual,
  FilterDef,
  Project,
  SectionHeader,
} from '../../lib/content/schemas';
import { dispatchLangChange } from '../../lib/lang-client';
import ProjectsGrid from './ProjectsGrid';

const TEST_SECTION_COPY: SectionHeader = {
  index: '09',
  tag: { en: 'FIXTURE WORK', es: 'TRABAJO DE PRUEBA' },
  title: { en: 'Fixture Projects', es: 'Proyectos de Prueba' },
  lead: {
    en: 'Synthetic projects verifying props wiring.',
    es: 'Proyectos sintéticos que verifican el cableado por props.',
  },
};

const TEST_EMPTY_STATE: Bilingual = {
  en: 'No matching fixture items.',
  es: 'Ningún elemento de prueba coincide.',
};

const TEST_FILTERS: readonly FilterDef[] = [
  { id: 'all', label: { en: 'All', es: 'Todos' }, matchesAll: true },
  { id: 'pay', label: { en: 'Payments', es: 'Pagos' } },
  { id: 'cloud', label: { en: 'Cloud', es: 'Nube' } },
];

const TEST_PROJECTS: readonly Project[] = [
  {
    name: 'Alpha Ledger',
    tags: ['pay', 'cloud'],
    stack: ['Go', 'Kafka'],
    kind: { en: 'Clearing engine', es: 'Motor de compensación' },
    description: {
      en: 'Handles real-time settlement batches.',
      es: 'Procesa lotes de liquidación en tiempo real.',
    },
  },
  {
    name: 'Beta Gateway',
    tags: ['pay'],
    stack: ['Rust', 'PostgreSQL'],
    kind: { en: 'API gateway', es: 'Pasarela API' },
    description: {
      en: 'Routes signed webhook payloads.',
      es: 'Enruta payloads de webhook firmados.',
    },
  },
  {
    name: 'Gamma Mesh',
    tags: ['cloud'],
    stack: ['AWS', 'Terraform'],
    kind: { en: 'Service mesh', es: 'Malla de servicios' },
    description: {
      en: 'Isolates multi-region control planes.',
      es: 'Aísla planos de control multirregión.',
    },
  },
];

// @testing-library/react's auto-cleanup only kicks in when `afterEach` is a
// vitest global; this project doesn't set `test.globals: true`, so clean up
// explicitly to avoid cross-test DOM leakage.
afterEach(() => {
  cleanup();
  delete document.documentElement.dataset.lang;
});

describe('ProjectsGrid', () => {
  test('transitions the hover-lift property Tailwind v4 actually animates it on', () => {
    render(
      <ProjectsGrid
        projects={TEST_PROJECTS}
        filters={TEST_FILTERS}
        defaultFilterId="all"
        sectionCopy={TEST_SECTION_COPY}
        emptyState={TEST_EMPTY_STATE}
      />,
    );

    const card = screen.getAllByTestId('project-card')[0];
    expect(card.className).toContain('transition-[border-color,translate]');
    expect(card.className).not.toContain('transition-[border-color,transform]');
  });

  test('renders all injected projects under the default filter', () => {
    render(
      <ProjectsGrid
        projects={TEST_PROJECTS}
        filters={TEST_FILTERS}
        defaultFilterId="all"
        sectionCopy={TEST_SECTION_COPY}
        emptyState={TEST_EMPTY_STATE}
      />,
    );

    expect(screen.getAllByTestId('project-card')).toHaveLength(
      TEST_PROJECTS.length,
    );
    for (const project of TEST_PROJECTS) {
      expect(screen.getByRole('heading', { name: project.name })).toBeTruthy();
    }
  });

  test('clicking a filter narrows the grid to tag-matching projects and marks that filter active', async () => {
    const user = userEvent.setup();
    render(
      <ProjectsGrid
        projects={TEST_PROJECTS}
        filters={TEST_FILTERS}
        defaultFilterId="all"
        sectionCopy={TEST_SECTION_COPY}
        emptyState={TEST_EMPTY_STATE}
      />,
    );

    const allButton = screen.getByRole('button', { name: /^all$/i });
    const paymentsButton = screen.getByRole('button', { name: /payments/i });

    expect(allButton.getAttribute('aria-pressed')).toBe('true');

    await user.click(paymentsButton);

    expect(paymentsButton.getAttribute('aria-pressed')).toBe('true');
    expect(allButton.getAttribute('aria-pressed')).toBe('false');

    const expected = TEST_PROJECTS.filter((p) => p.tags.includes('pay'));
    expect(screen.getAllByTestId('project-card')).toHaveLength(expected.length);
    for (const project of expected) {
      expect(screen.getByRole('heading', { name: project.name })).toBeTruthy();
    }
    const notExpected = TEST_PROJECTS.filter((p) => !p.tags.includes('pay'));
    for (const project of notExpected) {
      expect(screen.queryByRole('heading', { name: project.name })).toBeNull();
    }
  });

  test('a filter with no matching projects renders the injected empty-state message', async () => {
    const user = userEvent.setup();

    render(
      <ProjectsGrid
        projects={TEST_PROJECTS.slice(0, 1)}
        filters={[
          { id: 'all', label: { en: 'All', es: 'Todos' }, matchesAll: true },
          { id: 'nope', label: { en: 'Nope', es: 'Nada' } },
        ]}
        defaultFilterId="all"
        sectionCopy={TEST_SECTION_COPY}
        emptyState={TEST_EMPTY_STATE}
      />,
    );

    await user.click(screen.getByRole('button', { name: /nope/i }));

    expect(screen.queryAllByTestId('project-card')).toHaveLength(0);
    expect(screen.getByText(TEST_EMPTY_STATE.en)).toBeTruthy();
  });

  test('renders the section header (eyebrow, serif title, lead) in the same row as the filters', () => {
    render(
      <ProjectsGrid
        projects={TEST_PROJECTS}
        filters={TEST_FILTERS}
        defaultFilterId="all"
        sectionCopy={TEST_SECTION_COPY}
        emptyState={TEST_EMPTY_STATE}
      />,
    );

    const heading = screen.getByRole('heading', {
      name: TEST_SECTION_COPY.title.en,
    });
    expect(heading.tagName).toBe('H2');
    expect(heading.className).toMatch(/font-serif/);

    expect(
      screen.getByText(
        `${TEST_SECTION_COPY.index} — ${TEST_SECTION_COPY.tag.en}`,
      ),
    ).toBeTruthy();
    expect(screen.getByText(TEST_SECTION_COPY.lead?.en ?? '')).toBeTruthy();

    const headerRow = heading.closest('[class*="justify-between"]');
    expect(headerRow).not.toBeNull();
    expect(headerRow?.querySelector('button[aria-pressed]')).not.toBeNull();
  });

  test("lead carries no mono font, matching the mock's 16px sans treatment", () => {
    render(
      <ProjectsGrid
        projects={TEST_PROJECTS}
        filters={TEST_FILTERS}
        defaultFilterId="all"
        sectionCopy={TEST_SECTION_COPY}
        emptyState={TEST_EMPTY_STATE}
      />,
    );

    const lead = screen.getByText(TEST_SECTION_COPY.lead?.en ?? '');
    expect(lead.className).not.toMatch(/font-mono/);
  });

  test("card metrics match the mock's radius/padding/name-size", () => {
    render(
      <ProjectsGrid
        projects={TEST_PROJECTS}
        filters={TEST_FILTERS}
        defaultFilterId="all"
        sectionCopy={TEST_SECTION_COPY}
        emptyState={TEST_EMPTY_STATE}
      />,
    );

    const card = screen.getAllByTestId('project-card')[0];
    expect(card.className).toMatch(/rounded-\[15px\]/);
    expect(card.className).toMatch(/p-\[26px\]/);

    const name = card.querySelector('h3');
    expect(name?.className).toMatch(/text-\[25px\]/);
  });

  test('switches header, filters, cards, and empty state copy between EN and ES on langchange', async () => {
    const user = userEvent.setup();
    render(
      <ProjectsGrid
        projects={TEST_PROJECTS}
        filters={[
          ...TEST_FILTERS,
          { id: 'empty', label: { en: 'Empty', es: 'Vacío' } },
        ]}
        defaultFilterId="all"
        sectionCopy={TEST_SECTION_COPY}
        emptyState={TEST_EMPTY_STATE}
      />,
    );

    expect(
      screen.getByRole('heading', { name: TEST_SECTION_COPY.title.en }),
    ).toBeTruthy();
    expect(screen.getByText(TEST_PROJECTS[0].kind.en)).toBeTruthy();

    act(() => {
      document.documentElement.dataset.lang = 'es';
      dispatchLangChange('es');
    });

    expect(
      screen.getByRole('heading', { name: TEST_SECTION_COPY.title.es }),
    ).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Pagos' })).toBeTruthy();
    expect(screen.getByText(TEST_PROJECTS[0].kind.es)).toBeTruthy();
    expect(screen.getByText(TEST_PROJECTS[0].description.es)).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Vacío' }));
    expect(screen.getByText(TEST_EMPTY_STATE.es)).toBeTruthy();
  });
});
