'use client';
// Router: decides which screen to show (same behaviour as the old app.js)
import { useEffect, useState } from 'react';
import { api, errorMessage } from '@/lib/api';
import { useApp } from '@/context/AppContext';
import { useRoute } from '@/hooks/useRoute';
import { navigate } from '@/lib/utils';
import type { User } from '@/lib/types';
import Header from './Header';
import AuthView from './AuthView';
import Dashboard from './Dashboard';
import IssueView from './IssueView';
import { CreateIssue } from './IssueForm';
import UsersView from './UsersView';

export default function App() {
  const { ready, token, me, setMe, refreshUsers } = useApp();
  const route = useRoute();
  const [error, setError] = useState('');

  // Signed in: load the current user, and refresh the user list on every page change (for assignee dropdowns)
  const routeKey = route.name + ('id' in route ? route.id : '');
  useEffect(() => {
    if (!token) return;
    (async () => {
      try {
        if (!me) setMe(await api<User>('GET', '/auth/me'));
        await refreshUsers();
        setError('');
      } catch (e) {
        setError(errorMessage(e));
      }
    })();
  }, [token, routeKey]); // eslint-disable-line react-hooks/exhaustive-deps

  // Signed-in users do not need the sign-in screens; non-admins cannot open the Users page
  const redirect = token && (['login', 'register', 'admin'].includes(route.name) || (me && route.name === 'users' && me.role !== 'admin'));
  useEffect(() => { if (redirect) navigate('#/'); }, [redirect]);

  let page: React.ReactNode = null;
  if (ready) {
    if (!token) {
      page = <AuthView mode={route.name === 'register' ? 'register' : route.name === 'admin' ? 'admin' : 'login'} />;
    } else if (error && !me) {
      page = <p className="err">{error}</p>;
    } else if (me && !redirect) {
      switch (route.name) {
        case 'new': page = <CreateIssue />; break;
        case 'issue': page = <IssueView key={route.id} id={route.id} />; break;
        case 'users': page = <UsersView />; break;
        default: page = <Dashboard />;
      }
    }
  }

  return (
    <>
      <Header />
      <main>{page}</main>
    </>
  );
}
