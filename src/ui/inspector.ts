import type { Scene, Structure } from '../core/types';
import { isArray, isTree, isList } from '../core/types';
import { adjacency, sequence } from '../domain/model';
import { el } from './dom';
export function inspect(s: Structure) {
  const labels = (id: string | null) =>
    id ? (s.nodes.find((n) => n.id === id)?.label ?? id) : 'null';
  const seq = sequence(s);
  const data: Record<string, unknown> = {
    id: s.id,
    kind: s.kind,
    size: s.size,
    capacity: s.capacity,
    position: s.position,
    revision: s.revision,
    event: s.event,
  };
  if (isArray(s))
    Object.assign(data, {
      row: `A${s.row} / Row ${s.row}`,
      columns: s.slots.map((id, i) => ({
        index: i,
        identity: `A${s.row}[${i}] / (${s.row},${i})`,
        value: id ? s.nodes.find((n) => n.id === id)?.value : null,
      })),
      complexity:
        'Access O(1), search/insert/delete O(n), dynamic append amortized O(1); JS memory layout is not guaranteed',
    });
  if (s.kind === 'Stack')
    Object.assign(data, {
      top: labels(seq.at(-1) ?? null),
      empty: s.size === 0,
      full: s.size === s.capacity,
      order: seq.map(labels),
    });
  if (s.kind === 'Queue')
    Object.assign(data, {
      front: labels(seq[0] ?? null),
      rear: labels(seq.at(-1) ?? null),
      ringHead: s.head,
      ringRear: s.size ? (s.head + s.size - 1) % s.capacity : null,
      backing: s.slots.map(labels),
      order: seq.map(labels),
      empty: !s.size,
      full: s.size === s.capacity,
    });
  if (isList(s))
    Object.assign(data, {
      head: labels(s.order[0] ?? null),
      tail: labels(s.order.at(-1) ?? null),
      pointers: s.order.map((id, i) => ({
        id,
        value: labels(id),
        next: labels(s.order[i + 1] ?? (s.kind === 'CircularList' ? s.order[0] : null)),
        ...(s.kind === 'DoublyList' ? { prev: labels(s.order[i - 1] ?? null) } : {}),
      })),
      staging: s.nodes.filter((n) => n.staging),
    });
  if (isTree(s))
    Object.assign(data, {
      root: labels(s.root),
      nodes: s.nodes.map((n) => {
        let depth = 0,
          current = n.id;
        const seen = new Set<string>();
        while (!seen.has(current)) {
          seen.add(current);
          const p = s.edges.find((e) => e.toId === current);
          if (!p) break;
          depth++;
          current = p.fromId;
        }
        return {
          ...n,
          depth,
          parent: labels(s.edges.find((e) => e.toId === n.id)?.fromId ?? null),
          leaf: !s.edges.some((e) => e.fromId === n.id),
          children: s.edges
            .filter((e) => e.fromId === n.id)
            .map((e) => ({ port: e.port ?? 'child', id: e.toId, label: labels(e.toId) })),
        };
      }),
    });
  if (s.kind.endsWith('Graph')) {
    const a = adjacency(s);
    Object.assign(data, {
      adjacencyList: a.list.map((n) => ({
        node: labels(n.id),
        neighbors: n.neighbors.map(labels),
        degree: n.out,
        inDegree: n.in,
        outDegree: n.out,
      })),
      matrixOrder: a.ids.map(labels),
      matrixRowsSourceColumnsTarget: a.matrix,
    });
  }
  return data;
}
export function renderInspector(host: HTMLElement, state: Scene) {
  host.replaceChildren();
  for (const s of state.structures) {
    const details = el('details');
    details.open = state.selection?.structureId === s.id;
    details.append(
      el('summary', `${s.name} · ${s.kind} · ${s.size}`),
      el('pre', JSON.stringify(inspect(s), null, 2)),
    );
    host.append(details);
  }
  if (!state.structures.length) host.append(el('p', '空白場景。建立第一個容器開始。'));
  const selected =
    state.selection && state.structures.find((s) => s.id === state.selection!.structureId);
  if (selected) {
    const object =
      selected.nodes.find((n) => n.id === state.selection?.nodeId) ??
      selected.edges.find((e) => e.id === state.selection?.edgeId);
    if (object) host.append(el('h3', '選取物件'), el('pre', JSON.stringify(object, null, 2)));
  }
}
