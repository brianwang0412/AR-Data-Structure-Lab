export const kinds = [
  'FixedArray',
  'DynamicArray',
  'SinglyList',
  'DoublyList',
  'CircularList',
  'Stack',
  'Queue',
  'GeneralTree',
  'BinaryTree',
  'BST',
  'UndirectedGraph',
  'DirectedGraph',
] as const;
export type StructureKind = (typeof kinds)[number];
export type VisitState = 'Default' | 'Frontier' | 'Current' | 'Visited' | 'Backtracked';
export interface Position {
  x: number;
  y: number;
  z: number;
}
export interface NodeDto {
  id: string;
  label: string;
  value: string;
  manualLit: boolean;
  note: string;
  position: Position;
  key?: number;
  staging: boolean;
}
export interface EdgeDto {
  id: string;
  fromId: string;
  toId: string;
  directed: boolean;
  manualLit: boolean;
  note: string;
  label: string;
  port?: 'L' | 'R';
}
export interface Structure {
  id: string;
  name: string;
  kind: StructureKind;
  position: Position;
  capacity: number;
  size: number;
  slots: (string | null)[];
  order: string[];
  nodes: NodeDto[];
  edges: EdgeDto[];
  root: string | null;
  head: number;
  row: number;
  revision: number;
  event: string;
}
export interface Teaching {
  structureId: string;
  mode: 'DFS' | 'BFS';
  start: string;
  current: string | null;
  states: Record<string, VisitState>;
  edgeStates: Record<string, VisitState>;
  work: string[];
  visitOrder: string[];
  events: string[];
  warning: string;
}
export interface Scene {
  schemaVersion: 1;
  revision: number;
  nextRow: number;
  structures: Structure[];
  tokens: NodeDto[];
  selection: { structureId: string; nodeId?: string; edgeId?: string } | null;
  teaching: Teaching | null;
  log: string[];
}
export interface Command {
  type: string;
  structureId?: string;
  nodeId?: string;
  edgeId?: string;
  targetId?: string;
  port?: 'L' | 'R';
  kind?: StructureKind;
  value?: string;
  name?: string;
  note?: string;
  label?: string;
  capacity?: number;
  index?: number;
  otherIndex?: number;
  position?: Position;
  confirmed?: boolean;
  mode?: 'DFS' | 'BFS';
  action?: string;
  tokenId?: string;
}
export interface CommandResult {
  ok: boolean;
  code: string;
  message: string;
}
export const limits = { containers: 12, nodes: 100, edges: 200, capacity: 32, log: 200 };
export const emptyScene = (): Scene => ({
  schemaVersion: 1,
  revision: 0,
  nextRow: 1,
  structures: [],
  tokens: [],
  selection: null,
  teaching: null,
  log: [],
});
export const id = () => crypto.randomUUID();
export const isArray = (s: Structure) => s.kind === 'FixedArray' || s.kind === 'DynamicArray';
export const isList = (s: Structure) => s.kind.endsWith('List');
export const isTree = (s: Structure) => ['GeneralTree', 'BinaryTree', 'BST'].includes(s.kind);
export const isGraph = (s: Structure) => s.kind.endsWith('Graph');
