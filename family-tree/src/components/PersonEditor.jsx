import { GENDERS } from '../model/familyTree';

const GENDER_LABELS = {
  female: 'Female',
  male: 'Male',
  other: 'Other',
  unspecified: 'Not set',
};

export default function PersonEditor({
  person,
  onUpdate,
  onAddChild,
  onAddSibling,
  onAddPartner,
  onAddParent,
  onRemove,
}) {
  const change = (field) => (event) => onUpdate(person.id, { [field]: event.target.value });

  const lifespan =
    person.birth && person.death
      ? `${person.birth} – ${person.death}`
      : person.birth
        ? `b. ${person.birth}`
        : person.death
          ? `d. ${person.death}`
          : 'No dates added';

  return (
    <div className="editor">
      <div className={`editor__summary editor__summary--${person.gender}`}>
        <div className="editor__summary-title">{person.name || 'Person'}</div>
        <div className="editor__summary-meta">{lifespan}</div>
      </div>

      <label className="field">
        <span className="field__label">Role / Label</span>
        <input value={person.name} onChange={change('name')} placeholder="e.g. Parent, Kid, Grandparent" />
      </label>

      <div className="field-row">
        <label className="field">
          <span className="field__label">Born</span>
          <input value={person.birth} onChange={change('birth')} placeholder="—" />
        </label>
        <label className="field">
          <span className="field__label">Died</span>
          <input value={person.death} onChange={change('death')} placeholder="—" />
        </label>
      </div>

      <label className="field">
        <span className="field__label">Gender</span>
        <select value={person.gender} onChange={change('gender')}>
          {GENDERS.map((gender) => (
            <option key={gender} value={gender}>
              {GENDER_LABELS[gender]}
            </option>
          ))}
        </select>
      </label>

      <div className="editor__group">
        <span className="field__label">Add relative</span>
        <div className="editor__actions">
          <button type="button" className="button" onClick={() => onAddChild(person.id)}>
            + Kid
          </button>
          <button type="button" className="button" onClick={() => onAddSibling(person.id)}>
            + Sibling
          </button>
          <button type="button" className="button" onClick={() => onAddPartner(person.id)}>
            + Partner
          </button>
          <button type="button" className="button" onClick={() => onAddParent(person.id)}>
            + Parent
          </button>
        </div>
      </div>

      <button type="button" className="button button--danger" onClick={() => onRemove(person.id)}>
        Remove person
      </button>
    </div>
  );
}
