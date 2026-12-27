import { useMemo, useState } from 'react';
import { Activity } from 'lucide-react';
import { oversOf, runRateOf, useLive, type Ball } from '../live';

function ballLabel(ball: Ball) {
  if (ball.wicket) return 'Wicket';
  if (ball.extraType) return `${ball.extraType} · ${ball.runs} run${ball.runs === 1 ? '' : 's'}`;
  if (ball.runs === 0) return 'Dot ball';
  if (ball.runs === 4) return 'Four';
  if (ball.runs === 6) return 'Six';
  return `${ball.runs} run${ball.runs === 1 ? '' : 's'}`;
}

export default function Match() {
  const { match, balls, scorecard, summary } = useLive();
  const [inningsFilter, setInningsFilter] = useState<'all' | 1 | 2>('all');
  const current = useMemo(() => balls.filter(ball => !match?.cycle || ball.cycle === match.cycle), [balls, match?.cycle]);
  const visible = current.filter(ball => inningsFilter === 'all' || ball.innings === inningsFilter);
  const last = current.at(-1);
  const extras = match?.extras || scorecard?.extras;
  const batters = scorecard?.batters || [];
  const strikerRow = batters.find((row: any) => row._id === match?.striker);
  const nonRow = batters.find((row: any) => row._id === match?.nonStriker);
  const bowlerRow = (scorecard?.bowlers || []).find((row: any) => row._id === match?.bowler);

  return (
    <>
      <section id="score" className="score-card match-board">
        <div className="score-head">
          <div>
            <span className="eyebrow">DEMO MATCH · LIVE SIMULATION</span>
            <h2>{match?.home || 'North XI'} <span>vs</span> {match?.away || 'South XI'}</h2>
          </div>
          <div className="status-pill"><i /> {String(match?.status || 'LIVE').toUpperCase()}</div>
        </div>
        <div className="versus-score">
          <div className="team-block">
            <span className="team-badge home">N</span>
            <b>{match?.home || 'North XI'}</b>
          </div>
          <div className="score-numbers">{match?.totalRuns ?? '—'}<span>/ {match?.wickets ?? '—'}</span></div>
          <div className="team-block away">
            <b>{match?.away || 'South XI'}</b>
            <span className="team-badge away">S</span>
          </div>
        </div>
        <div className="score-stats match-stats">
          <div><span>OVERS</span><b>{oversOf(match)}</b></div>
          <div><span>RUN RATE</span><b>{runRateOf(match)}</b></div>
          <div><span>INNINGS</span><b>{match?.innings || 1}</b></div>
          <div><span>LAST BALL</span><b>{last ? (last.wicket ? 'W' : last.runs) : '—'} <small>{last ? ballLabel(last) : ''}</small></b></div>
        </div>
        <div className="player-row">
          <div><span>STRIKER</span><b>{match?.striker || '—'} {strikerRow ? <small>{strikerRow.runs} ({strikerRow.balls})</small> : null}</b></div>
          <div><span>NON-STRIKER</span><b>{match?.nonStriker || '—'} {nonRow ? <small>{nonRow.runs} ({nonRow.balls})</small> : null}</b></div>
          <div><span>BOWLER</span><b>{match?.bowler || '—'} {bowlerRow ? <small>{bowlerRow.wickets}/{bowlerRow.runs} ({Math.floor(bowlerRow.legal / 6)}.{bowlerRow.legal % 6})</small> : null}</b></div>
        </div>
        <div className="extras-row">
          <span>EXTRAS</span>
          <b>wd {extras?.wide ?? 0}</b>
          <b>nb {extras?.noBall ?? 0}</b>
          <b>b {extras?.bye ?? 0}</b>
          <b>lb {extras?.legBye ?? 0}</b>
          {match?.previousInnings && <em>Prev innings {match.previousInnings.runs}/{match.previousInnings.wickets}</em>}
        </div>
        {summary && (
          <div className="summary-box">
            <span className="eyebrow">INNINGS {summary.innings} SUMMARY · {summary.status === 'generated' ? 'GEMINI' : 'SCORECARD'}</span>
            <p>{summary.text}</p>
            <ul>{summary.highlights.map(item => <li key={item}>{item}</li>)}</ul>
          </div>
        )}
      </section>
      <section id="feed" className="panel feed-panel">
        <div className="panel-title">
          <div><span className="eyebrow">THE ACTION</span><h3>Ball by ball</h3></div>
          <div className="filter-row">
            {(['all', 1, 2] as const).map(option => (
              <button key={String(option)} className={inningsFilter === option ? 'chip active' : 'chip'} onClick={() => setInningsFilter(option)}>
                {option === 'all' ? 'All' : `Inn ${option}`}
              </button>
            ))}
          </div>
        </div>
        {visible.length ? (
          <div className="ball-list">
            {[...visible].reverse().map((b, index) => (
              <div className={`ball-row ${index === 0 ? 'latest' : ''}`} key={b.seq}>
                <div className={`ball-number ${b.wicket ? 'wicket' : ''}`}>{b.wicket ? 'W' : b.runs}</div>
                <div className="ball-detail">
                  <b>Over {b.over}.{b.ballInOver}</b>
                  <span>{ballLabel(b)}{b.striker ? ` · ${b.striker}` : ''}</span>
                  {b.commentary && <small className={b.commentaryStatus === 'fallback' ? 'commentary-fallback' : undefined}>{b.commentaryStatus === 'fallback' && <em>Scorecard note · </em>}{b.commentary}</small>}
                </div>
                <span className="seq">#{b.seq}</span>
              </div>
            ))}
          </div>
        ) : (
          <div className="empty-feed">
            <span className="empty-icon"><Activity size={19} /></span>
            <b>Waiting for the first delivery</b>
            <span>New balls appear here after the backend persists them.</span>
          </div>
        )}
      </section>
    </>
  );
}
