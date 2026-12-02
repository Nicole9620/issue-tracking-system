'use client';
// Create / edit issue dialog (Jira-style): type, summary, rich description, priority, tags, attachments, people ...
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { api, errorMessage, uploadFile } from '@/lib/api';
import { useApp } from '@/context/AppContext';
import { CUSTOMER_VALUES, ISSUE_TYPES, navigate, PRIORITIES, STATUSES } from '@/lib/utils';
import type { Issue, Meta, User } from '@/lib/types';
import { PriorityIcon, TypeIcon } from './Icons';
import RichText, { type RichTextHandle } from './RichText';
import TagInput from './TagInput';
import Dropzone from './Dropzone';

// Fields the user may hide with "Configure Fields" (type, summary and reporter are always shown)
const OPTIONAL_FIELDS: [string, string][] = [
  ['customer_issue', 'Customer issue'], ['description', 'Description'], ['priority', 'Priority'],
  ['affects_versions', 'Affects Version/s'], ['components', 'Component/s'], ['labels', 'Labels'],
  ['environment', 'Environment'], ['attachment', 'Attachment'], ['assignee', 'Assignee'],
  ['secondary_assignee', 'Secondary Assignee'],
];
const loadHidden = (): string[] => { try { return JSON.parse(localStorage.getItem('hiddenFields') || '[]'); } catch { return []; } };
const saveHidden = (list: string[]) => { try { localStorage.setItem('hiddenFields', JSON.stringify(list)); } catch { /* ignore */ } };

const Row = ({ label, required, hidden, children }: { label: string; required?: boolean; hidden?: boolean; children: ReactNode }) => (
  <div className="frow" hidden={hidden}>
    <label>{label}{required && <span className="req">*</span>}</label>
    <div className="fctl">{children}</div>
  </div>
);

