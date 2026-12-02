import { useRef, useState } from 'react';
import PersonEditor from './PersonEditor';
import { personCount } from '../model/familyTree';

export default function Sidebar({
  tree,
  selectedPerson,
  mobileOpen,
  onToggleMobile,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onSave,
  saveStatus,
  onAddPerson,
  onAddChild,
  onAddSibling,
  onAddPartner,
  onAddParent,
  onUpdatePerson,
  onRemovePerson,
  onLoadSample,
  onClear,
  onImport,
}) {
  const fileInputRef = useRef(null);
  const [importError, setImportError] = useState('');

  const count = personCount(tree);

  const handleImportFile = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    try {
      const parsed = JSON.parse(await file.text());
      setImportError(onImport(parsed) ? '' : 'That file does not look like a family tree.');
    } catch {
      setImportError('Could not read that file as JSON.');
    }
  };

  return (
    <aside className={`sidebar${mobileOpen ? ' sidebar--mobile-open' : ''}`}>
      <header className="sidebar__header">
        <div className="sidebar__title-row">
          <img src="/9093800.jpg" alt="" className="sidebar__logo" />
          <div>
            <h1>Family Tree</h1>
            <p className="sidebar__subtitle">Visual lineage builder</p>
          </div>
          <span className="sidebar__badge">
            {count === 0 ? 'Empty' : `${count} ${count === 1 ? 'person' : 'people'}`}
          </span>
          <button
            type="button"
            className="sidebar__mobile-toggle"
            aria-expanded={mobileOpen}
            aria-label={mobileOpen ? 'Collapse panel' : 'Expand panel'}
            onClick={onToggleMobile}
          >
            <span
              className={`person-node__chevron ${mobileOpen ? 'person-node__chevron--down' : 'person-node__chevron--up'}`}
              aria-hidden="true"
            >
              &gt;
            </span>
          </button>
        </div>
      </header>

      <div className="sidebar__body">
        <div className="sidebar__toolbar">
          <button type="button" className="button button--primary" onClick={onAddPerson}>
            + New person
          </button>
          <button
            type="button"
            className="button"
            onClick={onSave}
            disabled={count === 0}
            title="Save to local JSON file (Ctrl+S)"
          >
            Save
          </button>
          <button type="button" className="button" onClick={() => fileInputRef.current?.click()}>
            Import
          </button>
          <button
            type="button"
            className="button"
            onClick={onUndo}
            disabled={!canUndo}
            title="Undo (Ctrl+Z)"
          >
            Undo
          </button>
          <button
            type="button"
            className="button"
            onClick={onRedo}
            disabled={!canRedo}
            title="Redo (Ctrl+Y / Ctrl+Shift+Z)"
          >
            Redo
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            className="visually-hidden"
            onChange={handleImportFile}
          />
        </div>

        {saveStatus && <p className="sidebar__status">{saveStatus}</p>}
        {importError && <p className="sidebar__error">{importError}</p>}

        {selectedPerson ? (
          <PersonEditor
            person={selectedPerson}
            onUpdate={onUpdatePerson}
            onAddChild={onAddChild}
            onAddSibling={onAddSibling}
            onAddPartner={onAddPartner}
            onAddParent={onAddParent}
            onRemove={onRemovePerson}
          />
        ) : (
          <div className="sidebar__hint">
            <h2>How it works</h2>
            <ol>
              <li>Select a person on the canvas.</li>
              <li>Add parents, siblings, partners, or kids.</li>
              <li>Use Ctrl+Z / Ctrl+Y to undo or redo, Delete to remove, Ctrl+S to save.</li>
            </ol>
          </div>
        )}

        <footer className="sidebar__footer">
          <p>Changes are saved automatically in this browser.</p>
          <div className="sidebar__footer-actions">
            <button type="button" className="button button--link" onClick={onLoadSample}>
              Load sample
            </button>
            <button type="button" className="button button--link button--danger" onClick={onClear}>
              Clear tree
            </button>
          </div>
        </footer>
      </div>
    </aside>
  );
}
