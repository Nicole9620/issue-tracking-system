'use client';
// Issue Board: counts, filters (search as you type) and the list of issues
import { useEffect, useRef, useState } from 'react';
import { api, errorMessage } from '@/lib/api';
import { useApp } from '@/context/AppContext';
import { initials, navigate } from '@/lib/utils';
import type { DashboardData, Issue } from '@/lib/types';
import { Avatar, PriorityIcon, StatusBadge, TypeIcon } from './Icons';

const StatCard = ({ value, label, color = '' }: { value: number; label: string; color?: string }) => (
  <div className={`card stat ${color}`}><b>{value}</b><span>{label}</span></div>
);

// One issue in the list: coloured status edge, title, badges, assignee avatar and dates
function IssueCard({ issue: i }: { issue: Issue }) {
  return (
    <div className={`card issue s-${i.status.replace(' ', '-')}`} onClick={() => navigate('#/issue/' + i.id)}>
      <div className="issue-top">
        <h3><TypeIcon type={i.issue_type} /> <span className="issue-id">#{i.id}</span> {i.title}</h3>
        <StatusBadge status={i.status} />
      </div>
      <div className="issue-mid">
        <span className="badge pri"><PriorityIcon priority={i.priority} /> {i.priority}</span>
        {i.labels.slice(0, 3).map((l) => <span className="chip static" key={l}>{l}</span>)}
      </div>
      <div className="issue-bot">
        <span className="who">
          {i.assignee_name ? <><Avatar text={initials(i.assignee_name)} /> {i.assignee_name}</> : <><Avatar text="?" none /> Unassigned</>}
        </span>
        <span className="meta">Reporter {i.reporter_name} · Updated {i.updated_at}</span>
      </div>
    </div>
  );
}

export default function Dashboard() {
  const { filters, setFilters } = useApp();
  const [data, setData] = useState<DashboardData | null>(null);
  const [issues, setIssues] = useState<Issue[] | null>(null);
  const [error, setError] = useState('');
  const [q, setQ] = useState(filters.q);        // text in the search box (applied after a short pause)
  const searchBox = useRef<HTMLInputElement>(null);

  // Load counts + issues whenever the filters change
  useEffect(() => {
    const p = new URLSearchParams();
    if (filters.q) p.set('q', filters.q);
    if (filters.status) p.set('status', filters.status);
    if (filters.mine) p.set('assignee', 'me');
    const qs = p.toString() ? '?' + p : '';
    let stale = false;
    Promise.all([api<DashboardData>('GET', '/dashboard'), api<Issue[]>('GET', '/issues' + qs)])
      .then(([d, list]) => { if (!stale) { setData(d); setIssues(list); setError(''); } })
      .catch((e) => !stale && setError(errorMessage(e)));
    return () => { stale = true; };
  }, [filters]);

  // Search as you type: wait 300ms after the last keystroke
  useEffect(() => {
    if (q === filters.q) return;
    const t = setTimeout(() => setFilters((f) => ({ ...f, q })), 300);
    return () => clearTimeout(t);
  }, [q]); // eslint-disable-line react-hooks/exhaustive-deps

  const clearSearch = () => { setQ(''); setFilters((f) => ({ ...f, q: '' })); searchBox.current?.focus(); };

  if (error && !data) return <p className="err">{error}</p>;
  if (!data || !issues) return null;

  return (
    <>
      <div className="hero">
        <div><h2>Issue Board</h2><p className="meta">Overview of all issues, their status and ownership.</p></div>
        <button onClick={() => navigate('#/new')}>+ New issue</button>
      </div>
      <div className="grid" style={{ marginBottom: 16 }}>
        <StatCard value={data.total} label="Total issues" color="purple" />
        <StatCard value={data.byStatus.Open} label="Open" color="green" />
        <StatCard value={data.byStatus['In Progress']} label="In Progress" color="blue" />
        <StatCard value={data.byStatus.Closed} label="Closed" color="green" />
        <StatCard value={data.assignedToMe} label="Assigned to me" color="orange" />
        <StatCard value={data.unassigned} label="Unassigned" color="red" />
        {data.users !== undefined && <StatCard value={data.users} label="Users" color="pink" />}
      </div>
      <div className="card toolbar row">
        <div className="search grow">
          <input ref={searchBox} placeholder="Search issues" value={q} onChange={(e) => setQ(e.target.value)} />
          <button type="button" title="Clear search" aria-label="Clear search" hidden={!q} onClick={clearSearch}>✕</button>
        </div>
        <select value={filters.status} onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value }))}>
          <option value="">All statuses</option><option>Open</option><option>In Progress</option><option>Closed</option>
        </select>
        <label style={{ margin: 0 }}>
          <input type="checkbox" checked={filters.mine} onChange={(e) => setFilters((f) => ({ ...f, mine: e.target.checked }))} /> Mine
        </label>
      </div>
      <div>
        {issues.length ? issues.map((i) => <IssueCard key={i.id} issue={i} />) : <p className="meta">No issues found.</p>}
      </div>
    </>
  );
}
