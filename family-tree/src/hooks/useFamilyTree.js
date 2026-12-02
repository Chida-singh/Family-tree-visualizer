import { useCallback, useEffect, useState } from 'react';
import * as model from '../model/familyTree';

const STORAGE_KEY = 'family-tree.v4';

function readStoredTree() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return model.demoTree();
    const parsed = JSON.parse(raw);
    return model.isValidTree(parsed) ? model.normalizeTree(parsed) : model.demoTree();
  } catch {
    // Unreadable or corrupt storage: fall back to the sample tree.
    return model.demoTree();
  }
}

/**
 * Owns the tree and every edit to it. The tree is mirrored into localStorage,
 * so refreshing the page never loses work.
 */
export function useFamilyTree() {
  const [tree, setTree] = useState(readStoredTree);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(tree));
    } catch {
      // Storage may be full or blocked; the app keeps working in memory.
    }
  }, [tree]);

  const addPartner = useCallback(
    (personId) => {
      const result = model.addPartner(tree, personId);
      setTree(result.tree);
      return result.id;
    },
    [tree],
  );

  const addChild = useCallback(
    (parentId) => {
      const result = model.addChild(tree, parentId);
      setTree(result.tree);
      return result.id;
    },
    [tree],
  );

  const addParent = useCallback(
    (childId) => {
      const result = model.addParent(tree, childId);
      setTree(result.tree);
      return result.id;
    },
    [tree],
  );

  const addPerson = useCallback(() => {
    const person = model.createPerson({ name: model.nextPersonName(tree, 'Person') });
    setTree(model.addPerson(tree, person).tree);
    return person.id;
  }, [tree]);

  const updatePerson = useCallback((id, patch) => {
    setTree((current) => model.updatePerson(current, id, patch));
  }, []);

  const removePerson = useCallback((id) => {
    setTree((current) => model.removePerson(current, id));
  }, []);

  const importTree = useCallback((value) => {
    if (!model.isValidTree(value)) return false;
    setTree(model.normalizeTree(value));
    return true;
  }, []);

  const clearTree = useCallback(() => setTree(model.emptyTree()), []);
  const loadSample = useCallback(() => setTree(model.demoTree()), []);

  return {
    tree,
    addPerson,
    addPartner,
    addChild,
    addParent,
    updatePerson,
    removePerson,
    importTree,
    clearTree,
    loadSample,
  };
}
