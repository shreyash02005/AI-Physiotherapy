// ============================================================
// VIZO — Workout summary
// ============================================================
import React, { useMemo, useEffect, useState } from 'react';
import { Check } from 'lucide-react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine } from 'recharts';
import { RepChips, TierBadge, TierLegend, plural } from './ui.jsx';

// One celebratory moment. Hidden by CSS when the user prefers reduced motion.
function Confetti() {
  const [pieces] = useState(() => {
    const colors = ['#4edea3', '#10b981', '#6ffbbe', '#fbbf24', '#9ed2b5'];
    return Array.from({ length: 36 }, (_, i) => ({
      id: i,
      left: Math.random() * 100,
      delay: Math.random() * 1.5,
      color: colors[i % colors.length],
      size: 6 + Math.random() * 6,
      duration: 2.2 + Math.random() * 1.8,
      round: Math.random() > 0.5,
    }));
  });
  return (
    <div className="confetti-layer" aria-hidden="true">
      {pieces.map((p) => (
        <span
          key={p.id}
          className="confetti-piece"
          style={{
            left: `${p.left}%`, width: p.size, height: p.size, background: p.color,
            borderRadius: p.round ? '50%' : '2px', animationDelay: `${p.delay}s`, animationDuration: `${p.duration}s`,
          }}
        />
      ))}
    </div>
  );
}

const chartTooltip = { background: '#13231c', border: '1px solid #6b7f74', borderRadius: 12, color: '#e3f0e8' };

