import { useEffect, useState } from 'react';
import { ArrowUpRight, Trophy } from 'lucide-react';
import { api, useLive } from '../live';

const buckets = ['0-5', '6-10', '11+'] as const;

export default function Predictions() {
  const { match, balls, user, token, offline, myPredictions, refreshPredictions, leaderboard } = useLive();
  const [bucket, setBucket] = useState<(typeof buckets)[number] | ''>('');
  const [message, setMessage] = useState('');
  const currentOver = Math.floor((match?.legalBalls || 0) / 6) + 1;
  const targetOver = balls.some(ball => ball.cycle === match?.cycle && ball.innings === match?.innings && ball.over === currentOver) ? currentOver + 1 : currentOver;
  const mine = leaderboard.find(row => row._id === user?.id);
  useEffect(() => { setMessage(''); setBucket(''); }, [targetOver, match?.innings, match?.cycle]);

  async function submit() {
    if (!user || !token || !bucket || !match) return;
    const response = await fetch(`${api}/api/matches/${match._id}/predictions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ innings: match.innings, over: targetOver, bucket }),
    });
    const data = await response.json();
    setMessage(response.ok ? `Prediction locked for over ${targetOver}.` : data.error || 'Prediction failed.');
    if (response.ok) void refreshPredictions();
  }

  return (
    <section className="page-grid">
      <article className="panel feature-panel">
        <span className="feature-icon"><Trophy size={17} /></span>
        <div className="eyebrow">PREDICT & PLAY</div>
        <h3>Runs in over {targetOver}?</h3>
        <p>Exact bucket earns 10 points. Adjacent bucket earns 3. Predictions lock when the over begins. One prediction per over.</p>
        <div className="bucket-row">{buckets.map(option => (
          <button className={bucket === option ? 'bucket active' : 'bucket'} disabled={!user || offline} key={option} onClick={() => setBucket(option)}>{option}</button>
        ))}</div>
        <button className="secondary-button" disabled={!user || !bucket || offline} onClick={() => void submit()}>{user ? 'Submit prediction' : 'Log in to predict'} <ArrowUpRight size={14} /></button>
        {message && <span className="inline-message">{message}</span>}
        <p className="muted-text">You can predict once per over. Your points: {mine?.points ?? 0}.</p>
      </article>
      <article className="panel lower-panel">
        <div className="panel-title"><div><span className="eyebrow">HISTORY</span><h3>Your predictions</h3></div></div>
        {myPredictions.length ? myPredictions.map(row => (
          <div className="rank-row" key={`${row.cycle || 0}-${row.innings}-${row.over}`}>
            <b>O{row.over}</b>
            <span>Inn {row.innings} · {row.bucket}</span>
            <strong>{row.scoredAt ? `${row.score} pts` : 'Pending'}</strong>
          </div>
        )) : <p className="muted-text">{user ? 'No predictions yet.' : 'Log in to save predictions.'}</p>}
      </article>
    </section>
  );
}
