import { Link } from 'react-router-dom';
import { ArrowUpRight, Radio } from 'lucide-react';
import { oversOf, runRateOf, useLive } from '../live';

export default function Home() {
  const { match, connected } = useLive();
  const overs = oversOf(match);
  return (
    <>
      <section className="hero">
        <div className="eyebrow"><Radio size={14} /> REAL-TIME CRICKET CENTRE</div>
        <h1>Every ball.<br /><span>Right here.</span></h1>
        <p>Follow the match as it happens, keep up with every delivery, and put your cricket instincts to the test.</p>
        <Link className="primary-button" to="/match">Watch Live <ArrowUpRight size={16} /></Link>
        <div className="hero-meta">
          <span>{connected ? 'LIVE FEED' : 'CONNECTING'}</span>
          <span className="meta-divider" />
          <span>DEMO MATCH · LIVE SIMULATION</span>
        </div>
        <div className="hero-player" aria-hidden="true">
          <div className="hero-streaks" />
          <svg viewBox="0 0 280 360" className="batsman-svg">
            <ellipse cx="140" cy="330" rx="70" ry="12" fill="#0b120c" opacity=".45" />
            <rect x="168" y="188" width="10" height="118" rx="4" fill="#d9c49a" transform="rotate(-18 173 247)" />
            <rect x="164" y="170" width="18" height="28" rx="4" fill="#c9b07f" transform="rotate(-18 173 184)" />
            <circle cx="132" cy="78" r="28" fill="#1f6f4a" />
            <circle cx="132" cy="86" r="20" fill="#e8c3a0" />
            <path d="M108 118c8-18 48-18 56 6 6 18-6 34-28 36-24 2-36-22-28-42z" fill="#1b4f9c" />
            <path d="M92 150c20 8 68 8 90 0l8 78c-24 18-84 18-106 0z" fill="#2457a8" />
            <path d="M98 228 88 318h22l18-86z" fill="#16325f" />
            <path d="M154 228l8 90h24l-12-90z" fill="#16325f" />
            <path d="M84 148c-18 10-22 38-8 48 8-22 18-36 28-46z" fill="#e8c3a0" />
            <path d="M188 150c18 14 20 40 6 52-4-20-14-38-28-50z" fill="#e8c3a0" />
            <rect x="196" y="196" width="8" height="96" rx="3" fill="#efefef" transform="rotate(28 200 244)" />
          </svg>
        </div>
      </section>
      <section className="score-card home-score">
        <div className="score-head">
          <div>
            <span className="eyebrow">FEATURED MATCH · INNINGS {match?.innings || 1}</span>
            <h2>{match?.home || 'North XI'} <span>vs</span> {match?.away || 'South XI'}</h2>
          </div>
          <div className="status-pill"><i /> {match?.status === 'complete' ? 'COMPLETE' : match?.status === 'paused' ? 'PAUSED' : 'LIVE'}</div>
        </div>
        <div className="score-main">
          <div>
            <div className="score-numbers">{match?.totalRuns ?? '—'}<span>/ {match?.wickets ?? '—'}</span></div>
            <div className="score-caption">CURRENT SCORE</div>
          </div>
          <div className="score-stats">
            <div><span>OVERS</span><b>{overs}</b></div>
            <div><span>RUN RATE</span><b>{runRateOf(match)}</b></div>
            <div><span>BATTERS</span><b>{match?.striker || '—'} <small>& {match?.nonStriker || '—'}</small></b></div>
          </div>
        </div>
      </section>
      <section className="home-features">
        <article><h3>Predict & play</h3><p>Lock a run bucket before the over starts. Exact is 10, adjacent is 3.</p></article>
        <article><h3>Fan rankings</h3><p>Live leaderboard from persisted, uniquely scored predictions.</p></article>
        <article><h3>Ask the match</h3><p>Answers come from stored balls and the scorecard — never invented stats.</p></article>
      </section>
    </>
  );
}
