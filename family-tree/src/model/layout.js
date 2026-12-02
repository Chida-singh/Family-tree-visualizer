/**
 * Automatic layout for the family tree.
 *
 * Nobody drags nodes any more: every position is derived from the data.
 *
 *  1. Partners are merged into *clusters* so a couple always shares a row.
 *  2. Each cluster gets a row based on its longest ancestor chain
 *     (grandparents -> parents -> children ...).
 *  3. Row by row, clusters are ordered by where their parents sit and packed
 *     left to right; each row is then shifted so it lines up under its parents
 *     (rows with no parents are centred on the widest row).
 *
 * The result is a Map of personId -> { x, y } in React Flow coordinates.
 */

// Must match the size the PersonNode renders at (see PersonNode.jsx).
export const NODE_WIDTH = 184;
export const NODE_HEIGHT = 76;

const MEMBER_GAP = 32;
const CLUSTER_GAP = 72;
const ROW_GAP = 110;
const MARGIN = 60;

function createDisjointSet(ids) {
  const parent = new Map(ids.map((id) => [id, id]));

  const find = (id) => {
    let root = id;
    while (parent.get(root) !== root) root = parent.get(root);
    while (parent.get(id) !== root) {
      const next = parent.get(id);
      parent.set(id, root);
      id = next;
    }
    return root;
  };

  const union = (a, b) => {
    const rootA = find(a);
    const rootB = find(b);
    if (rootA !== rootB) parent.set(rootA, rootB);
  };

  return { find, union };
}

