import { useEffect, useState } from 'react';
import { Activity } from 'lucide-react';
import { api, oversOf, useLive } from '../live';

export default function Admin() {
  const { user, token, match, logout } = useLive();
  const [status, setStatus] = useState<any>(null);
  const [users, setUsers] = useState<any[]>([]);
  const [intervalMs, setIntervalMs] = useState(String(match?.simulatorIntervalMs || 7000));
  const [message, setMessage] = useState('');

  async function load() {
    if (!token || user?.role !== 'admin') {
      setStatus(null);
      setUsers([]);
      return;
    }
    const headers = { Authorization: `Bearer ${token}` };
    const [st, us] = await Promise.all([
      fetch(`${api}/api/admin/status`, { headers }),
      fetch(`${api}/api/admin/users`, { headers }),
    ]);
    if (st.status === 401 || us.status === 401) {
      logout();
      return;
    }
    if (st.ok) setStatus(await st.json());
    if (us.ok) setUsers((await us.json()).users || []);
  }

  useEffect(() => { void load(); }, [token, user?.role]);

  if (user?.role !== 'admin') {
    return <section className="panel account-panel"><p className="muted-text">Admin access is enforced on the server. Fans cannot use this dashboard.</p></section>;
  }

  async function control(action: 'pause' | 'resume' | 'end', extra?: { intervalMs?: number }) {
    const response = await fetch(`${api}/api/matches/${match?._id || 'demo'}/control`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ action, ...extra }),
    });
    const data = await response.json();
    setMessage(response.ok ? `Match ${action} applied.` : data.error || 'Control failed');
    void load();
  }

  async function simulateOnce() {
    const response = await fetch(`${api}/api/matches/${match?._id || 'demo'}/simulate`, { method: 'POST', headers: { Authorization: `Bearer ${token}` } });
    const data = await response.json();
    setMessage(response.ok ? `Admin tick created ball ${data.seq}.` : data.error || 'Simulator action failed.');
  }

  async function setRole(id: string, role: 'fan' | 'admin') {
    const response = await fetch(`${api}/api/admin/users/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ role }),
    });
    const data = await response.json();
    setMessage(response.ok ? `Updated ${data.user.name}` : data.error || 'Role update failed');
    void load();
  }

  return (
    <section className="admin-grid">
      <article className="panel account-panel">
        <div className="panel-title"><div><span className="eyebrow">ADMIN PANEL</span><h3>Match controls</h3></div><Activity size={17} color="#b8f35c" /></div>
        <dl className="profile-details">
          <div><dt>Database</dt><dd>{status?.database || 'loading'}</dd></div>
          <div><dt>Redis</dt><dd>{status?.redis || 'loading'}</dd></div>
          <div><dt>Gemini</dt><dd>{status?.gemini || 'loading'}</dd></div>
          <div><dt>Push</dt><dd>{status?.push || 'loading'}</dd></div>
          <div><dt>Overs</dt><dd>{oversOf(match)}</dd></div>
          <div><dt>Score</dt><dd>{match?.totalRuns}/{match?.wickets}</dd></div>
        </dl>
        <div className="admin-actions">
          <button className="secondary-button" onClick={() => void control(match?.status === 'paused' ? 'resume' : 'pause')}>{match?.status === 'paused' ? 'Resume' : 'Pause'}</button>
          <button className="secondary-button" onClick={() => void simulateOnce()}>Generate one ball</button>
          <button className="secondary-button" onClick={() => void control('end')}>End match</button>
        </div>
        <label className="interval-label">Simulator interval (ms)
          <input type="number" min={1000} max={60000} value={intervalMs} onChange={e => setIntervalMs(e.target.value)} />
        </label>
        <button className="primary-button" onClick={() => void control(match?.status === 'paused' ? 'pause' : 'resume', { intervalMs: Number(intervalMs) })}>Update interval</button>
        {message && <span className="inline-message">{message}</span>}
        <p className="muted-text">Only authorized admins. Role checks run on the server, not only in this UI.</p>
      </article>
      <article className="panel account-panel">
        <div className="panel-title"><div><span className="eyebrow">USERS</span><h3>Role management</h3></div></div>
        {users.map(item => (
          <div className="rank-row" key={item.id}>
            <b>{item.role}</b>
            <span>{item.name} · {item.email}</span>
            {item.id !== user.id && (
              <button className="chip" onClick={() => void setRole(item.id, item.role === 'admin' ? 'fan' : 'admin')}>
                Make {item.role === 'admin' ? 'fan' : 'admin'}
              </button>
            )}
          </div>
        ))}
      </article>
    </section>
  );
}
