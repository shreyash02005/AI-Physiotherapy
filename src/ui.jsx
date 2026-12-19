// ============================================================
// VIZO — Shared UI pieces (presentation only, no app logic)
// ============================================================
import React, { useId } from 'react';
import {
  Dumbbell, Activity, ArrowUp, PersonStanding, Move, Footprints,
  Minus, Plus, AlertCircle, Play,
} from 'lucide-react';

export const ICON_MAP = { Dumbbell, Activity, ArrowUp, PersonStanding, Move, Footprints };

export function ExerciseIcon({ name, size = 22 }) {
  const Icon = ICON_MAP[name] || Activity;
  return <Icon size={size} aria-hidden="true" />;
}

/**
 * Score tier with a word and an icon, so it never depends on colour alone.
 * Defaults match the per-rep chips (85 / 70). The live HUD passes 80 / 60 to
 * match the skeleton joint colours drawn on the video.
 */
export function getTier(score, { good = 85, ok = 70 } = {}) {
  if (score >= good) return { key: 'good', label: 'Good', symbol: '✓' };
  if (score >= ok) return { key: 'ok', label: 'OK', symbol: '~' };
  return { key: 'poor', label: 'Needs work', symbol: '!' };
}

export function TierBadge({ score, thresholds, className = '' }) {
  const tier = getTier(score, thresholds);
  return (
    <span className={`tier tier-${tier.key} ${className}`}>
      <span aria-hidden="true">{tier.symbol}</span>
      {tier.label}
    </span>
  );
}

/** Per-rep score chips: number plus tier symbol, with a full text label for screen readers. */
export function RepChips({ scores }) {
  return (
    <ol className="rep-chips">
      {scores.map((score, i) => {
        const tier = getTier(score);
        return (
          <li key={i} className={`rep-chip tier-${tier.key}`} aria-label={`Rep ${i + 1}: ${score}%, ${tier.label}`}>
            <span aria-hidden="true">{tier.symbol}</span>
            <span aria-hidden="true">{score}</span>
          </li>
        );
      })}
    </ol>
  );
}

export function TierLegend() {
  return (
    <p className="tiny text-muted" style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem 1rem', alignItems: 'center' }}>
      <span className="tier tier-good"><span aria-hidden="true">✓</span>Good: 85% and up</span>
      <span className="tier tier-ok"><span aria-hidden="true">~</span>OK: 70 to 84%</span>
      <span className="tier tier-poor"><span aria-hidden="true">!</span>Needs work: below 70%</span>
    </p>
  );
}

export function plural(n, one, many = `${one}s`) {
  return `${n} ${n === 1 ? one : many}`;
}

/** Accessible on/off switch with a visible label and optional description. */
export function Switch({ label, description, checked, onChange }) {
  const id = useId();
  return (
    <div className="setting-row">
      <div className="setting-text">
        <span id={`${id}-label`} className="field-label">{label}</span>
        {description && <span id={`${id}-desc`} className="field-hint">{description}</span>}
      </div>
      <button
        type="button"
        role="switch"
        className="switch"
        aria-checked={!!checked}
        aria-labelledby={`${id}-label`}
        aria-describedby={description ? `${id}-desc` : undefined}
        onClick={() => onChange(!checked)}
      />
    </div>
  );
}

/**
 * Whole-number field with − / + buttons and inline validation.
 * `value` is the raw text so the user can clear and retype; the parent decides
 * what to do with invalid input using `validateNumber`.
 */
export function validateNumber(raw, min, max) {
  if (raw === '' || raw === null || raw === undefined) return `Enter a number from ${min} to ${max}.`;
  const n = Number(raw);
  if (!Number.isInteger(n)) return 'Use a whole number.';
  if (n < min || n > max) return `Enter a number from ${min} to ${max}.`;
  return null;
}

export function NumberField({ label, hint, value, min, max, step = 1, onChange }) {
  const id = useId();
  const error = validateNumber(value, min, max);
  const num = Number(value);
  // Only one of hint / error is shown at a time, so point at whichever is on screen
  const describedBy = error ? `${id}-err` : hint ? `${id}-hint` : undefined;
  const nudge = (delta) => {
    const base = Number.isFinite(num) && value !== '' ? num : min;
    onChange(String(Math.min(max, Math.max(min, base + delta))));
  };
  return (
    <div className="field">
      <label htmlFor={id} className="field-label">{label}</label>
      <div className="number-field">
        <button type="button" className="icon-btn" onClick={() => nudge(-step)} disabled={!error && num <= min} aria-label={`Decrease ${label}`}>
          <Minus size={18} aria-hidden="true" />
        </button>
        <input
          id={id}
          className="input"
          type="number"
          inputMode="numeric"
          min={min}
          max={max}
          step={step}
          value={value}
          aria-invalid={!!error}
          aria-describedby={describedBy}
          onChange={(e) => onChange(e.target.value)}
        />
        <button type="button" className="icon-btn" onClick={() => nudge(step)} disabled={!error && num >= max} aria-label={`Increase ${label}`}>
          <Plus size={18} aria-hidden="true" />
        </button>
      </div>
      {error ? (
        <p id={`${id}-err`} className="field-error"><AlertCircle size={16} aria-hidden="true" />{error}</p>
      ) : (
        hint && <p id={`${id}-hint`} className="field-hint">{hint}</p>
      )}
    </div>
  );
}

/** One exercise: icon, name, description, target, and a single Start action. */
export function ExerciseCard({ exercise, sets, reps, onStart }) {
  const headingId = useId();
  return (
    <article className="card ex-card" aria-labelledby={headingId}>
      <div className="ex-card-head">
        <span className="ex-icon"><ExerciseIcon name={exercise.icon} /></span>
        <h3 id={headingId} className="h2">{exercise.name}</h3>
      </div>
      <p className="ex-desc">{exercise.description}</p>
      <div className="ex-foot">
        <span className="ex-target">{plural(sets, 'set')} × {plural(reps, 'rep')}</span>
        <button type="button" className="btn btn-primary" onClick={() => onStart(exercise)} aria-label={`Start ${exercise.name}`}>
          <Play size={16} fill="currentColor" aria-hidden="true" />
          Start
        </button>
      </div>
    </article>
  );
}
