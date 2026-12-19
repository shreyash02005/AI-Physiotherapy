// ============================================================
// VIZO — History
// ============================================================
import React, { useId, useMemo, useState } from 'react';
import { ChevronDown, Clock } from 'lucide-react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine } from 'recharts';
import { formatDate } from './utils.js';
import { RepChips, TierBadge, TierLegend, plural } from './ui.jsx';

const chartTooltip = { background: '#13231c', border: '1px solid #6b7f74', borderRadius: 12, color: '#e3f0e8' };

function SessionItem({ sess, expanded, onToggle }) {
  const panelId = useId();
  const avg = sess.avgScore || 0;
  return (
    <li className="card" style={{ padding: 0, overflow: 'hidden' }}>
      <h3 style={{ margin: 0 }}>
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={expanded}
          aria-controls={panelId}
          style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem', padding: '1rem 1.25rem', textAlign: 'left', borderRadius: 'var(--radius-lg)' }}
        >
          <span style={{ display: 'flex', flexDirection: 'column', gap: '0.125rem', minWidth: 0 }}>
            <span style={{ fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: '1rem' }}>{sess.exercise || 'Workout'}</span>
            <span className="small text-muted" style={{ fontFamily: 'var(--font-ui)', fontWeight: 400 }}>
              {formatDate(sess.date)}, {plural(sess.totalReps || 0, 'rep')}, {sess.setsCompleted || 0} of {plural(sess.targetSets || 0, 'set')}
            </span>
          </span>
          <span style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexShrink: 0 }}>
            <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '0.25rem' }}>
              <span className="nums" style={{ fontFamily: 'var(--font-ui)', fontWeight: 700 }}>{avg}%</span>
              <TierBadge score={avg} />
            </span>
            <ChevronDown size={20} aria-hidden="true" style={{ transform: expanded ? 'rotate(180deg)' : 'none', transition: 'transform 0.15s', color: 'var(--gb-text-dim)' }} />
          </span>
        </button>
      </h3>
      <div id={panelId} hidden={!expanded} style={{ padding: '0 1.25rem 1.25rem', borderTop: '1px solid var(--gb-outline-dim)' }}>
        {sess.setHistory?.length ? (
          <ul className="list">
            {sess.setHistory.map((set, si) => (
              <li key={si} className="list-row" style={{ flexDirection: 'column', alignItems: 'stretch', gap: '0.5rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                  <span style={{ fontWeight: 600 }}>Set {set.setNumber}</span>
                  <span style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <span className="nums">Average {set.avgScore}%</span>
                    <TierBadge score={set.avgScore} />
                  </span>
                </div>
                {set.repScores?.length ? <RepChips scores={set.repScores} /> : <span className="small text-muted">No reps counted</span>}
              </li>
            ))}
          </ul>
        ) : (
          <p className="small text-muted" style={{ paddingTop: '1rem' }}>No set details were saved for this workout.</p>
        )}
        {sess.compensationCount > 0 && (
          <p className="small text-dim">{plural(sess.compensationCount, 'form alert')} during this workout.</p>
        )}
      </div>
    </li>
  );
}

