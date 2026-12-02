'use client';
// Sign in / Create account / Admin sign in
import { useState, type FormEvent } from 'react';
import { api, errorMessage } from '@/lib/api';
import { useApp } from '@/context/AppContext';
import type { AuthResponse } from '@/lib/types';

export type AuthMode = 'login' | 'register' | 'admin';

const TITLES: Record<AuthMode, string> = { login: 'Sign in', register: 'Create account', admin: 'Admin sign in' };
const ENDPOINTS: Record<AuthMode, string> = { login: '/auth/login', register: '/auth/register', admin: '/admin/login' };

export default function AuthView({ mode }: { mode: AuthMode }) {
  const { signIn } = useApp();
  const [error, setError] = useState('');
  const title = TITLES[mode];

  const submit = async (ev: FormEvent<HTMLFormElement>) => {
    ev.preventDefault();
    const body = Object.fromEntries(new FormData(ev.currentTarget));
    try {
      signIn(await api<AuthResponse>('POST', ENDPOINTS[mode], body));
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  return (
    // key={mode} resets the fields when switching between the screens
    <form className="card narrow auth" key={mode} onSubmit={submit}>
      <div className="auth-brand">
        <span className="logo big">IT</span>
        <p className="meta">Track, assign and resolve issues with your team</p>
      </div>
      <h2>{title}</h2>
      {mode === 'register' && (<><label>Name</label><input name="name" required style={{ width: '100%' }} /></>)}
      <label>Email</label><input name="email" type="email" required style={{ width: '100%' }} />
      <label>Password</label><input name="password" type="password" required minLength={8} style={{ width: '100%' }} />
      <p className="err">{error}</p>
      <button style={{ width: '100%' }}>{title}</button>
      <p className="meta tabs">
        {mode !== 'login' && <a href="#/login">User sign in</a>}
        {mode !== 'register' && <a href="#/register">Create account</a>}
        {mode !== 'admin' && <a href="#/admin">Admin sign in</a>}
      </p>
    </form>
  );
}