const UserOptions = ({ users, empty }: { users: User[]; empty: string | null }) => (
  <>
    {empty !== null && <option value="">{empty}</option>}
    {users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
  </>
);

interface Props {
  issue?: Issue;                                   // pass an issue to edit it
  notice?: string;                                 // green message ("Issue #3 created")
  defaultType?: string;
  defaultAnother?: boolean;
  onSaved: (saved: Issue, another: boolean) => void;
  onCancel: () => void;
}

export function IssueForm({ issue, notice, defaultType, defaultAnother = false, onSaved, onCancel }: Props) {
  const { me, users } = useApp();
  const editing = !!issue;
  const rte = useRef<RichTextHandle>(null);

  const [meta, setMeta] = useState<Meta>({ versions: [], components: [], labels: [] });
  useEffect(() => { api<Meta>('GET', '/meta').then(setMeta).catch(() => {}); }, []);

  // Form fields (the description lives inside the RichText editor)
  const [issueType, setIssueType] = useState(issue?.issue_type || defaultType || 'Bug');
  const [title, setTitle] = useState(issue?.title || '');
  const [customer, setCustomer] = useState(issue?.customer_issue || 'None');
  const [priority, setPriority] = useState(issue?.priority || 'Medium');
  const [versions, setVersions] = useState<string[]>(issue?.affects_versions || []);
  const [components, setComponents] = useState<string[]>(issue?.components || []);
  const [labels, setLabels] = useState<string[]>(issue?.labels || []);
  const [environment, setEnvironment] = useState(issue?.environment || '');
  const [assignee, setAssignee] = useState(issue?.assignee_id ? String(issue.assignee_id) : '');
  const [secondary, setSecondary] = useState(issue?.secondary_assignee_id ? String(issue.secondary_assignee_id) : '');
  const [reporter, setReporter] = useState(String(issue?.reporter_id ?? me?.id ?? ''));
  const [status, setStatus] = useState(issue?.status || 'Open');
  const [gdpr, setGdpr] = useState(!!issue?.gdpr);
  const [gdprNotes, setGdprNotes] = useState(issue?.gdpr_notes || '');
  const [releaseNotes, setReleaseNotes] = useState(issue?.release_notes || '');
  const [snow, setSnow] = useState(issue?.servicenow_ref || '');
  const [another, setAnother] = useState(defaultAnother);
  const [newFiles, setNewFiles] = useState<File[]>([]);
  const [removed, setRemoved] = useState<number[]>([]);

  // UI state
  const [tab, setTab] = useState<'main' | 'gdpr' | 'release' | 'snow'>('main');
  const [hidden, setHidden] = useState<string[]>([]);
  const [cfgOpen, setCfgOpen] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  useEffect(() => { setHidden(loadHidden()); }, []);
  const titleBox = useRef<HTMLInputElement>(null);

  const toggleField = (key: string, show: boolean) => {
    const list = hidden.filter((k) => k !== key);
    if (!show) list.push(key);
    setHidden(list);
    saveHidden(list);
  };
  const isHidden = (key: string) => hidden.includes(key);

  const submit = async (ev: FormEvent) => {
    ev.preventDefault();
    setError('');
    if (!title.trim()) {
      setTab('main');
      setTimeout(() => titleBox.current?.focus());
      setError('Summary is required');
      return;
    }
    const data: Record<string, unknown> = {
      issue_type: issueType, title, customer_issue: customer, description: rte.current?.getHtml() ?? '',
      priority, affects_versions: versions, components, labels, environment,
      assignee_id: assignee || null, secondary_assignee_id: secondary || null, reporter_id: Number(reporter),
      gdpr, gdpr_notes: gdprNotes, release_notes: releaseNotes, servicenow_ref: snow,
    };
    if (editing) data.status = status;

    setSaving(true);
    try {
      const saved = editing ? await api<Issue>('PUT', '/issues/' + issue!.id, data) : await api<Issue>('POST', '/issues', data);

      // Attachments: delete removed ones, upload new ones
      const failed: string[] = [];
      for (const id of removed) await api('DELETE', '/attachments/' + id).catch((e) => failed.push(errorMessage(e)));
      for (const file of newFiles) await uploadFile(saved.id, file).catch((e) => failed.push(`${file.name}: ${errorMessage(e)}`));
      if (failed.length) alert('Issue saved, but some attachments failed:\n' + failed.join('\n'));

      onSaved(saved, another);
    } catch (e) {
      setError(errorMessage(e));
      setSaving(false);
    }
  };

  const tabBtn = (key: typeof tab, label: string) =>
    <button type="button" className={tab === key ? 'active' : ''} onClick={() => setTab(key)}>{label}</button>;

  return (
    <form className="dialog" noValidate onSubmit={submit}>
      <div className="dialog-head">
        <h2>{editing ? 'Edit Issue #' + issue!.id : 'Create Issue'}</h2>
        <div className="cfg-wrap">
          <button type="button" className="sec" onClick={() => setCfgOpen(!cfgOpen)}>⚙ Configure Fields</button>
          {cfgOpen && (
            <div className="cfg-menu"><p className="meta">Show or hide fields</p>
              {OPTIONAL_FIELDS.map(([k, l]) => (
                <label key={k}><input type="checkbox" checked={!isHidden(k)} onChange={(e) => toggleField(k, e.target.checked)} /> {l}</label>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="dialog-body">
        {notice && <p className="notice">✔ {notice}</p>}
        <Row label="Issue Type" required>
          <div className="sel-wrap">
            <span className="sel-icon"><TypeIcon type={issueType} /></span>
            <select value={issueType} onChange={(e) => setIssueType(e.target.value)}>{ISSUE_TYPES.map((t) => <option key={t}>{t}</option>)}</select>
          </div>
        </Row>
        <hr />
        <div className="ftabs" role="tablist">
          {tabBtn('main', 'Field Tab')}{tabBtn('gdpr', 'GDPR')}{tabBtn('release', 'Release Notes')}{tabBtn('snow', 'ServiceNow')}
        </div>

        {/* Panels stay mounted (just hidden) so the editor and files keep their content when switching tabs */}
        <div hidden={tab !== 'main'}>
          <Row label="Summary" required><input ref={titleBox} maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)} /></Row>
          <Row label="Customer issue" hidden={isHidden('customer_issue')}>
            <select value={customer} onChange={(e) => setCustomer(e.target.value)}>{CUSTOMER_VALUES.map((v) => <option key={v}>{v}</option>)}</select>
          </Row>
          <Row label="Description" hidden={isHidden('description')}><RichText ref={rte} initialHtml={issue?.description || ''} /></Row>
          <Row label="Priority" hidden={isHidden('priority')}>
            <div className="sel-wrap">
              <span className="sel-icon"><PriorityIcon priority={priority} /></span>
              <select value={priority} onChange={(e) => setPriority(e.target.value)}>{PRIORITIES.map((p) => <option key={p}>{p}</option>)}</select>
            </div>
          </Row>
          <Row label="Affects Version/s" hidden={isHidden('affects_versions')}>
            <TagInput values={versions} onChange={setVersions} suggestions={meta.versions} />
            <p className="hint">Start typing to get a list of possible matches or press down to select.</p>
          </Row>
          <Row label="Component/s" hidden={isHidden('components')}>
            <TagInput values={components} onChange={setComponents} suggestions={meta.components} />
            <p className="hint">Type a component name and press Enter.</p>
          </Row>
          <Row label="Labels" hidden={isHidden('labels')}>
            <TagInput values={labels} onChange={setLabels} suggestions={meta.labels} />
            <p className="hint">Begin typing to find and create labels or press down to select a suggested label.</p>
          </Row>
          <Row label="Environment" hidden={isHidden('environment')}>
            <textarea rows={3} maxLength={2000} value={environment} onChange={(e) => setEnvironment(e.target.value)} />
            <p className="hint">For example operating system, software platform and/or hardware specifications (include as appropriate for the issue).</p>
          </Row>
          <Row label="Attachment" hidden={isHidden('attachment')}>
            <Dropzone existing={issue?.attachments || []} newFiles={newFiles} setNewFiles={setNewFiles} removed={removed} setRemoved={setRemoved} />
          </Row>
          <Row label="Assignee" hidden={isHidden('assignee')}>
            <select value={assignee} onChange={(e) => setAssignee(e.target.value)}><UserOptions users={users} empty="Automatic" /></select>
            <a href="#" className="link" onClick={(e) => { e.preventDefault(); if (me) setAssignee(String(me.id)); }}>Assign to me</a>
          </Row>
          <Row label="Secondary Assignee" hidden={isHidden('secondary_assignee')}>
            <div className="with-icon">
              <select value={secondary} onChange={(e) => setSecondary(e.target.value)}><UserOptions users={users} empty="" /></select>
              <span title="Team member">👥</span>
            </div>
          </Row>
          <Row label="Reporter" required>
            <select value={reporter} onChange={(e) => setReporter(e.target.value)}><UserOptions users={users} empty={null} /></select>
            <p className="hint">Start typing to get a list of possible matches.</p>
          </Row>
          {editing && (
            <Row label="Status">
              <select value={status} onChange={(e) => setStatus(e.target.value)}>{STATUSES.map((s) => <option key={s}>{s}</option>)}</select>
            </Row>
          )}
        </div>

        <div hidden={tab !== 'gdpr'}>
          <Row label="Personal data">
            <label className="check"><input type="checkbox" checked={gdpr} onChange={(e) => setGdpr(e.target.checked)} /> This issue contains personal data (GDPR)</label>
          </Row>
          <Row label="GDPR notes"><textarea rows={4} maxLength={2000} value={gdprNotes} onChange={(e) => setGdprNotes(e.target.value)} /></Row>
        </div>
        <div hidden={tab !== 'release'}>
          <Row label="Release notes">
            <textarea rows={6} maxLength={5000} value={releaseNotes} onChange={(e) => setReleaseNotes(e.target.value)} />
            <p className="hint">Shown to users when this change is released.</p>
          </Row>
        </div>
        <div hidden={tab !== 'snow'}>
          <Row label="ServiceNow ref"><input maxLength={100} placeholder="e.g. INC0012345" value={snow} onChange={(e) => setSnow(e.target.value)} /></Row>
        </div>
      </div>

      <div className="dialog-foot">
        <p className="err">{error}</p>
        {!editing && <label className="check"><input type="checkbox" checked={another} onChange={(e) => setAnother(e.target.checked)} /> Create another</label>}
        <button disabled={saving}>{editing ? 'Save' : 'Create'}</button>
        <a href="#" className="link" onClick={(e) => { e.preventDefault(); onCancel(); }}>Cancel</a>
      </div>
    </form>
  );
}

// The "New issue" page: after saving it opens the issue, or (with "Create another") shows a fresh form
export function CreateIssue() {
  const [round, setRound] = useState({ key: 0, notice: '', type: '', another: false });
  return (
    <IssueForm
      key={round.key} notice={round.notice} defaultType={round.type || undefined} defaultAnother={round.another}
      onCancel={() => navigate('#/')}
      onSaved={(saved, another) => {
        if (another) setRound({ key: round.key + 1, notice: `Issue #${saved.id} created: ${saved.title}`, type: saved.issue_type, another: true });
        else navigate('#/issue/' + saved.id);
      }}
    />
  );
}
