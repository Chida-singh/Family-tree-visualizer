import { useCallback, useEffect, useRef, useState } from 'react';
import * as model from '../model/familyTree';

const STORAGE_KEY = 'family-tree.v4';
const MAX_HISTORY = 50;
const COALESCE_MS = 600;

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
 * Owns the tree, undo/redo history, and every edit to it. The tree is mirrored
 * into localStorage, so refreshing the page never loses work.
 */
export function useFamilyTree() {
  const [history, setHistory] = useState(() => ({
    past: [],
    present: readStoredTree(),
    future: [],
  }));
  const lastEditRef = useRef({ key: null, time: 0 });
  const tree = history.present;

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(tree));
    } catch {
      // Storage may be full or blocked; the app keeps working in memory.
    }
  }, [tree]);

  const commit = useCallback((nextTree, coalesceKey = null) => {
    setHistory((current) => {
      if (nextTree === current.present) return current;

      const now = Date.now();
      const shouldCoalesce =
        coalesceKey &&
        lastEditRef.current.key === coalesceKey &&
        now - lastEditRef.current.time < COALESCE_MS &&
        current.past.length > 0;

      lastEditRef.current = { key: coalesceKey, time: now };

      if (shouldCoalesce) {
        return { ...current, present: nextTree, future: [] };
      }

      const past = [...current.past, current.present].slice(-MAX_HISTORY);
      return { past, present: nextTree, future: [] };
    });
  }, []);

  const addPartner = useCallback(
    (personId) => {
      const result = model.addPartner(tree, personId);
      commit(result.tree);
      return result.id;
    },
    [tree, commit],
  );

  const addChild = useCallback(
    (parentId) => {
      const result = model.addChild(tree, parentId);
      commit(result.tree);
      return result.id;
    },
    [tree, commit],
  );

  const addSibling = useCallback(
    (personId) => {
      const result = model.addSibling(tree, personId);
      commit(result.tree);
      return result.id;
    },
    [tree, commit],
  );

  const addParent = useCallback(
    (childId) => {
      const result = model.addParent(tree, childId);
      commit(result.tree);
      return result.id;
    },
    [tree, commit],
  );

  const addPerson = useCallback(() => {
    const person = model.createPerson({ name: model.nextPersonName(tree, 'Person') });
    commit(model.addPerson(tree, person).tree);
    return person.id;
  }, [tree, commit]);

  const updatePerson = useCallback(
    (id, patch) => {
      const fieldKey = `${id}:${Object.keys(patch).sort().join(',')}`;
      setHistory((current) => {
        const nextTree = model.updatePerson(current.present, id, patch);
        if (nextTree === current.present) return current;

        const now = Date.now();
        const shouldCoalesce =
          lastEditRef.current.key === fieldKey &&
          now - lastEditRef.current.time < COALESCE_MS &&
          current.past.length > 0;

        lastEditRef.current = { key: fieldKey, time: now };

        if (shouldCoalesce) {
          return { ...current, present: nextTree, future: [] };
        }

        const past = [...current.past, current.present].slice(-MAX_HISTORY);
        return { past, present: nextTree, future: [] };
      });
    },
    [],
  );

  const removePerson = useCallback(
    (id) => {
      lastEditRef.current = { key: null, time: 0 };
      setHistory((current) => {
        const nextTree = model.removePerson(current.present, id);
        if (nextTree === current.present) return current;
        const past = [...current.past, current.present].slice(-MAX_HISTORY);
        return { past, present: nextTree, future: [] };
      });
    },
    [],
  );

  const importTree = useCallback(
    (value) => {
      if (!model.isValidTree(value)) return false;
      commit(model.normalizeTree(value));
      return true;
    },
    [commit],
  );

  const clearTree = useCallback(() => commit(model.emptyTree()), [commit]);
  const loadSample = useCallback(() => commit(model.demoTree()), [commit]);

  const undo = useCallback(() => {
    lastEditRef.current = { key: null, time: 0 };
    setHistory((current) => {
      if (current.past.length === 0) return current;
      const previous = current.past[current.past.length - 1];
      return {
        past: current.past.slice(0, -1),
        present: previous,
        future: [current.present, ...current.future].slice(0, MAX_HISTORY),
      };
    });
  }, []);

  const redo = useCallback(() => {
    lastEditRef.current = { key: null, time: 0 };
    setHistory((current) => {
      if (current.future.length === 0) return current;
      const next = current.future[0];
      return {
        past: [...current.past, current.present].slice(-MAX_HISTORY),
        present: next,
        future: current.future.slice(1),
      };
    });
  }, []);

  return {
    tree,
    canUndo: history.past.length > 0,
    canRedo: history.future.length > 0,
    undo,
    redo,
    addPerson,
    addPartner,
    addChild,
    addSibling,
    addParent,
    updatePerson,
    removePerson,
    importTree,
    clearTree,
    loadSample,
  };
}
