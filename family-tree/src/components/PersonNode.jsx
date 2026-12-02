import { memo } from 'react';
import { Handle, Position } from 'reactflow';
import { NODE_HEIGHT, NODE_WIDTH } from '../model/layout';

const GENDER_CLASS = {
  female: 'person-node--female',
  male: 'person-node--male',
  other: 'person-node--other',
  unspecified: '',
};

function formatLifespan({ birth, death }) {
  if (birth && death) return `${birth} – ${death}`;
  if (birth) return `b. ${birth}`;
  if (death) return `d. ${death}`;
  return '';
}

function PersonNode({ data, selected }) {
  const { person, collapsed = false, hiddenCount = 0, hasChildren = false, onToggle } = data;
  const lifespan = formatLifespan(person);
  const className = ['person-node', GENDER_CLASS[person.gender] ?? '', selected ? 'person-node--selected' : '']
    .filter(Boolean)
    .join(' ');

  const hiddenLabel = `${hiddenCount} ${hiddenCount === 1 ? 'person' : 'people'}`;

  return (
    <div className={className} style={{ width: NODE_WIDTH, minHeight: NODE_HEIGHT }}>
      {/* Handles are invisible: relationships are edited in the side panel. */}
      <Handle type="target" position={Position.Top} id="top" className="person-handle" />
      <Handle type="source" position={Position.Bottom} id="bottom" className="person-handle" />
      <Handle type="source" position={Position.Right} id="right" className="person-handle" />
      <Handle type="target" position={Position.Left} id="left" className="person-handle" />

      <span className="person-node__name">{person.name || 'Person'}</span>
      {lifespan && <span className="person-node__meta">{lifespan}</span>}

      {hasChildren && (
        <button
          type="button"
          className={`person-node__toggle nodrag nopan${collapsed ? ' person-node__toggle--collapsed' : ''}`}
          aria-expanded={!collapsed}
          aria-label={collapsed ? `Expand ${hiddenLabel}` : 'Collapse descendants'}
          title={collapsed ? `Expand ${hiddenLabel}` : 'Collapse descendants'}
          onClick={(event) => {
            event.stopPropagation();
            onToggle?.(person.id);
          }}
        >
          <span
            className={`person-node__chevron ${collapsed ? 'person-node__chevron--down' : 'person-node__chevron--up'}`}
            aria-hidden="true"
          >
            &gt;
          </span>
          {collapsed && <span className="person-node__count">{hiddenCount}</span>}
        </button>
      )}
    </div>
  );
}

export default memo(PersonNode);
