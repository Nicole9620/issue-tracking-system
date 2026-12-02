'use client';
// Admin-only Users page: list all users and promote / demote admins
import { useCallback, useEffect, useState } from 'react';
import { api, errorMessage } from '@/lib/api';
import { useApp } from '@/context/AppContext';
import { initials } from '@/lib/utils';
import type { AdminUser } from '@/lib/types';
import { Avatar } from './Icons';

export default function UsersView() {
  const { me } = useApp();
  const [users, setUsers] = useState<AdminUser[] | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(() => api<AdminUser[]>('GET', '/admin/users').then(setUsers).catch((e) => setError(errorMessage(e))), []);
  useEffect(() => { load(); }, [load]);

  const changeRole = async (u: AdminUser) => {
    const role = u.role === 'admin' ? 'user' : 'admin';
    if (!confirm(`${role === 'admin' ? 'Give admin rights to' : 'Remove admin rights from'} ${u.name}?`)) return;
    try {
      await api('PUT', `/admin/users/${u.id}/role`, { role });
      setError('');
      load();
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  if (!users) return error ? <p className="err">{error}</p> : null;
  const admins = users.filter((u) => u.role === 'admin').length;

  return (
    <>
      <div className="hero"><div><h2>Users</h2>
        <p className="meta">{users.length} users · {admins} admin{admins === 1 ? '' : 's'}. Admins can delete any issue, comment or attachment and manage users.</p></div></div>
      <p className="err">{error}</p>
      <div className="card table-card">
        <table className="utable">
          <thead><tr><th>User</th><th>Role</th><th>Open assigned</th><th>Joined</th><th /></tr></thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id}>
                <td><div className="who"><Avatar text={initials(u.name)} />
                  <div><div>{u.name} {u.id === me?.id && <span className="you">You</span>}</div><div className="meta">{u.email}</div></div></div></td>
                <td><span className={`role ${u.role}`}>{u.role}</span></td>
                <td>{u.open_assigned}</td>
                <td className="meta">{u.created_at}</td>
                <td className="ta-right">{u.id !== me?.id && (
                  <button className="sec" onClick={() => changeRole(u)}>{u.role === 'admin' ? 'Remove admin' : 'Make admin'}</button>)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
