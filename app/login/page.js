'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabaseBrowser } from '@/lib/supabase/client';
import { BRAND } from '@/lib/brand';

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState('signin');
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const clean = email.trim().toLowerCase();

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);

    if (!clean.endsWith('@gmail.com')) {
      setBusy(false);
      setMsg({ type: 'err', text: 'Please enter a valid Gmail address.' });
      return;
    }

    const sb = supabaseBrowser();
    let result;

    if (mode === 'signup') {
      if (!name.trim()) {
        setBusy(false);
        setMsg({ type: 'err', text: 'Please enter your full name.' });
        return;
      }
      if (password.length < 6) {
        setBusy(false);
        setMsg({ type: 'err', text: 'Password must be at least 6 characters.' });
        return;
      }
      result = await sb.auth.signUp({
        email: clean,
        password,
        options: { data: { full_name: name.trim() } },
      });
    } else {
      result = await sb.auth.signInWithPassword({ email: clean, password });
    }

    setBusy(false);
    if (result.error) {
      setMsg({ type: 'err', text: result.error.message });
      return;
    }

    setPassword('');
    if (mode === 'signup') {
      setMsg({ type: 'ok', text: 'Account created. Your account is now waiting for partner or administrator approval.' });
    }
    router.replace('/dashboard');
    router.refresh();
  }

  return (
    <div className="auth">
      <div className="card narrow">
        <img className="logo" src="/logo.png" alt={BRAND.name} />
        <h1>{mode === 'signin' ? 'Sign in' : 'Create account'}</h1>
        <p className="muted">{mode === 'signin' ? 'Use your Gmail address and password.' : 'Create your account with your name, Gmail address, and password.'}</p>
        {msg && <p className={`msg ${msg.type}`} role="alert">{msg.text}</p>}
        <form onSubmit={submit}>
          {mode === 'signup' && (
            <label className="field">Full name
              <input required value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
            </label>
          )}
          <label className="field">Gmail address
            <input required type="email" inputMode="email" autoCapitalize="none" autoCorrect="off" spellCheck={false} value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
          </label>
          <label className="field">Password
            <input required type="password" minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={mode === 'signin' ? 'current-password' : 'new-password'} />
          </label>
          <button className="btn block" disabled={busy}>{busy ? 'Please wait…' : (mode === 'signin' ? 'Sign in' : 'Create account')}</button>
        </form>
        <p className="muted center">
          {mode === 'signin' ? 'New here? ' : 'Already have an account? '}
          <button type="button" className="link" onClick={() => { setMode(mode === 'signin' ? 'signup' : 'signin'); setMsg(null); setPassword(''); }}>
            {mode === 'signin' ? 'Create an account' : 'Sign in'}
          </button>
        </p>
      </div>
    </div>
  );
}