export default function SummaryScreen({ state, dispatch }) {
  const { setHistory, compensationLog, bestStreak, selectedExercise } = state;
  const [showConfetti, setShowConfetti] = useState(true);

  useEffect(() => {
    document.title = `Workout complete · VIZO`;
    const timer = setTimeout(() => setShowConfetti(false), 4500);
    return () => clearTimeout(timer);
  }, []);

  const totalReps = useMemo(() => setHistory.reduce((sum, s) => sum + s.repScores.length, 0), [setHistory]);

  const overallAvg = useMemo(() => {
    const allScores = setHistory.flatMap((s) => s.repScores);
    return allScores.length > 0 ? Math.round(allScores.reduce((a, b) => a + b, 0) / allScores.length) : 0;
  }, [setHistory]);

  const repChartData = useMemo(() => {
    const data = [];
    let repIndex = 1;
    for (const set of setHistory) {
      for (const score of set.repScores) data.push({ rep: repIndex++, score, set: set.setNumber });
    }
    return data;
  }, [setHistory]);

  const compensationFreq = useMemo(() => {
    const freq = {};
    compensationLog.forEach((c) => {
      if (!freq[c.name]) freq[c.name] = { name: c.name, count: 0, message: c.message };
      freq[c.name].count++;
    });
    return Object.values(freq).sort((a, b) => b.count - a.count);
  }, [compensationLog]);

  // Plain-language trend, so the chart is never the only way to get the point
  const trendText = useMemo(() => {
    const sets = setHistory.filter((s) => s.repScores.length > 0);
    if (sets.length === 0) return 'No reps were counted, so there is no trend to show.';
    if (sets.length === 1) return `One set recorded, averaging ${sets[0].avgScore}%.`;
    const first = sets[0];
    const last = sets[sets.length - 1];
    const diff = last.avgScore - first.avgScore;
    const direction = diff > 2 ? 'went up' : diff < -2 ? 'went down' : 'stayed about the same';
    return `Your form ${direction}: set ${first.setNumber} averaged ${first.avgScore}% and set ${last.setNumber} averaged ${last.avgScore}%.`;
  }, [setHistory]);

  const stats = [
    { label: 'Reps', value: totalReps },
    { label: 'Sets finished', value: `${setHistory.length} of ${state.customSets}` },
    { label: 'Most good reps in a row', value: bestStreak },
    { label: 'Form alerts', value: compensationLog.length },
  ];

  return (
    <>
      {showConfetti && totalReps > 0 && <Confetti />}

      <header className="topbar">
        <div className="topbar-inner">
          <span className="brand">VIZO</span>
        </div>
      </header>

      <main className="page" style={{ display: 'flex', flexDirection: 'column', gap: '2.5rem' }}>
        <section aria-labelledby="summary-title" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div>
            <h1 id="summary-title" className="h1">Workout complete</h1>
            <p className="lede">{selectedExercise?.name}, {plural(setHistory.length, 'set')}</p>
          </div>
          <div className="score-hero">
            <span className="score-hero-value">{overallAvg}%</span>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '0.375rem' }}>
              <TierBadge score={overallAvg} />
              <span className="small text-dim">Average form score across {plural(totalReps, 'rep')}</span>
            </div>
          </div>
          <dl className="grid grid-stats">
            {stats.map(({ label, value }) => (
              <div key={label} className="card card-tight stat">
                <dt className="stat-label">{label}</dt>
                <dd className="stat-value">{value}</dd>
              </div>
            ))}
          </dl>
        </section>

        <div className="grid grid-split" style={{ alignItems: 'start' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem', minWidth: 0 }}>
            {/* Trend */}
            <section className="card" aria-labelledby="trend-title">
              <figure className="chart-figure">
                <h2 id="trend-title" className="h2">Form score, rep by rep</h2>
                <figcaption>{trendText}</figcaption>
                {repChartData.length > 1 && (
                  <div aria-hidden="true">
                    <ResponsiveContainer width="100%" height={180}>
                      <LineChart data={repChartData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#24372e" />
                        <XAxis dataKey="rep" stroke="#9fada3" fontSize={12} />
                        <YAxis domain={[0, 100]} ticks={[0, 70, 85, 100]} stroke="#9fada3" fontSize={12} />
                        <ReferenceLine y={85} stroke="#4edea3" strokeDasharray="4 4" />
                        <ReferenceLine y={70} stroke="#fbbf24" strokeDasharray="4 4" />
                        <Tooltip contentStyle={chartTooltip} formatter={(v) => [`${v}%`, 'Form score']} labelFormatter={(l) => `Rep ${l}`} />
                        <Line type="monotone" dataKey="score" stroke="#4edea3" strokeWidth={2.5} dot={{ fill: '#4edea3', r: 3 }} isAnimationActive={false} />
                      </LineChart>
                    </ResponsiveContainer>
                    <p className="tiny text-muted">Dashed lines mark the Good (85%) and OK (70%) thresholds.</p>
                  </div>
                )}
              </figure>
            </section>

            {/* Per-set breakdown */}
            <section className="card" aria-labelledby="sets-title" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <h2 id="sets-title" className="h2">Each set</h2>
              {setHistory.length === 0 ? (
                <p className="text-dim">No sets were recorded.</p>
              ) : (
                <div className="table-scroll">
                  <table className="table">
                    <thead>
                      <tr>
                        <th scope="col">Set</th>
                        <th scope="col">Average</th>
                        <th scope="col">Form score for each rep</th>
                      </tr>
                    </thead>
                    <tbody>
                      {setHistory.map((set) => (
                        <tr key={set.setNumber}>
                          <th scope="row" style={{ border: 'none', borderBottom: '1px solid var(--gb-outline-dim)', color: 'var(--gb-text)' }}>
                            {set.setNumber}
                            <div className="tiny text-muted" style={{ fontWeight: 400 }}>{plural(set.repScores.length, 'rep')}</div>
                          </th>
                          <td>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem', alignItems: 'flex-start' }}>
                              <strong>{set.avgScore}%</strong>
                              <TierBadge score={set.avgScore} />
                            </div>
                          </td>
                          <td>{set.repScores.length ? <RepChips scores={set.repScores} /> : <span className="text-muted">None</span>}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              <TierLegend />
            </section>
          </div>

          {/* Form alerts */}
          <section className="card" aria-labelledby="alerts-title">
            <h2 id="alerts-title" className="h2" style={{ marginBottom: '0.75rem' }}>Form alerts</h2>
            {compensationFreq.length === 0 ? (
              <p className="text-dim" style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                <Check size={18} aria-hidden="true" style={{ color: 'var(--gb-good)' }} />
                No form alerts this workout.
              </p>
            ) : (
              <ul className="list">
                {compensationFreq.map((comp) => (
                  <li key={comp.name} className="list-row" style={{ alignItems: 'flex-start' }}>
                    <div>
                      <p style={{ fontWeight: 600 }}>{comp.name}</p>
                      <p className="small text-dim">{comp.message}</p>
                    </div>
                    <span className="nums" style={{ fontWeight: 700, whiteSpace: 'nowrap' }}>{plural(comp.count, 'time')}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.75rem', textAlign: 'center' }}>
          <button type="button" className="btn btn-primary btn-lg" onClick={() => dispatch({ type: 'RESET' })}>
            <Check size={20} aria-hidden="true" />
            Save and finish
          </button>
          <p className="small text-muted">Your workout is added to History when you press Save and finish.</p>
          <p className="note" role="note" style={{ textAlign: 'left' }}>
            VIZO is not medical advice. Form scores are experimental and have not been clinically validated.
          </p>
        </div>
      </main>
    </>
  );
}
