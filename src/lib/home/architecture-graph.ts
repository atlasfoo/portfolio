import type { Bilingual } from '../content/schemas';

/** Vertical column the node sits in; matches the diagram's column captions. */
export type ArchitectureLayer = 'dependencies' | 'services' | 'apps' | 'actors';

export type ArchitectureNodeIcon =
  | 'user'
  | 'user-tie'
  | 'circle-nodes'
  | 'app'
  | 'api'
  | 'business'
  | 'dependencies';

export interface ArchitectureLayerCaption {
  id: ArchitectureLayer;
  /** Lowercase technical caption — same word in both languages. */
  label: string;
  /** Horizontal position, percent of the diagram box. */
  x: number;
}

export const ARCHITECTURE_LAYERS: readonly ArchitectureLayerCaption[] = [
  { id: 'dependencies', label: 'dependencies', x: 11 },
  { id: 'services', label: 'services', x: 37 },
  { id: 'apps', label: 'apps / api', x: 63 },
  { id: 'actors', label: 'actors', x: 89 },
];

export interface ArchitectureNode {
  id: string;
  layer: ArchitectureLayer;
  /** Position inside the diagram box, percent of width/height. */
  x: number;
  y: number;
  /** Status-dot hex from the mock; components may map it to a token. */
  dotColor: string;
  /** FontAwesome-aligned icon type. */
  icon: ArchitectureNodeIcon;
  /** Node title. */
  label: Bilingual;
  /** Monospace sub-label under the title. */
  subtitle: Bilingual;
  /** Long copy shown in the detail panel when the node is active. */
  description: Bilingual;
}

export const ARCHITECTURE_NODES: readonly ArchitectureNode[] = [
  {
    id: 'u',
    layer: 'actors',
    x: 89,
    y: 20,
    dotColor: '#5B8CFF',
    icon: 'user',
    label: { es: 'Usuario', en: 'User' },
    subtitle: {
      es: 'Clientes · Canal digital',
      en: 'Customers · Digital channel',
    },
    description: {
      es: 'Usuarios y clientes finales que interactúan con la plataforma mediante aplicaciones web y móviles para consultar información, realizar operaciones y consumir servicios digitales.',
      en: 'End users and customers interacting with the platform through web and mobile apps to query information, perform transactions, and consume digital services.',
    },
  },
  {
    id: 'e',
    layer: 'actors',
    x: 89,
    y: 50,
    dotColor: '#5B8CFF',
    icon: 'user-tie',
    label: { es: 'Empleado', en: 'Employee' },
    subtitle: { es: 'Operaciones · Backoffice', en: 'Operations · Backoffice' },
    description: {
      es: 'Personal operativo, ejecutivos y analistas internos que gestionan flujos de negocio, autorizaciones, soporte y administración mediante portales internos.',
      en: 'Operations staff, managers, and internal analysts managing business workflows, approvals, support, and administration through internal portals.',
    },
  },
  {
    id: 'i',
    layer: 'actors',
    x: 89,
    y: 80,
    dotColor: '#6B8BFF',
    icon: 'circle-nodes',
    label: { es: 'Integradores', en: 'Integrators' },
    subtitle: { es: 'Partners · Open Banking', en: 'Partners · Open Banking' },
    description: {
      es: 'Sistemas externos, comercios aliados, pasarelas de pago y entidades financieras que se conectan de forma automatizada mediante contratos de integración seguros.',
      en: 'External systems, partner merchants, payment gateways, and financial institutions connecting programmatically via secure integration contracts.',
    },
  },
  {
    id: 'a',
    layer: 'apps',
    x: 63,
    y: 35,
    dotColor: '#2F6BFF',
    icon: 'app',
    label: { es: 'Aplicación', en: 'Application' },
    subtitle: { es: 'Frontend · Web & Mobile', en: 'Frontend · Web & Mobile' },
    description: {
      es: 'Capa de aplicaciones cliente: portales web responsivos y apps móviles que encapsulan la experiencia de usuario y consumen los servicios del negocio.',
      en: 'Client application tier: responsive web portals and mobile applications delivering the user experience and consuming business services.',
    },
  },
  {
    id: 'ap',
    layer: 'apps',
    x: 63,
    y: 72,
    dotColor: '#2F6BFF',
    icon: 'api',
    label: { es: 'API', en: 'API' },
    subtitle: {
      es: 'Gateway · Auth & Routing',
      en: 'Gateway · Auth & Routing',
    },
    description: {
      es: 'Punto de entrada seguro para tráfico programático e integraciones: autenticación mTLS/OAuth2, validación de esquemas, rate limiting y enrutamiento.',
      en: 'Secure gateway for programmatic traffic and integrations: mTLS/OAuth2 authentication, schema validation, rate limiting, and routing.',
    },
  },
  {
    id: 'negocio',
    layer: 'services',
    x: 37,
    y: 50,
    dotColor: '#7AA0FF',
    icon: 'business',
    label: { es: 'Negocio', en: 'Business' },
    subtitle: { es: 'Core · Lógica de dominio', en: 'Core · Domain logic' },
    description: {
      es: 'Capa central de servicios y lógica de dominio: orquestación de reglas comerciales, conciliación, validación de estados y procesamiento transaccional.',
      en: 'Core domain services and business logic: business rule orchestration, reconciliation, state validation, and transactional processing.',
    },
  },
  {
    id: 'dependencias',
    layer: 'dependencies',
    x: 11,
    y: 50,
    dotColor: '#9BB6FF',
    icon: 'dependencies',
    label: { es: 'Dependencias', en: 'Dependencies' },
    subtitle: {
      es: 'Bases de datos · Mensajería · Ext.',
      en: 'Databases · Messaging · Ext.',
    },
    description: {
      es: 'Infraestructura de soporte y persistencia: bases de datos relacionales y documentales, colas de mensajería asíncronas y servicios externos especializados.',
      en: 'Supporting infrastructure and persistence: relational and document databases, asynchronous messaging queues, and specialized external services.',
    },
  },
];

/** `[fromNodeId, toNodeId]` edges drawn between architecture nodes. */
export type ArchitectureConnection = [string, string];

export const ARCHITECTURE_CONNECTIONS: readonly ArchitectureConnection[] = [
  ['u', 'a'],
  ['e', 'a'],
  ['i', 'ap'],
  ['a', 'negocio'],
  ['ap', 'negocio'],
  ['negocio', 'dependencias'],
];

/** Node selected on first render (the mock's initial `active` state). */
export const DEFAULT_ARCHITECTURE_NODE_ID = 'negocio';