export default function HistoryTab({ state, dispatch }) {
  const { sessionHistory } = state;
  const [expandedIndex, setExpandedIndex] = useState(null);
  const reversedHistory = useMemo(() => [...sessionHistory].reverse(), [sessionHistory]);
  const progressData = useMemo(() => sessionHistory.map((s, i) => ({ session: i + 1, score: s.avgScore || 0 })), [sessionHistory]);

  const overallStats = useMemo(() => {
    if (sessionHistory.length === 0) return null;
    return {
      totalReps: sessionHistory.reduce((s, h) => s + (h.totalReps || 0), 0),
      avgScore: Math.round(sessionHistory.reduce((s, h) => s + (h.avgScore || 0), 0) / sessionHistory.length),
      bestScore: Math.max(...sessionHistory.map((h) => h.avgScore || 0)),
      totalComps: sessionHistory.reduce((s, h) => s + (h.compensationCount || 0), 0),
    };
  }, [sessionHistory]);

  const trendText = useMemo(() => {
    if (sessionHistory.length < 2) return null;
    const first = sessionHistory[0].avgScore || 0;
    const last = sessionHistory[sessionHistory.length - 1].avgScore || 0;
    const diff = last - first;
    const direction = diff > 2 ? 'gone up' : diff < -2 ? 'gone down' : 'stayed about the same';
    return `Your average form score has ${direction}: ${first}% in your first workout, ${last}% in your latest.`;
  }, [sessionHistory]);

  if (sessionHistory.length === 0) {
    return (
      <div className="page">
        <header className="page-header">
          <div>
            <h1 className="h1">History</h1>
            <p className="lede">Every workout you finish is saved here, on this device.</p>
          </div>
        </header>
        <div className="card" style={{ textAlign: 'center', padding: '3rem 1rem', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.75rem' }}>
          <Clock size={32} aria-hidden="true" className="text-muted" />
          <h2 className="h2">No workouts yet</h2>
          <p className="text-dim" style={{ maxWidth: '36ch' }}>Finish your first exercise to see your scores and progress here.</p>
          <button type="button" className="btn btn-primary" onClick={() => dispatch({ type: 'SET_TAB', payload: 'exercises' })}>
            Choose an exercise
          </button>
        </div>
      </div>
    );
  }

  const statItems = [
    { label: 'Total reps', value: overallStats.totalReps },
    { label: 'Average form score', value: `${overallStats.avgScore}%` },
    { label: 'Best workout', value: `${overallStats.bestScore}%` },
    { label: 'Form alerts', value: overallStats.totalComps },
  ];

  return (
    <div className="page">
      <header className="page-header">
        <div>
          <h1 className="h1">History</h1>
          <p className="lede">{plural(sessionHistory.length, 'workout')} saved on this device.</p>
        </div>
      </header>

      <section aria-labelledby="hist-stats">
        <h2 id="hist-stats" className="visually-hidden">Totals</h2>
        <dl className="grid grid-stats">
          {statItems.map(({ label, value }) => (
            <div key={label} className="card card-tight stat">
              <dt className="stat-label">{label}</dt>
              <dd className="stat-value">{value}</dd>
            </div>
          ))}
        </dl>
      </section>

      {trendText && (
        <section className="card section" aria-labelledby="trend-title">
          <figure className="chart-figure">
            <h2 id="trend-title" className="h2">Progress</h2>
            <figcaption>{trendText}</figcaption>
            <div aria-hidden="true">
              <ResponsiveContainer width="100%" height={200}>
                <LineChart data={progressData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#24372e" />
                  <XAxis dataKey="session" stroke="#9fada3" fontSize={12} />
                  <YAxis domain={[0, 100]} ticks={[0, 70, 85, 100]} stroke="#9fada3" fontSize={12} />
                  <ReferenceLine y={85} stroke="#4edea3" strokeDasharray="4 4" />
                  <ReferenceLine y={70} stroke="#fbbf24" strokeDasharray="4 4" />
                  <Tooltip contentStyle={chartTooltip} formatter={(v) => [`${v}%`, 'Average form score']} labelFormatter={(l) => `Workout ${l}`} />
                  <Line type="monotone" dataKey="score" stroke="#4edea3" strokeWidth={2.5} dot={{ fill: '#4edea3', r: 3 }} isAnimationActive={false} />
                </LineChart>
              </ResponsiveContainer>
              <p className="tiny text-muted">Dashed lines mark the Good (85%) and OK (70%) thresholds.</p>
            </div>
          </figure>
        </section>
      )}

      <section className="section" aria-labelledby="all-title">
        <div className="section-head" style={{ flexWrap: 'wrap' }}>
          <h2 id="all-title" className="h2">All workouts</h2>
          <TierLegend />
        </div>
        <ul style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          {reversedHistory.map((sess, i) => (
            <SessionItem key={i} sess={sess} expanded={expandedIndex === i} onToggle={() => setExpandedIndex(expandedIndex === i ? null : i)} />
          ))}
        </ul>
      </section>
    </div>
  );
}
