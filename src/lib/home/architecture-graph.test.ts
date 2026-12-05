import { describe, expect, test } from 'vitest';
import {
  ARCHITECTURE_CONNECTIONS,
  ARCHITECTURE_LAYERS,
  ARCHITECTURE_NODES,
  DEFAULT_ARCHITECTURE_NODE_ID,
} from './architecture-graph';

describe('architecture-graph', () => {
  test('defines unique layers with valid captions and horizontal positions', () => {
    expect(ARCHITECTURE_LAYERS.length).toBeGreaterThan(0);

    const layerIds = new Set<string>();
    for (const layer of ARCHITECTURE_LAYERS) {
      expect(layer.id.trim().length).toBeGreaterThan(0);
      expect(layerIds.has(layer.id)).toBe(false);
      layerIds.add(layer.id);

      expect(layer.label.trim().length).toBeGreaterThan(0);
      expect(layer.label).toBe(layer.label.toLowerCase());
      expect(Number.isFinite(layer.x)).toBe(true);
      expect(layer.x).toBeGreaterThan(0);
      expect(layer.x).toBeLessThan(100);
    }
  });

  test('defines unique nodes mapped to valid layers with EN/ES bilingual parity', () => {
    expect(ARCHITECTURE_NODES.length).toBeGreaterThan(0);

    const layerIds = new Set(ARCHITECTURE_LAYERS.map((layer) => layer.id));
    const nodeIds = new Set<string>();

    for (const node of ARCHITECTURE_NODES) {
      expect(node.id.trim().length).toBeGreaterThan(0);
      expect(nodeIds.has(node.id)).toBe(false);
      nodeIds.add(node.id);

      expect(layerIds.has(node.layer)).toBe(true);
      expect(Number.isFinite(node.x)).toBe(true);
      expect(node.x).toBeGreaterThan(0);
      expect(node.x).toBeLessThan(100);
      expect(Number.isFinite(node.y)).toBe(true);
      expect(node.y).toBeGreaterThan(0);
      expect(node.y).toBeLessThan(100);

      expect(node.dotColor.trim().length).toBeGreaterThan(0);
      expect(node.icon.trim().length).toBeGreaterThan(0);

      expect(node.label.en.trim().length).toBeGreaterThan(0);
      expect(node.label.es.trim().length).toBeGreaterThan(0);
      expect(node.subtitle.en.trim().length).toBeGreaterThan(0);
      expect(node.subtitle.es.trim().length).toBeGreaterThan(0);
      expect(node.description.en.trim().length).toBeGreaterThan(0);
      expect(node.description.es.trim().length).toBeGreaterThan(0);
    }
  });

  test('sets DEFAULT_ARCHITECTURE_NODE_ID to an existing node', () => {
    const nodeIds = new Set(ARCHITECTURE_NODES.map((node) => node.id));
    expect(nodeIds.has(DEFAULT_ARCHITECTURE_NODE_ID)).toBe(true);
  });

  test('defines referentially valid non-self connections between nodes', () => {
    expect(ARCHITECTURE_CONNECTIONS.length).toBeGreaterThan(0);

    const nodeIds = new Set(ARCHITECTURE_NODES.map((node) => node.id));
    for (const [from, to] of ARCHITECTURE_CONNECTIONS) {
      expect(from).not.toBe(to);
      expect(nodeIds.has(from)).toBe(true);
      expect(nodeIds.has(to)).toBe(true);
    }
  });
});
