'use client';
// Attachment drop zone (drag & drop or browse) + the list of existing / pending files
import { useRef, useState, type DragEvent, type KeyboardEvent } from 'react';
import { downloadFile, errorMessage } from '@/lib/api';
import { formatSize, MAX_BYTES } from '@/lib/utils';
import type { Attachment } from '@/lib/types';

interface Props {
  existing: Attachment[];                         // already on the issue (edit mode)
  newFiles: File[];                               // waiting to be uploaded on save
  setNewFiles: (f: File[]) => void;
  removed: number[];                              // existing attachments to delete on save
  setRemoved: (ids: number[]) => void;
}

export default function Dropzone({ existing, newFiles, setNewFiles, removed, setRemoved }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const [error, setError] = useState('');

  const addFiles = (list: FileList | null) => {
    setError('');
    const accepted: File[] = [];
    Array.from(list || []).forEach((f) => {
      if (f.size > MAX_BYTES) setError(`${f.name} is larger than 3 MB and was skipped.`);
      else if (f.size === 0) setError(`${f.name} is empty and was skipped.`);
      else accepted.push(f);
    });
    if (accepted.length) setNewFiles([...newFiles, ...accepted]);
  };

  const onDrop = (e: DragEvent) => { e.preventDefault(); setOver(false); addFiles(e.dataTransfer.files); };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.current?.click(); }
  };

  return (
    <>
      <div
        className={`drop${over ? ' over' : ''}`} tabIndex={0} onKeyDown={onKey} onDrop={onDrop}
        onDragEnter={(e) => { e.preventDefault(); setOver(true); }}
        onDragOver={(e) => { e.preventDefault(); setOver(true); }}
        onDragLeave={(e) => { e.preventDefault(); setOver(false); }}
      >
        <span className="drop-icon">☁</span> Drop files to attach, or{' '}
        <a href="#" className="browse" onClick={(e) => { e.preventDefault(); input.current?.click(); }}>browse</a>.
        <input ref={input} type="file" multiple hidden onChange={(e) => { addFiles(e.target.files); e.target.value = ''; }} />
      </div>
      <p className="err small">{error}</p>
      <ul className="files">
        {existing.filter((a) => !removed.includes(a.id)).map((a) => (
          <li key={'old' + a.id}>
            <a href="#" onClick={(e) => { e.preventDefault(); downloadFile('/attachments/' + a.id, a.filename).catch((er) => setError(errorMessage(er))); }}>{a.filename}</a>{' '}
            <span className="meta">{formatSize(a.size)}</span>
            <button type="button" className="x" aria-label="Remove" onClick={() => setRemoved([...removed, a.id])}>✕</button>
          </li>
        ))}
        {newFiles.map((f, i) => (
          <li key={'new' + i}>{f.name} <span className="meta">{formatSize(f.size)} · will upload on save</span>
            <button type="button" className="x" aria-label="Remove" onClick={() => setNewFiles(newFiles.filter((_, j) => j !== i))}>✕</button>
          </li>
        ))}
      </ul>
    </>
  );
}
