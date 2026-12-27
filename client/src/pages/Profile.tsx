import { useState } from 'react';
import { Bell } from 'lucide-react';
import { api, useLive } from '../live';

function fromBase64Url(value: string) {
  const pad = '='.repeat((4 - value.length % 4) % 4);
  const raw = atob((value + pad).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, c => c.charCodeAt(0));
}

export default function Profile() {
  const { user, token, leaderboard, myPredictions, logout, setError, offline } = useLive();
  const [pushOn, setPushOn] = useState(false);
  if (!user) return <section className="panel account-panel"><p className="muted-text">Log in to view your profile.</p></section>;
  const mine = leaderboard.find(row => row._id === user.id);

  async function enablePush() {
    setPushOn(false);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') throw new Error('Notification permission was not granted');
      const registration = await navigator.serviceWorker.ready;
      const keyResult = await fetch(`${api}/api/push/public-key`);
      if (!keyResult.ok) throw new Error('Push notifications are not configured on the server');
      const { publicKey } = await keyResult.json();
      const subscription = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: fromBase64Url(publicKey) });
      const response = await fetch(`${api}/api/push/subscribe`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify(subscription.toJSON()) });
      if (!response.ok) throw new Error('Could not save notification subscription');
      setPushOn(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Push setup failed');
    }
  }

  async function disablePush() {
    try {
      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.getSubscription();
      if (subscription) {
        await fetch(`${api}/api/push/subscribe`, { method: 'DELETE', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify({ endpoint: subscription.endpoint }) });
        await subscription.unsubscribe();
      }
      setPushOn(false);
    } catch {
      setError('Could not disable wicket notifications.');
    }
  }

  return (
    <section className="panel account-panel">
      <div className="panel-title"><div><span className="eyebrow">YOUR ACCOUNT</span><h3>My Profile</h3></div></div>
      <dl className="profile-details">
        <div><dt>Name</dt><dd>{user.name}</dd></div>
        <div><dt>Email</dt><dd>{user.email}</dd></div>
        <div><dt>Role</dt><dd>{user.role}</dd></div>
        <div><dt>Points</dt><dd>{mine?.points ?? 0}</dd></div>
        <div><dt>Rank</dt><dd>#{mine?.rank ?? '—'}</dd></div>
        <div><dt>Accuracy</dt><dd>{mine?.accuracy ?? 0}%</dd></div>
      </dl>
      <div className="push-row">
        <span className="feature-icon"><Bell size={16} /></span>
        <button className="secondary-button" disabled={offline} onClick={() => pushOn ? void disablePush() : void enablePush()}>{pushOn ? 'Disable wicket alerts' : 'Enable wicket alerts'}</button>
      </div>
      <h4 className="subhead">Recent predictions</h4>
      {myPredictions.slice(0, 8).map(row => (
        <div className="rank-row" key={`${row.innings}-${row.over}-${row.createdAt}`}><b>O{row.over}</b><span>{row.bucket}</span><strong>{row.scoredAt ? `${row.score} pts` : 'Pending'}</strong></div>
      ))}
      <button className="secondary-button" onClick={logout}>Log out</button>
    </section>
  );
}
