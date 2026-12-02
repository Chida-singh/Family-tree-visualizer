import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import ReactFlow, { Background, Controls, MiniMap, useNodesState } from 'reactflow';
import 'reactflow/dist/style.css';
import PersonNode from './components/PersonNode';
import Sidebar from './components/Sidebar';
import { useFamilyTree } from './hooks/useFamilyTree';
import { buildGraph } from './model/graph';
import { personCount } from './model/familyTree';

// Defined once, outside the component, so React Flow doesn't remount nodes.
const nodeTypes = { person: PersonNode };
const fitViewOptions = { padding: 0.25, maxZoom: 1.1 };
const SNAP_GRID = [20, 20];
const MINIMAP_COLORS = {
  female: '#db2777',
  male: '#2563eb',
  other: '#7c3aed',
  unspecified: '#94a3b8',
};

function minimapNodeColor(node) {
  return MINIMAP_COLORS[node?.data?.person?.gender] ?? MINIMAP_COLORS.unspecified;
}

function isEditableElement(target) {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
}

export default function App() {
  const treeApi = useFamilyTree();
  const { tree } = treeApi;
  const [selectedId, setSelectedId] = useState(null);
  const [collapsedIds, setCollapsedIds] = useState(() => new Set());
  const [customPositions, setCustomPositions] = useState(() => ({}));
  const customPositionsRef = useRef(customPositions);
  customPositionsRef.current = customPositions;
  const [snapToGrid, setSnapToGrid] = useState(true);
  const [mobilePanelOpen, setMobilePanelOpen] = useState(false);
  const [saveStatus, setSaveStatus] = useState('');
  const fileHandleRef = useRef(null);
  const saveTimerRef = useRef(null);

  const graph = useMemo(() => buildGraph(tree, selectedId, collapsedIds), [tree, selectedId, collapsedIds]);

  const toggleCollapse = useCallback((personId) => {
    setCollapsedIds((current) => {
      const next = new Set(current);
      if (next.has(personId)) next.delete(personId);
      else next.add(personId);
      return next;
    });
  }, []);

  const [nodes, setNodes, onNodesChange] = useNodesState([]);

  useEffect(() => {
    setNodes((prevNodes) => {
      const prevById = new Map(prevNodes.map((n) => [n.id, n]));
      return graph.nodes.map((node) => {
        const prev = prevById.get(node.id);
        const position = customPositionsRef.current[node.id] ?? node.position;
        return {
          ...prev,
          ...node,
          position,
          data: { ...node.data, onToggle: toggleCollapse },
        };
      });
    });
  }, [graph.nodes, toggleCollapse, setNodes]);

  const handleNodeDragStop = useCallback(
    (_, draggedNode) => {
      const layoutNode = graph.nodes.find((n) => n.id === draggedNode.id);
      if (!layoutNode) return;
      const dx = draggedNode.position.x - layoutNode.position.x;
      const dy = draggedNode.position.y - layoutNode.position.y;

      // If dropped within 10px of its layout position, snap it cleanly back to the tree layout.
      if (Math.hypot(dx, dy) < 10) {
        setCustomPositions((current) => {
          if (!(draggedNode.id in current)) return current;
          const next = { ...current };
          delete next[draggedNode.id];
          return next;
        });
        setNodes((prev) =>
          prev.map((n) => (n.id === draggedNode.id ? { ...n, position: layoutNode.position } : n)),
        );
        return;
      }

      setCustomPositions((current) => ({
        ...current,
        [draggedNode.id]: draggedNode.position,
      }));
    },
    [graph.nodes, setNodes],
  );

  const autoSnapLayout = useCallback(() => {
    setCustomPositions({});
    const layoutById = new Map(graph.nodes.map((n) => [n.id, n.position]));
    setNodes((prev) =>
      prev.map((n) => (layoutById.has(n.id) ? { ...n, position: layoutById.get(n.id) } : n)),
    );
  }, [graph.nodes, setNodes]);

  const hasCustomPositions = Object.keys(customPositions).length > 0;
  const edges = graph.edges;

  // A person hidden inside a collapsed branch stays selected in the data, but
  // the editor only shows people that are actually on the canvas.
  const selectedPerson =
    selectedId && !graph.hidden.has(selectedId) ? tree.people[selectedId] ?? null : null;
  const isEmpty = personCount(tree) === 0;

  const addPerson = () => {
    setSelectedId(treeApi.addPerson());
    setMobilePanelOpen(true);
  };

  const addChild = (parentId) => setSelectedId(treeApi.addChild(parentId));
  const addSibling = (personId) => setSelectedId(treeApi.addSibling(personId));
  const addPartner = (personId) => setSelectedId(treeApi.addPartner(personId));
  const addParent = (childId) => setSelectedId(treeApi.addParent(childId));

  const deletePersonById = useCallback(
    (personId) => {
      treeApi.removePerson(personId);
      setSelectedId(null);
      setCollapsedIds((current) => {
        if (!current.has(personId)) return current;
        const next = new Set(current);
        next.delete(personId);
        return next;
      });
      setCustomPositions((current) => {
        if (!(personId in current)) return current;
        const next = { ...current };
        delete next[personId];
        return next;
      });
    },
    [treeApi],
  );

  const removePerson = (personId) => {
    const person = tree.people[personId];
    if (!window.confirm(`Remove ${person?.name || 'this person'} from the tree?`)) return;
    deletePersonById(personId);
  };

  const showTemporarySaveStatus = useCallback((message) => {
    setSaveStatus(message);
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(() => setSaveStatus(''), 3000);
  }, []);

  const saveTreeToFile = useCallback(async () => {
    if (isEmpty) return;
    const contents = JSON.stringify(tree, null, 2);

    if (typeof window.showSaveFilePicker === 'function') {
      try {
        let handle = fileHandleRef.current;
        if (!handle) {
          handle = await window.showSaveFilePicker({
            suggestedName: 'family-tree.json',
            types: [{ description: 'JSON file', accept: { 'application/json': ['.json'] } }],
          });
          fileHandleRef.current = handle;
        }
        const writable = await handle.createWritable();
        await writable.write(contents);
        await writable.close();
        showTemporarySaveStatus(`Saved to ${handle.name}`);
        return;
      } catch (error) {
        if (error?.name === 'AbortError') return;
        fileHandleRef.current = null;
      }
    }

    const blob = new Blob([contents], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'family-tree.json';
    link.click();
    URL.revokeObjectURL(url);
    showTemporarySaveStatus('Saved family-tree.json');
  }, [isEmpty, tree, showTemporarySaveStatus]);

  useEffect(() => {
    const handleKeyDown = (event) => {
      const mod = event.ctrlKey || event.metaKey;
      const key = event.key.toLowerCase();

      if (mod && key === 's') {
        event.preventDefault();
        saveTreeToFile();
        return;
      }

      if (isEditableElement(event.target)) return;

      if (mod && key === 'z') {
        event.preventDefault();
        if (event.shiftKey) treeApi.redo();
        else treeApi.undo();
        return;
      }

      if (mod && key === 'y') {
        event.preventDefault();
        treeApi.redo();
        return;
      }

      if ((event.key === 'Delete' || event.key === 'Backspace') && selectedPerson) {
        event.preventDefault();
        deletePersonById(selectedPerson.id);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [deletePersonById, saveTreeToFile, selectedPerson, treeApi]);

  const clearTree = () => {
    if (!window.confirm('Clear the whole tree? This cannot be undone.')) return;
    treeApi.clearTree();
    setSelectedId(null);
    setCollapsedIds(new Set());
    setCustomPositions({});
  };

  const loadSample = () => {
    if (!isEmpty && !window.confirm('Replace the current tree with the sample family?')) return;
    treeApi.loadSample();
    setSelectedId(null);
    setCollapsedIds(new Set());
    setCustomPositions({});
  };

  const importTree = (value) => {
    const imported = treeApi.importTree(value);
    if (imported) {
      setSelectedId(null);
      setCollapsedIds(new Set());
      setCustomPositions({});
    }
    return imported;
  };

  return (
    <div className="app">
      <Sidebar
        tree={tree}
        selectedPerson={selectedPerson}
        mobileOpen={mobilePanelOpen}
        onToggleMobile={() => setMobilePanelOpen((open) => !open)}
        canUndo={treeApi.canUndo}
        canRedo={treeApi.canRedo}
        onUndo={treeApi.undo}
        onRedo={treeApi.redo}
        onSave={saveTreeToFile}
        saveStatus={saveStatus}
        onAddPerson={addPerson}
        onAddChild={addChild}
        onAddSibling={addSibling}
        onAddPartner={addPartner}
        onAddParent={addParent}
        onUpdatePerson={treeApi.updatePerson}
        onRemovePerson={removePerson}
        onLoadSample={loadSample}
        onClear={clearTree}
        onImport={importTree}
      />

      <main className="app__canvas">
        <ReactFlow
          nodes={nodes}
          edges={edges}
          nodeTypes={nodeTypes}
          onNodesChange={onNodesChange}
          onNodeDragStop={handleNodeDragStop}
          onNodeClick={(_, node) => {
            setSelectedId(node.id);
            setMobilePanelOpen(true);
          }}
          onPaneClick={() => {
            setSelectedId(null);
            setMobilePanelOpen(false);
          }}
          nodesDraggable
          nodesConnectable={false}
          snapToGrid={snapToGrid}
          snapGrid={SNAP_GRID}
          minZoom={0.2}
          fitView
          fitViewOptions={fitViewOptions}
        >
          <Background variant="dots" gap={20} size={1.2} color="#cbd5e1" />
          <Controls showInteractive={false} />
          <MiniMap
            pannable
            zoomable
            nodeColor={minimapNodeColor}
            maskColor="rgba(248, 250, 252, 0.72)"
            ariaLabel="Family tree overview"
          />
        </ReactFlow>

        {!isEmpty && (
          <div className="canvas-toolbar" role="toolbar" aria-label="Layout and snap controls">
            <button
              type="button"
              className={`button canvas-toolbar__btn${snapToGrid ? ' canvas-toolbar__btn--active' : ''}`}
              aria-pressed={snapToGrid}
              onClick={() => setSnapToGrid((current) => !current)}
              title="Snap nodes to the grid while dragging"
            >
              Grid snap: {snapToGrid ? 'On' : 'Off'}
            </button>
            <button
              type="button"
              className="button canvas-toolbar__btn"
              onClick={autoSnapLayout}
              disabled={!hasCustomPositions}
              title="Snap all moved nodes back into the automatic tree layout"
            >
              Auto-snap
            </button>
          </div>
        )}

        {isEmpty && (
          <div className="empty-state">
            <h2>Start your family tree</h2>
            <p>Add the first person, then build out their parents, partner and children from the panel.</p>
            <button type="button" className="button button--primary" onClick={addPerson}>
              Add first person
            </button>
          </div>
        )}
      </main>
    </div>
  );
}
