/**
 * Data model for the family tree.
 *
 * A tree is a plain object:
 *
 *   {
 *     version: 1,
 *     people: {
 *       [id]: {
 *         id, name, gender, birth, death,
 *         parents: [personId, ...],
 *         partners: [personId, ...],
 *       },
 *     },
 *   }
 *
 * Relationships are stored on both people (parent <-> child, partner <-> partner)
 * by the helpers below, so every change keeps the tree consistent.
 * All helpers are pure: they return a new tree instead of mutating the old one.
 */

export const GENDERS = ['female', 'male', 'other', 'unspecified'];

const EDITABLE_FIELDS = ['name', 'gender', 'birth', 'death'];

export function createId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `p_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * Placeholder names keep the tree readable before anyone is renamed:
 * "Parent 1", "Child 2", ... The first free number is used.
 */
export function nextPersonName(tree, base) {
  const used = new Set(Object.values(tree.people).map((person) => person.name));
  let index = 1;
  while (used.has(`${base} ${index}`)) index += 1;
  return `${base} ${index}`;
}

export function createPerson(overrides = {}) {
  return {
    id: overrides.id ?? createId(),
    name: overrides.name ?? 'Person',
    gender: overrides.gender ?? 'unspecified',
    birth: overrides.birth ?? '',
    death: overrides.death ?? '',
    parents: [...(overrides.parents ?? [])],
    partners: [...(overrides.partners ?? [])],
  };
}

export function emptyTree() {
  return { version: 1, people: {} };
}

export function personCount(tree) {
  return Object.keys(tree.people).length;
}

function withLink(links, id) {
  return links.includes(id) ? links : [...links, id];
}

function updatePeople(tree, updaters) {
  const people = { ...tree.people };
  let changed = false;

  for (const [id, updater] of Object.entries(updaters)) {
    if (!people[id]) continue;
    const next = updater(people[id]);
    if (next !== people[id]) {
      people[id] = next;
      changed = true;
    }
  }

  return changed ? { ...tree, people } : tree;
}

export function addPerson(tree, personData = {}) {
  const person = createPerson(personData);
  return {
    tree: { ...tree, people: { ...tree.people, [person.id]: person } },
    id: person.id,
  };
}

export function linkPartners(tree, aId, bId) {
  if (!tree.people[aId] || !tree.people[bId] || aId === bId) return tree;
  return updatePeople(tree, {
    [aId]: (person) => ({ ...person, partners: withLink(person.partners, bId) }),
    [bId]: (person) => ({ ...person, partners: withLink(person.partners, aId) }),
  });
}

export function linkParentChild(tree, parentId, childId) {
  if (!tree.people[parentId] || !tree.people[childId] || parentId === childId) return tree;
  return updatePeople(tree, {
    [childId]: (person) => ({ ...person, parents: withLink(person.parents, parentId) }),
  });
}

/**
 * Adds a partner for `personId`. Returns the new person's id.
 */
export function addPartner(tree, personId) {
  if (!tree.people[personId]) return { tree, id: null };
  const partner = createPerson({ name: nextPersonName(tree, 'Partner') });
  const withPartner = addPerson(tree, partner);
  return {
    tree: linkPartners(withPartner.tree, personId, partner.id),
    id: partner.id,
  };
}

/**
 * Adds a child for `personId`. When the person has exactly one partner, that
 * partner becomes the second parent automatically.
 */
export function addChild(tree, parentId) {
  const parent = tree.people[parentId];
  if (!parent) return { tree, id: null };

  const partners = parent.partners.filter((id) => tree.people[id]);
  const coParent = partners.length === 1 ? partners[0] : null;
  const child = createPerson({
    name: nextPersonName(tree, 'Kid'),
    parents: coParent ? [parentId, coParent] : [parentId],
  });

  return addPerson(tree, child);
}

/**
 * Adds a parent for `childId`. When the child already has exactly one parent
 * without a partner, the two parents are linked as partners.
 */
export function addParent(tree, childId) {
  const child = tree.people[childId];
  if (!child) return { tree, id: null };

  const newParent = createPerson({ name: nextPersonName(tree, 'Parent') });
  let next = addPerson(tree, newParent).tree;
  next = linkParentChild(next, newParent.id, childId);

  const existingParents = child.parents.filter((id) => tree.people[id]);
  if (existingParents.length === 1) {
    const existing = tree.people[existingParents[0]];
    if (existing.partners.length === 0) {
      next = linkPartners(next, existing.id, newParent.id);
    }
  }

  return { tree: next, id: newParent.id };
}

export function updatePerson(tree, id, patch) {
  return updatePeople(tree, {
    [id]: (person) => {
      const next = { ...person };
      for (const field of EDITABLE_FIELDS) {
        if (field in patch && patch[field] !== person[field]) next[field] = patch[field];
      }
      return next;
    },
  });
}

/**
 * Removes a person and every reference to them. Their children stay in the
 * tree, attached to any remaining parent.
 */
export function removePerson(tree, id) {
  if (!tree.people[id]) return tree;

  const people = {};
  for (const [personId, person] of Object.entries(tree.people)) {
    if (personId === id) continue;
    people[personId] = {
      ...person,
      parents: person.parents.filter((parentId) => parentId !== id),
      partners: person.partners.filter((partnerId) => partnerId !== id),
    };
  }
  return { ...tree, people };
}

export function isValidTree(value) {
  if (!value || typeof value !== 'object') return false;
  if (!value.people || typeof value.people !== 'object' || Array.isArray(value.people)) return false;

  return Object.entries(value.people).every(([id, person]) => {
    if (!person || typeof person !== 'object') return false;
    if (typeof person.id !== 'string' || person.id !== id) return false;
    if (typeof person.name !== 'string') return false;
    if (!Array.isArray(person.parents) || !person.parents.every((p) => typeof p === 'string')) return false;
    if (!Array.isArray(person.partners) || !person.partners.every((p) => typeof p === 'string')) return false;
    return true;
  });
}

/** Fills in missing fields and drops links to people that no longer exist. */
export function normalizeTree(value) {
  const people = {};

  for (const [id, person] of Object.entries(value.people)) {
    people[id] = createPerson({ ...person, id });
  }

  for (const person of Object.values(people)) {
    person.parents = person.parents.filter((parentId) => people[parentId] && parentId !== person.id);
    person.partners = person.partners.filter((partnerId) => people[partnerId] && partnerId !== person.id);
  }

  return { version: 1, people };
}

export function demoTree() {
  const people = {};
  const add = (id, name, gender, birth, death = '') => {
    people[id] = createPerson({ id, name, gender, birth, death });
  };

  add('gp1', 'Grandparent 1', 'male');
  add('gp2', 'Grandparent 2', 'female');
  add('gp3', 'Grandparent 3', 'male');
  add('gp4', 'Grandparent 4', 'female');
  add('p1', 'Parent 1', 'male');
  add('p2', 'Parent 2', 'female');
  add('c1', 'Kid 1', 'female');
  add('s1', 'Partner 1', 'female');
  add('c2', 'Kid 2', 'male');
  add('c3', 'Grandkid 1', 'male');

  let tree = { version: 1, people };
  tree = linkPartners(tree, 'gp1', 'gp2');
  tree = linkPartners(tree, 'gp3', 'gp4');
  tree = linkPartners(tree, 'p1', 'p2');
  tree = linkPartners(tree, 'c1', 's1');

  for (const parentId of ['gp1', 'gp2']) tree = linkParentChild(tree, parentId, 'p1');
  for (const parentId of ['gp3', 'gp4']) tree = linkParentChild(tree, parentId, 'p2');
  for (const parentId of ['p1', 'p2']) {
    tree = linkParentChild(tree, parentId, 'c1');
    tree = linkParentChild(tree, parentId, 'c2');
  }
  for (const parentId of ['c1', 's1']) tree = linkParentChild(tree, parentId, 'c3');

  return tree;
}
