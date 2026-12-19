// ============================================================
// VIZO — Exercise library
// ============================================================
import React, { useId, useState } from 'react';
import { Search, SlidersHorizontal } from 'lucide-react';
import { EXERCISES } from './constants.js';
import { ExerciseCard, NumberField, validateNumber, plural } from './ui.jsx';

export default function ExercisesTab({ state, dispatch }) {
  const { customReps, customSets } = state;
  const [searchQuery, setSearchQuery] = useState('');
  const [showCustomize, setShowCustomize] = useState(false);
  // Raw text for the number fields, so a half-typed value can be shown with an error
  const [repsText, setRepsText] = useState(String(customReps));
  const [setsText, setSetsText] = useState(String(customSets));
  const searchId = useId();
  const panelId = useId();

  const filteredExercises = EXERCISES.filter((ex) =>
    ex.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    ex.description.toLowerCase().includes(searchQuery.toLowerCase())
  );

  // Only valid values reach the reducer; invalid ones stay in the field with an error
  const onReps = (text) => {
    setRepsText(text);
    if (!validateNumber(text, 3, 30)) dispatch({ type: 'CUSTOMIZE_SETS_REPS', payload: { reps: Number(text) } });
  };
  const onSets = (text) => {
    setSetsText(text);
    if (!validateNumber(text, 1, 10)) dispatch({ type: 'CUSTOMIZE_SETS_REPS', payload: { sets: Number(text) } });
  };

  const startExercise = (ex) => {
    dispatch({ type: 'SELECT_EXERCISE', payload: ex });
    dispatch({ type: 'START_SESSION' });
  };

  return (
    <div className="page">
      <header className="page-header">
        <div>
          <h1 className="h1">Exercises</h1>
          <p className="lede">Each one uses your camera to count reps and check your form.</p>
        </div>
      </header>

      <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'center' }}>
        <div className="search" role="search">
          <label htmlFor={searchId} className="visually-hidden">Search exercises</label>
          <Search size={18} aria-hidden="true" />
          <input
            id={searchId}
            className="input"
            type="search"
            placeholder="Search exercises"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
        <button
          type="button"
          className="btn btn-secondary"
          aria-expanded={showCustomize}
          aria-controls={panelId}
          onClick={() => setShowCustomize((v) => !v)}
        >
          <SlidersHorizontal size={18} aria-hidden="true" />
          Sets and reps: {customSets} × {customReps}
        </button>
      </div>

      {showCustomize && (
        <section id={panelId} className="card" style={{ marginTop: '1rem' }} aria-labelledby={`${panelId}-title`}>
          <h2 id={`${panelId}-title`} className="h3" style={{ marginBottom: '0.25rem' }}>Sets and reps for this session</h2>
          <p className="small text-muted" style={{ marginBottom: '1rem' }}>
            Applies to every exercise until you leave a workout. To change the starting values, go to Settings.
          </p>
          <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(13rem, 1fr))', gap: '1.25rem' }}>
            <NumberField label="Reps per set" hint="3 to 30" value={repsText} min={3} max={30} onChange={onReps} />
            <NumberField label="Sets" hint="1 to 10" value={setsText} min={1} max={10} onChange={onSets} />
          </div>
        </section>
      )}

      <section className="section" aria-labelledby="library-title" style={{ marginTop: '1.5rem' }}>
        <h2 id="library-title" className="visually-hidden">Exercise list</h2>
        <p className="visually-hidden" aria-live="polite">{plural(filteredExercises.length, 'exercise')} shown</p>
        {filteredExercises.length > 0 ? (
          <div className="grid grid-cards">
            {filteredExercises.map((ex) => (
              <ExerciseCard key={ex.id} exercise={ex} sets={customSets} reps={customReps} onStart={startExercise} />
            ))}
          </div>
        ) : (
          <div className="card" style={{ textAlign: 'center', padding: '2.5rem 1rem' }}>
            <p style={{ fontWeight: 600 }}>No exercises match “{searchQuery}”.</p>
            <p className="small text-muted" style={{ marginTop: '0.25rem' }}>Try a body part, like “knee” or “shoulder”.</p>
            <button type="button" className="btn btn-secondary" style={{ marginTop: '1rem' }} onClick={() => setSearchQuery('')}>
              Clear search
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
