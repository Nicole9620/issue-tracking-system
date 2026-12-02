'use client';
// Tiny hash router: keeps the same addresses as before (#/, #/new, #/issue/1, #/users, #/login ...)
import { useEffect, useState } from 'react';

export type Route =
  | { name: 'dashboard' } | { name: 'new' } | { name: 'users' }
  | { name: 'login' } | { name: 'register' } | { name: 'admin' }
  | { name: 'issue'; id: number };

export function parseHash(hash: string): Route {
  const issue = hash.match(/^#\/issue\/(\d+)/);
  if (issue) return { name: 'issue', id: Number(issue[1]) };
  switch (hash) {
    case '#/new': return { name: 'new' };
    case '#/users': return { name: 'users' };
    case '#/login': return { name: 'login' };
    case '#/register': return { name: 'register' };
    case '#/admin': return { name: 'admin' };
    default: return { name: 'dashboard' };
  }
}

export function useRoute(): Route {
  const [hash, setHash] = useState('');
  useEffect(() => {
    const update = () => setHash(location.hash);
    update();
    addEventListener('hashchange', update);
    return () => removeEventListener('hashchange', update);
  }, []);
  return parseHash(hash);
}