function average(values) {
  if (values.length === 0) return null;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

export function layoutPeople(tree) {
  const positions = new Map();
  const ids = Object.keys(tree.people);
  if (ids.length === 0) return positions;

  // 1. Couples (and any partner chain) share one cluster.
  const { find, union } = createDisjointSet(ids);
  for (const id of ids) {
    for (const partnerId of tree.people[id].partners) {
      if (tree.people[partnerId]) union(id, partnerId);
    }
  }

  const groups = new Map();
  for (const id of ids) {
    const root = find(id);
    let group = groups.get(root);
    if (!group) {
      group = { id: root, members: [] };
      groups.set(root, group);
    }
    group.members.push(id);
  }

  // Parent links between clusters (deduplicated, self-references dropped).
  const parentGroups = new Map();
  const childGroups = new Map();
  for (const groupId of groups.keys()) {
    parentGroups.set(groupId, new Set());
    childGroups.set(groupId, []);
  }
  for (const id of ids) {
    const childGroupId = find(id);
    for (const parentId of tree.people[id].parents) {
      if (!tree.people[parentId]) continue;
      const parentGroupId = find(parentId);
      if (parentGroupId === childGroupId) continue;
      if (parentGroups.get(childGroupId).has(parentGroupId)) continue;
      parentGroups.get(childGroupId).add(parentGroupId);
      childGroups.get(parentGroupId).push(childGroupId);
    }
  }

  // 2. Row of each cluster = longest path from an ancestor cluster.
  //    Kahn's algorithm also keeps cycles (bad data) from hanging the layout.
  const depth = new Map();
  const unresolvedParents = new Map();
  for (const groupId of groups.keys()) {
    unresolvedParents.set(groupId, parentGroups.get(groupId).size);
  }

  const queue = [];
  for (const groupId of groups.keys()) {
    if (unresolvedParents.get(groupId) === 0) {
      depth.set(groupId, 0);
      queue.push(groupId);
    }
  }

  while (queue.length > 0) {
    const groupId = queue.shift();
    const nextDepth = depth.get(groupId) + 1;
    for (const childGroupId of childGroups.get(groupId)) {
      depth.set(childGroupId, Math.max(depth.get(childGroupId) ?? 0, nextDepth));
      const remaining = unresolvedParents.get(childGroupId) - 1;
      unresolvedParents.set(childGroupId, remaining);
      if (remaining === 0) queue.push(childGroupId);
    }
  }
  for (const groupId of groups.keys()) {
    if (!depth.has(groupId)) depth.set(groupId, 0);
  }

  const levels = [...new Set(depth.values())].sort((a, b) => a - b);
  const rankOfDepth = new Map(levels.map((level, index) => [level, index]));

  const rows = new Map();
  const creationIndex = new Map();
  let index = 0;
  for (const group of groups.values()) {
    creationIndex.set(group.id, index++);
    const rank = rankOfDepth.get(depth.get(group.id));
    if (!rows.has(rank)) rows.set(rank, []);
    rows.get(rank).push(group);
  }

  // 3. Order and pack each row.
  const centerX = new Map();
  const rowWidths = new Map();
  const ranks = [...rows.keys()].sort((a, b) => a - b);

  const parentCenter = (groupId) => {
    const centers = [...parentGroups.get(groupId)]
      .map((parentGroupId) => centerX.get(parentGroupId))
      .filter((value) => value !== undefined);
    return average(centers);
  };

  const memberParentCenter = (personId) => {
    const person = tree.people[personId];
    const centers = person.parents
      .filter((parentId) => tree.people[parentId])
      .map((parentId) => centerX.get(find(parentId)))
      .filter((value) => value !== undefined);
    return average(centers);
  };

  for (const rank of ranks) {
    const rowGroups = rows.get(rank);

    rowGroups.sort((a, b) => {
      const aCenter = parentCenter(a.id);
      const bCenter = parentCenter(b.id);
      if (aCenter === null && bCenter === null) return creationIndex.get(a.id) - creationIndex.get(b.id);
      if (aCenter === null) return 1;
      if (bCenter === null) return -1;
      return aCenter - bCenter || creationIndex.get(a.id) - creationIndex.get(b.id);
    });

    // Inside a couple, put the person whose parents are closest on the left so
    // the couple lines up under the family it came from.
    for (const group of rowGroups) {
      if (group.members.length < 2) continue;
      const members = group.members.map((personId, memberIndex) => ({
        personId,
        memberIndex,
        center: memberParentCenter(personId),
      }));
      members.sort((a, b) => {
        if (a.center === null && b.center === null) return a.memberIndex - b.memberIndex;
        if (a.center === null) return 1;
        if (b.center === null) return -1;
        return a.center - b.center || a.memberIndex - b.memberIndex;
      });
      group.members = members.map((member) => member.personId);
    }

    let cursor = 0;
    for (const group of rowGroups) {
      const width = group.members.length * NODE_WIDTH + (group.members.length - 1) * MEMBER_GAP;
      group.left = cursor;
      group.width = width;
      centerX.set(group.id, cursor + width / 2);
      cursor += width + CLUSTER_GAP;
    }
    rowWidths.set(rank, cursor - CLUSTER_GAP);
  }

  // Shift every row so its clusters sit under their parents. Using one shift
  // for the whole row keeps the spacing inside the row intact.
  const widestRow = Math.max(...rowWidths.values());
  const rowOffset = new Map();

  for (const rank of ranks) {
    const shifts = [];

    for (const group of rows.get(rank)) {
      const parents = [...parentGroups.get(group.id)]
        .map((parentGroupId) => {
          const parentOffset = rowOffset.get(rankOfDepth.get(depth.get(parentGroupId)));
          if (parentOffset === undefined) return null;
          const parentGroup = groups.get(parentGroupId);
          return parentGroup.left + parentGroup.width / 2 + parentOffset;
        })
        .filter((value) => value !== null);

      if (parents.length === 0) continue;
      shifts.push(average(parents) - (group.left + group.width / 2));
    }

    const offset = shifts.length > 0 ? average(shifts) : (widestRow - rowWidths.get(rank)) / 2;
    rowOffset.set(rank, offset);
  }

  const placed = new Map();
  for (const rank of ranks) {
    const offset = rowOffset.get(rank);
    const y = rank * (NODE_HEIGHT + ROW_GAP);
    for (const group of rows.get(rank)) {
      group.members.forEach((personId, memberIndex) => {
        placed.set(personId, {
          x: group.left + offset + memberIndex * (NODE_WIDTH + MEMBER_GAP),
          y,
        });
      });
    }
  }

  const minX = Math.min(...[...placed.values()].map((p) => p.x));
  for (const [personId, point] of placed) {
    positions.set(personId, { x: point.x - minX + MARGIN, y: point.y + MARGIN });
  }

  return positions;
}
