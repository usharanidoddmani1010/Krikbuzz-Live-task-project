import { Trophy } from 'lucide-react';
import { useLive } from '../live';

export default function Leaderboard() {
  const { leaderboard, user } = useLive();
  const top = leaderboard.slice(0, 10);
  const mine = leaderboard.find(row => row._id === user?.id);
  return (
    <section className="panel lower-panel">
      <div className="panel-title"><div><span className="eyebrow">FAN RANKINGS</span><h3>Leaderboard</h3></div><Trophy size={17} color="#b8f35c" /></div>
      {mine && <p className="muted-text">Your rank #{mine.rank ?? '—'} · {mine.points} pts · {mine.accuracy ?? 0}% accuracy</p>}
      <div className="table-head"><span>#</span><span>User</span><span>Points</span><span>Correct</span><span>Acc</span></div>
      {top.length ? top.map(entry => (
        <div className={`rank-row ${entry._id === user?.id ? 'me' : ''}`} key={entry._id}>
          <b>{entry.rank}</b>
          <span>{entry.name}</span>
          <strong>{entry.points}</strong>
          <em>{entry.correct}</em>
          <em>{entry.accuracy ?? 0}%</em>
        </div>
      )) : <p className="muted-text">Scores appear after a predicted over is complete.</p>}
    </section>
  );
}
