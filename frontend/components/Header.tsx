'use client';
// Top bar: brand + (when signed in) Users link, avatar, name, role and Log out
import { useApp } from '@/context/AppContext';
import { initials } from '@/lib/utils';
import { Avatar } from './Icons';

export default function Header() {
  const { me, signOut } = useApp();
  return (
    <header>
      <a className="brand" href="#/"><span className="logo">IT</span><h1>Issue Tracker</h1></a>
      <span className="nav">
        {me && (
          <>
            {me.role === 'admin' && <a className="navlink" href="#/users">Users</a>}
            <Avatar text={initials(me.name)} />
            <span className="nav-name">{me.name}</span>
            <span className={`role ${me.role}`}>{me.role}</span>
            <button className="sec" onClick={signOut}>Log out</button>
          </>
        )}
      </span>
    </header>
  );
}
