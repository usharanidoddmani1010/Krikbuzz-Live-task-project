import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { Activity, LogIn, LogOut, Menu, WifiOff, X } from 'lucide-react';
import { api, useLive } from './live';

export function Layout({ children }: { children: ReactNode }) {
  const { connected, offline, savedAt, error, user, login, logout, setError } = useLive();
  const [open, setOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');
  const [authName, setAuthName] = useState('');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  useEffect(() => {
    if (!authOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !authLoading) setAuthOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [authOpen, authLoading]);

  async function submitAuth(event: FormEvent) {
    event.preventDefault();
    if (authLoading) return;
    const normalizedEmail = authEmail.trim().toLowerCase();
    const trimmedName = authName.trim();
    if (!normalizedEmail) {
      setAuthError('Please enter a valid email address');
      return;
    }
    if (authMode === 'signup' && !trimmedName) {
      setAuthError('Name is required');
      return;
    }
    setAuthError('');
    setAuthLoading(true);
    try {
      const response = await fetch(`${api}/api/auth/${authMode === 'login' ? 'login' : 'signup'}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          authMode === 'login'
            ? { email: normalizedEmail, password: authPassword }
            : { email: normalizedEmail, password: authPassword, name: trimmedName },
        ),
      });
      const raw = await response.text();
      let data: { error?: string; user?: Parameters<typeof login>[0]; token?: string } = {};
      try { data = raw ? JSON.parse(raw) : {}; } catch { data = {}; }
      if (!response.ok) {
        throw new Error(data.error || (response.status >= 500 ? 'Authentication service is temporarily unavailable' : 'Unable to authenticate'));
      }
      if (!data.user || !data.token) {
        throw new Error('Unexpected response from authentication server');
      }
      login(data.user, data.token);
      setAuthOpen(false);
      setAuthPassword('');
      setAuthError('');
    } catch (e) {
      setAuthError(e instanceof Error ? e.message : 'Unable to authenticate');
    } finally {
      setAuthLoading(false);
    }
  }

  const links = [
    { to: '/match', label: 'Match centre' },
    { to: '/match#feed', label: 'Ball feed' },
    { to: '/predictions', label: 'Predictions' },
    { to: '/chat', label: 'Fan zone' },
    { to: '/ask', label: 'Ask' },
    { to: '/leaderboard', label: 'Leaderboard' },
    ...(user ? [{ to: '/profile', label: 'Profile' }] : []),
    ...(user?.role === 'admin' ? [{ to: '/admin', label: 'Admin' }] : []),
  ];

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main">Skip to content</a>
      <header className="topbar">
        <Link to="/" className="brand"><span className="brand-mark"><Activity size={18} /></span>krikbuzz<span className="brand-live">LIVE</span></Link>
        <nav aria-label="Primary">{links.map(link => <NavLink key={link.to} to={link.to} className={({ isActive }) => isActive ? 'active' : undefined}>{link.label}</NavLink>)}</nav>
        <div className={`live-indicator ${connected ? 'on' : ''}`}><span className="dot" />{offline ? 'OFFLINE' : connected ? 'LIVE' : 'CONNECTING'}</div>
        <button className="user-button" type="button" onClick={() => { if (user) logout(); else { setAuthError(''); setAuthOpen(true); } }} aria-label={user ? 'Log out' : 'Log in'}>
          {user ? <><LogOut size={14} />{user.name}</> : <><LogIn size={14} />Log in</>}
        </button>
        <button className="menu-button" aria-label="Open menu" onClick={() => setOpen(true)}><Menu size={18} /></button>
      </header>
      {open && (
        <div className="mobile-nav" role="dialog" aria-label="Menu">
          <button className="modal-close" onClick={() => setOpen(false)} aria-label="Close menu"><X size={18} /></button>
          {links.map(link => <NavLink key={link.to} to={link.to} onClick={() => setOpen(false)}>{link.label}</NavLink>)}
        </div>
      )}
      <main id="main">
        {(error || offline) && (
          <div className="notice" role="status">
            <WifiOff size={16} />
            {offline ? `Offline · saved scorecard${savedAt ? ` from ${new Date(savedAt).toLocaleString()}` : ''} is not live` : error}
            {error && <button className="mode-switch" onClick={() => setError('')}>Dismiss</button>}
          </div>
        )}
        {children}
      </main>
      <footer>
        <Link to="/" className="brand footer-brand"><span className="brand-mark"><Activity size={14} /></span>krikbuzz<span className="brand-live">LIVE</span></Link>
        <span>Live cricket, one delivery at a time.</span>
      </footer>
      <section className="feature-strip" aria-label="Platform capabilities">
        <span>Real-time updates</span><span>Persistent MongoDB</span><span>Wicket alerts</span><span>Offline scorecard</span><span>JWT roles</span><span>Grounded AI</span>
      </section>
      {authOpen && (
        <div className="modal-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget && !authLoading) setAuthOpen(false); }}>
          <section className="auth-modal" role="dialog" aria-modal="true" aria-labelledby="auth-title">
            <button type="button" className="modal-close" onClick={() => setAuthOpen(false)} disabled={authLoading} aria-label="Close"><X size={18} /></button>
            <span className="eyebrow">KRIKBUZZ FAN ACCOUNT</span>
            <h2 id="auth-title">{authMode === 'login' ? 'Welcome back' : 'Join the match'}</h2>
            <form onSubmit={submitAuth} aria-labelledby="auth-title">
              {authMode === 'signup' && (
                <label htmlFor="auth-name">Name
                  <input id="auth-name" name="name" type="text" required minLength={1} maxLength={80} autoComplete="name" enterKeyHint="next" value={authName} onChange={e => setAuthName(e.target.value)} />
                </label>
              )}
              <label htmlFor="auth-email">Email
                <input id="auth-email" name="email" type="email" required autoComplete="username" spellCheck={false} autoCapitalize="none" autoCorrect="off" enterKeyHint="next" value={authEmail} onChange={e => setAuthEmail(e.target.value)} />
              </label>
              <label htmlFor="auth-password">Password
                <input id="auth-password" name="password" type="password" required autoComplete={authMode === 'login' ? 'current-password' : 'new-password'} minLength={authMode === 'signup' ? 8 : 1} enterKeyHint="done" value={authPassword} onChange={e => setAuthPassword(e.target.value)} />
              </label>
              <button type="submit" className="primary-button" disabled={authLoading}>
                {authLoading ? (authMode === 'login' ? 'Logging in…' : 'Creating account…') : (authMode === 'login' ? 'Log in' : 'Create fan account')}
              </button>
              {authError && <p className="error-message" role="alert" aria-live="polite">{authError}</p>}
            </form>
            <button type="button" className="mode-switch" disabled={authLoading} onClick={() => { setAuthError(''); setAuthMode(authMode === 'login' ? 'signup' : 'login'); }}>
              {authMode === 'login' ? 'New fan? Create an account' : 'Already registered? Log in'}
            </button>
          </section>
        </div>
      )}
    </div>
  );
}
