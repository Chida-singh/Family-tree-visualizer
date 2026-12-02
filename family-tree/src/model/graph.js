/**
 * Turns the family tree data into React Flow nodes and edges.
 * Positions come from the automatic layout, so the graph is always tidy.
 *
 * Collapsed people keep their descendants (and the partners who married into
 * those branches) out of the graph entirely, so the layout only deals with
 * what is currently visible.
 */
import { layoutPeople } from './layout';

const PARENT_HANDLE = { sourceHandle: 'bottom', targetHandle: 'top' };
const PARTNER_HANDLE = { sourceHandle: 'right', targetHandle: 'left' };

function childMap(tree) {
  const children = new Map();
  for (const person of Object.values(tree.people)) {
    for (const parentId of person.parents) {
      if (!tree.people[parentId]) continue;
      if (!children.has(parentId)) children.set(parentId, []);
      children.get(parentId).push(person.id);
    }
  }
  return children;
}

/**
 * Every person hidden by collapsing `collapsedIds`: their descendants, plus
 * partners of hidden people so couples never split up.
 */
export function hiddenByCollapse(tree, collapsedIds) {
  const hidden = new Set();
  if (!collapsedIds || collapsedIds.size === 0) return hidden;

  const children = childMap(tree);
  const stack = [];

  for (const id of collapsedIds) {
    if (!tree.people[id]) continue;
    stack.push(...(children.get(id) ?? []));
  }

  while (stack.length > 0) {
    const id = stack.pop();
    if (hidden.has(id) || !tree.people[id]) continue;
    hidden.add(id);
    stack.push(...(children.get(id) ?? []));
    for (const partnerId of tree.people[id].partners) {
      if (!hidden.has(partnerId) && tree.people[partnerId]) stack.push(partnerId);
    }
  }

  return hidden;
}

/** The tree with hidden people and any links to them removed. */
export function visibleTree(tree, collapsedIds) {
  const hidden = hiddenByCollapse(tree, collapsedIds);
  if (hidden.size === 0) return tree;

  const people = {};
  for (const [id, person] of Object.entries(tree.people)) {
    if (hidden.has(id)) continue;
    people[id] = {
      ...person,
      parents: person.parents.filter((parentId) => !hidden.has(parentId)),
      partners: person.partners.filter((partnerId) => !hidden.has(partnerId)),
    };
  }
  return { ...tree, people };
}

export function buildEdges(tree, positions) {
  const edges = [];
  const seen = new Set();

  for (const person of Object.values(tree.people)) {
    for (const parentId of person.parents) {
      if (!tree.people[parentId]) continue;
      const id = `parent:${parentId}:${person.id}`;
      if (seen.has(id)) continue;
      seen.add(id);
      edges.push({
        id,
        source: parentId,
        target: person.id,
        ...PARENT_HANDLE,
        type: 'smoothstep',
        className: 'edge-parent',
      });
    }
  }

  for (const person of Object.values(tree.people)) {
    for (const partnerId of person.partners) {
      if (!tree.people[partnerId]) continue;

      let [leftId, rightId] = [person.id, partnerId];
      const left = positions.get(leftId);
      const right = positions.get(rightId);
      if (left && right && left.x > right.x) [leftId, rightId] = [rightId, leftId];

      const id = `partner:${leftId}:${rightId}`;
      if (seen.has(id)) continue;
      seen.add(id);
      edges.push({
        id,
        source: leftId,
        target: rightId,
        ...PARTNER_HANDLE,
        type: 'straight',
        className: 'edge-partner',
      });
    }
  }

  return edges;
}

/** Nodes and edges in one pass (the layout is only computed once). */
export function buildGraph(tree, selectedId, collapsedIds = new Set()) {
  const collapsed = collapsedIds ?? new Set();
  const hidden = hiddenByCollapse(tree, collapsed);
  const visible = visibleTree(tree, collapsed);
  const positions = layoutPeople(visible);

  const children = childMap(tree);
  const hiddenCounts = new Map();
  for (const id of collapsed) {
    if (!tree.people[id]) continue;
    hiddenCounts.set(id, hiddenByCollapse(tree, new Set([id])).size);
  }

  const nodes = Object.values(visible.people).map((person) => ({
    id: person.id,
    type: 'person',
    position: positions.get(person.id) ?? { x: 0, y: 0 },
    data: {
      person,
      collapsed: collapsed.has(person.id),
      hiddenCount: hiddenCounts.get(person.id) ?? 0,
      hasChildren: children.has(person.id),
    },
    selected: person.id === selectedId,
    draggable: true,
  }));

  return {
    nodes,
    edges: buildEdges(visible, positions),
    hidden,
  };
}
