'use client';
// Multi-value "tag" field: type + Enter/comma to add, suggestions via datalist, Backspace removes the last tag
import { useId, useState, type KeyboardEvent } from 'react';

interface Props { values: string[]; onChange: (v: string[]) => void; suggestions?: string[]; placeholder?: string }

export default function TagInput({ values, onChange, suggestions = [], placeholder = '' }: Props) {
  const listId = useId();
  const [draft, setDraft] = useState('');

  const add = (raw: string) => {
    const t = raw.trim().slice(0, 50);
    if (t && !values.includes(t)) onChange([...values, t]);
    setDraft('');
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); add(draft); }
    else if (e.key === 'Backspace' && !draft && values.length) onChange(values.slice(0, -1));
  };

  return (
    <div className="tags">
      <div className="tags-chips">
        {values.map((t, i) => (
          <span className="chip" key={t}>{t}
            <button type="button" aria-label={`Remove ${t}`} onClick={() => onChange(values.filter((_, j) => j !== i))}>×</button>
          </span>
        ))}
      </div>
      <input
        type="text" list={listId} placeholder={placeholder} autoComplete="off" value={draft}
        onChange={(e) => {
          const v = e.target.value;
          // Picking a datalist suggestion fires a change event with the full value
          const picked = suggestions.includes(v) && [undefined, 'insertReplacementText'].includes((e.nativeEvent as InputEvent).inputType);
          picked ? add(v) : setDraft(v);
        }}
        onKeyDown={onKeyDown}
        onBlur={() => add(draft)}
      />
      <datalist id={listId}>{suggestions.map((s) => <option key={s} value={s} />)}</datalist>
    </div>
  );
}
