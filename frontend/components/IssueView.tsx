'use client';
// Single issue page: details, status change, edit/delete, attachments, comments
import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { api, downloadFile, errorMessage } from '@/lib/api';
import { useApp } from '@/context/AppContext';
import { sanitizeHtml } from '@/lib/sanitize';
import { formatSize, initials, navigate, STATUSES } from '@/lib/utils';
import type { Issue } from '@/lib/types';
import { Avatar, PriorityIcon, StatusBadge, TypeIcon } from './Icons';
import { IssueForm } from './IssueForm';

const Chips = ({ list }: { list: string[] }) =>
  list.length ? <>{list.map((t) => <span className="chip static" key={t}>{t}</span>)}</> : <span className="meta">None</span>;
const Detail = ({ label, children }: { label: string; children: ReactNode }) => <div><dt>{label}</dt><dd>{children}</dd></div>;
const Person = ({ name }: { name: string | null }) => (name ? <>{name}</> : <span className="meta">Unassigned</span>);

export default function IssueView({ id }: { id: number }) {
  const { me } = useApp();
  const [issue, setIssue] = useState<Issue | null>(null);
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState('');
  const [comment, setComment] = useState('');

  const load = useCallback(() => api<Issue>('GET', '/issues/' + id).then((i) => { setIssue(i); setError(''); })
    .catch((e) => setError(errorMessage(e))), [id]);
  useEffect(() => { setEditing(false); load(); }, [load]);

  if (!issue || !me) return error ? <p className="err">{error}</p> : null;

  const comments = issue.comments || [];
  const attachments = issue.attachments || [];
  const canDelete = me.role === 'admin' || issue.created_by === me.id; // creator or admin
  const run = (p: Promise<unknown>, then?: () => void) => p.then(then || load).catch((e) => setError(errorMessage(e)));

  if (editing) {
    return <IssueForm issue={issue} onCancel={() => setEditing(false)} onSaved={() => { setEditing(false); load(); }} />;
  }

  const postComment = (e: FormEvent) => {
    e.preventDefault();
    run(api('POST', `/issues/${issue.id}/comments`, { body: comment }), () => { setComment(''); load(); });
  };

  return (
    <>
      <div className="card">
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <button className="sec" onClick={() => navigate('#/')}>← Back</button>
          <button className="sec" onClick={() => setEditing(true)}>Edit</button>
        </div>
        <h2><TypeIcon type={issue.issue_type} /> #{issue.id} {issue.title}</h2>
        <StatusBadge status={issue.status} /> <span className="badge"><PriorityIcon priority={issue.priority} /> {issue.priority}</span>
        {issue.description
          ? <div className="rich" dangerouslySetInnerHTML={{ __html: sanitizeHtml(issue.description) }} />
          : <p className="meta">No description</p>}
        <dl className="details">
          <Detail label="Type">{issue.issue_type}</Detail>
          <Detail label="Assignee"><Person name={issue.assignee_name} /></Detail>
          <Detail label="Secondary assignee"><Person name={issue.secondary_assignee_name} /></Detail>
          <Detail label="Reporter">{issue.reporter_name}</Detail>
          <Detail label="Customer issue">{issue.customer_issue}</Detail>
          <Detail label="Affects version/s"><Chips list={issue.affects_versions} /></Detail>
          <Detail label="Component/s"><Chips list={issue.components} /></Detail>
          <Detail label="Labels"><Chips list={issue.labels} /></Detail>
          {issue.environment && <Detail label="Environment"><span style={{ whiteSpace: 'pre-wrap' }}>{issue.environment}</span></Detail>}
          {issue.gdpr && <Detail label="GDPR">Contains personal data{issue.gdpr_notes && <><br /><span className="meta">{issue.gdpr_notes}</span></>}</Detail>}
          {issue.release_notes && <Detail label="Release notes"><span style={{ whiteSpace: 'pre-wrap' }}>{issue.release_notes}</span></Detail>}
          {issue.servicenow_ref && <Detail label="ServiceNow">{issue.servicenow_ref}</Detail>}
          <Detail label="Created">{issue.created_at}</Detail>
        </dl>
        {attachments.length > 0 && (
          <>
            <h3>Attachments ({attachments.length})</h3>
            <ul className="files">
              {attachments.map((a) => (
                <li key={a.id}>
                  <a href="#" onClick={(e) => { e.preventDefault(); run(downloadFile('/attachments/' + a.id, a.filename), () => {}); }}>{a.filename}</a>
                  <span className="meta">{formatSize(a.size)} · {a.uploader}</span>
                </li>
              ))}
            </ul>
          </>
        )}
        <p className="err">{error}</p>
        <div className="row">
          <select value={issue.status} onChange={(e) => run(api('PUT', '/issues/' + issue.id, { status: e.target.value }))}>
            {STATUSES.map((s) => <option key={s}>{s}</option>)}
          </select>
          {canDelete && (
            <button className="del" onClick={() => confirm('Delete this issue?') && run(api('DELETE', '/issues/' + issue.id), () => navigate('#/'))}>Delete</button>
          )}
        </div>
      </div>

      <div className="card">
        <h3 className="c-title">💬 Comments <span className="count">{comments.length}</span></h3>
        <div className="comments">
          {comments.length === 0 && <p className="meta empty">No comments yet. Start the conversation below.</p>}
          {comments.map((c) => (
            <div className="comment" key={c.id}>
              <Avatar text={initials(c.author)} />
              <div className="bubble">
                <div className="c-head"><b>{c.author}</b>{c.user_id === me.id && <span className="you">You</span>}
                  <span className="meta">{c.created_at}</span>
                  {(me.role === 'admin' || c.user_id === me.id) && (
                    <a href="#" className="c-del" title="Delete comment" onClick={(e) => { e.preventDefault(); run(api('DELETE', '/comments/' + c.id)); }}>🗑 Delete</a>)}
                </div>
                <div className="c-body">{c.body}</div>
              </div>
            </div>
          ))}
        </div>
        <form className="c-form" onSubmit={postComment}>
          <Avatar text={initials(me.name)} />
          <div className="c-input">
            <textarea name="body" rows={2} required maxLength={2000} placeholder="Add a comment…  (Ctrl+Enter to post)"
              value={comment} onChange={(e) => setComment(e.target.value)}
              onKeyDown={(e) => { if (e.ctrlKey && e.key === 'Enter') e.currentTarget.form?.requestSubmit(); }} />
            <div className="c-actions"><button>Post comment</button></div>
          </div>
        </form>
      </div>
    </>
  );
}
