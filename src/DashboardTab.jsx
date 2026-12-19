// ============================================================
// VIZO — Home (dashboard)
// ============================================================
import React, { useMemo } from 'react';
import { Clock, Play } from 'lucide-react';
import { EXERCISES } from './constants.js';
import { formatDate } from './utils.js';
import { ExerciseCard, TierBadge, plural } from './ui.jsx';

export default function DashboardTab({ state, dispatch }) {
  const { sessionHistory, settings, customReps, customSets } = state;
  const userName = settings?.userName || 'User';

  const stats = useMemo(() => {
    const totalSessions = sessionHistory.length;
    const avgForm = totalSessions > 0
      ? Math.round(sessionHistory.reduce((s, h) => s + (h.avgScore || 0), 0) / totalSessions)
      : 0;
    let currentStreak = 0;
    if (totalSessions > 0) {
      const sorted = [...sessionHistory].sort((a, b) => new Date(b.date) - new Date(a.date));
      const today = new Date(); today.setHours(0, 0, 0, 0);
      let checkDate = new Date(today);
      for (const sess of sorted) {
        const sessDate = new Date(sess.date); sessDate.setHours(0, 0, 0, 0);
        const diff = Math.floor((checkDate - sessDate) / (1000 * 60 * 60 * 24));
        if (diff <= 1) { currentStreak++; checkDate = sessDate; } else break;
      }
    }
    const totalReps = sessionHistory.reduce((s, h) => s + (h.totalReps || 0), 0);
    return { totalSessions, avgForm, currentStreak, totalReps };
  }, [sessionHistory]);

  const improvement = useMemo(() => {
    if (sessionHistory.length < 2) return null;
    const recent = sessionHistory.slice(-5);
    const older = sessionHistory.slice(0, Math.max(1, sessionHistory.length - 5));
    const recentAvg = recent.reduce((s, h) => s + h.avgScore, 0) / recent.length;
    const olderAvg = older.reduce((s, h) => s + h.avgScore, 0) / older.length;
    return Math.round(recentAvg - olderAvg);
  }, [sessionHistory]);

  const recentSessions = useMemo(() => [...sessionHistory].reverse().slice(0, 5), [sessionHistory]);
  const lastExercise = useMemo(() => {
    const last = sessionHistory[sessionHistory.length - 1];
    return last ? EXERCISES.find((e) => e.id === last.exerciseId) : null;
  }, [sessionHistory]);

  const startExercise = (exercise) => {
    dispatch({ type: 'SELECT_EXERCISE', payload: exercise });
    dispatch({ type: 'START_SESSION' });
  };

  const statItems = [
    { label: 'Sessions', value: stats.totalSessions },
    { label: 'Average form score', value: stats.totalSessions ? `${stats.avgForm}%` : '–' },
    { label: 'Day streak', value: plural(stats.currentStreak, 'day') },
    { label: 'Total reps', value: stats.totalReps },
  ];

  return (
    <div className="page">
      {/* Greeting + the one main action */}
      <section aria-labelledby="greeting" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        <h1 id="greeting" className="h1">Welcome back, {userName}</h1>
        <p className="lede">
          {improvement !== null && improvement > 0
            ? `Your average form score is up ${improvement} points on your earlier sessions.`
            : sessionHistory.length === 0
              ? 'Pick an exercise, prop your phone up where it can see your whole body, and VIZO will count your reps.'
              : 'Ready for today’s exercises?'}
        </p>
        <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
          {lastExercise ? (
            <button type="button" className="btn btn-primary btn-lg" onClick={() => startExercise(lastExercise)}>
              <Play size={18} fill="currentColor" aria-hidden="true" />
              Start {lastExercise.name} again
            </button>
          ) : null}
          <button
            type="button"
            className={`btn btn-lg ${lastExercise ? 'btn-secondary' : 'btn-primary'}`}
            onClick={() => dispatch({ type: 'SET_TAB', payload: 'exercises' })}
          >
            Choose an exercise
          </button>
        </div>
        <p className="note" role="note">
          VIZO is not medical advice. Check with your physiotherapist or doctor before starting any exercise programme.
        </p>
      </section>

      {/* Stats */}
      <section className="section" aria-labelledby="stats-title">
        <h2 id="stats-title" className="visually-hidden">Your progress</h2>
        <dl className="grid grid-stats">
          {statItems.map(({ label, value }) => (
            <div key={label} className="card card-tight stat">
              <dt className="stat-label">{label}</dt>
              <dd className="stat-value">{value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <div className="grid grid-split section">
        {/* Exercises */}
        <section aria-labelledby="start-title">
          <div className="section-head">
            <h2 id="start-title" className="h2">Start an exercise</h2>
            <button type="button" className="btn btn-ghost" onClick={() => dispatch({ type: 'SET_TAB', payload: 'exercises' })}>
              Change sets and reps
            </button>
          </div>
          <div className="grid grid-cards">
            {EXERCISES.map((ex) => (
              <ExerciseCard key={ex.id} exercise={ex} sets={customSets} reps={customReps} onStart={startExercise} />
            ))}
          </div>
        </section>

        {/* Recent activity */}
        <section aria-labelledby="recent-title">
          <div className="section-head">
            <h2 id="recent-title" className="h2">Recent activity</h2>
            {recentSessions.length > 0 && (
              <button type="button" className="btn btn-ghost" onClick={() => dispatch({ type: 'SET_TAB', payload: 'history' })}>
                See all
              </button>
            )}
          </div>
          <div className="card">
            {recentSessions.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '1.5rem 0', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.5rem' }}>
                <Clock size={28} aria-hidden="true" className="text-muted" />
                <p className="text-dim">No sessions yet.</p>
                <p className="small text-muted">Finish an exercise and it will show up here.</p>
              </div>
            ) : (
              <ul className="list">
                {recentSessions.map((sess, i) => (
                  <li key={i} className="list-row">
                    <div>
                      <p style={{ fontWeight: 600 }}>{sess.exercise}</p>
                      <p className="small text-muted">{formatDate(sess.date)}, {plural(sess.totalReps || 0, 'rep')}</p>
                    </div>
                    <div style={{ textAlign: 'right', display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '0.25rem' }}>
                      <span className="nums" style={{ fontWeight: 700 }}>{sess.avgScore || 0}%</span>
                      <TierBadge score={sess.avgScore || 0} />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
