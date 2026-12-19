// ============================================================
// VIZO — Rest between sets
// ============================================================
import React, { useEffect, useState } from 'react';
import { Pause, Play, SkipForward, X } from 'lucide-react';
import { RepChips, TierBadge, TierLegend } from './ui.jsx';

export default function RestScreen({ state, dispatch }) {
  const { restTime, currentSet, customSets, setHistory, selectedExercise } = state;
  const lastSet = setHistory[setHistory.length - 1];
  const totalRestDuration = state.settings?.restDuration || 30;
  // UI-only: pausing just stops the ticking; the reducer is unchanged
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    document.title = `Rest · ${selectedExercise?.name || 'Workout'} · VIZO`;
  }, [selectedExercise]);

  // Countdown timer
  useEffect(() => {
    if (restTime <= 0) {
      dispatch({ type: 'END_REST' });
      return undefined;
    }
    if (paused) return undefined;
    const interval = setInterval(() => {
      dispatch({ type: 'TICK_REST' });
    }, 1000);
    return () => clearInterval(interval);
  }, [restTime, paused, dispatch]);

  const minutes = Math.floor(restTime / 60);
  const seconds = restTime % 60;
  const timeStr = `${minutes}:${seconds.toString().padStart(2, '0')}`;
  const progress = ((totalRestDuration - restTime) / totalRestDuration) * 100;
  const r = 46;
  const circumference = 2 * Math.PI * r;
  const dashOffset = circumference - (progress / 100) * circumference;
  const nextSet = currentSet + 1;
  const gettingReady = !paused && restTime <= 3;

  // Announce only a few moments, not every second
  const announcement = paused
    ? 'Rest timer paused'
    : restTime === 10
      ? '10 seconds of rest left'
      : restTime === 3
        ? `Get ready. Set ${nextSet} starts in 3 seconds`
        : '';

  const handleEnd = () => {
    if (window.confirm('End this workout now? The sets you finished will be saved.')) {
      dispatch({ type: 'RESET' });
    }
  };

  return (
    <>
      <header className="topbar">
        <div className="topbar-inner">
          <span className="brand">VIZO</span>
          <button type="button" className="btn btn-secondary" onClick={handleEnd}>
            <X size={18} aria-hidden="true" />
            End workout
          </button>
        </div>
      </header>

      <main className="page" style={{ maxWidth: '40rem', display: 'flex', flexDirection: 'column', gap: '2rem' }}>
        <div className="visually-hidden" aria-live="polite" aria-atomic="true">{announcement}</div>

        <header style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', gap: '0.375rem' }}>
          <h1 className="h1">Rest</h1>
          <p className="lede" style={{ margin: '0 auto' }}>
            {selectedExercise?.name}: set {currentSet} of {customSets} done.
          </p>
        </header>

        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1rem' }}>
          <div className="rest-ring" role="timer" aria-label={`${minutes} minutes ${seconds} seconds of rest left`}>
            <svg viewBox="0 0 100 100" aria-hidden="true">
              <circle cx="50" cy="50" r={r} fill="none" stroke="var(--gb-surface-highest)" strokeWidth="5" />
              <circle
                cx="50" cy="50" r={r} fill="none"
                stroke={paused ? 'var(--gb-ok)' : 'var(--gb-primary)'}
                strokeWidth="5"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={dashOffset}
              />
            </svg>
            <div style={{ textAlign: 'center' }} aria-hidden="true">
              <div className="rest-time">{timeStr}</div>
              <div className="small text-dim">{paused ? 'Paused' : 'left'}</div>
            </div>
          </div>

          <p className="text-dim" style={{ textAlign: 'center', minHeight: '1.5em', fontWeight: gettingReady ? 700 : 400, color: gettingReady ? 'var(--gb-primary)' : undefined }}>
            {gettingReady
              ? `Get ready: set ${nextSet} starts in ${restTime}`
              : paused
                ? 'Timer paused. Resume when you’re ready.'
                : `Set ${nextSet} starts automatically when the timer ends.`}
          </p>

          <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', justifyContent: 'center' }}>
            <button type="button" className="btn btn-primary btn-lg" onClick={() => dispatch({ type: 'END_REST' })}>
              <SkipForward size={18} aria-hidden="true" />
              Start set {nextSet} now
            </button>
            <button type="button" className="btn btn-secondary btn-lg" onClick={() => setPaused((p) => !p)} aria-pressed={paused}>
              {paused ? <Play size={18} aria-hidden="true" /> : <Pause size={18} aria-hidden="true" />}
              {paused ? 'Resume timer' : 'Pause timer'}
            </button>
          </div>
        </div>

        {lastSet && (
          <section className="card" aria-labelledby="last-set-title" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap' }}>
              <h2 id="last-set-title" className="h2">Set {lastSet.setNumber}</h2>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <span className="nums" style={{ fontWeight: 700 }}>Average {lastSet.avgScore}%</span>
                <TierBadge score={lastSet.avgScore} />
              </div>
            </div>
            {lastSet.repScores.length > 0 ? (
              <>
                <h3 className="small text-dim" style={{ fontFamily: 'var(--font-ui)' }}>Form score for each rep</h3>
                <RepChips scores={lastSet.repScores} />
                <TierLegend />
              </>
            ) : (
              <p className="text-dim">No reps were counted in this set.</p>
            )}
          </section>
        )}
      </main>
    </>
  );
}
