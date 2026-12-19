// ============================================================
// VIZO — Settings
// Changes are kept locally and applied with Save (UPDATE_SETTINGS), as before.
// ============================================================
import React, { useId, useMemo, useState } from 'react';
import { Save, RotateCcw, Trash2, Download, Check, AlertCircle } from 'lucide-react';
import { DEFAULT_SETTINGS } from './constants.js';
import { Switch, NumberField, validateNumber, plural } from './ui.jsx';

const NUMBER_FIELDS = [
  { key: 'defaultReps', label: 'Reps per set', min: 3, max: 30, hint: '3 to 30' },
  { key: 'defaultSets', label: 'Sets', min: 1, max: 10, hint: '1 to 10' },
  { key: 'restDuration', label: 'Rest between sets (seconds)', min: 10, max: 120, hint: '10 to 120 seconds' },
];

function Section({ title, description, children }) {
  const id = useId();
  return (
    <section className="card" aria-labelledby={id} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <div>
        <h2 id={id} className="h2">{title}</h2>
        {description && <p className="small text-dim" style={{ marginTop: '0.25rem' }}>{description}</p>}
      </div>
      {children}
    </section>
  );
}

function Slider({ label, value, min, max, step = 1, display, valueText, onChange }) {
  const id = useId();
  return (
    <div className="field">
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem' }}>
        <label htmlFor={id} className="field-label">{label}</label>
        <span className="nums" style={{ fontWeight: 700, color: 'var(--gb-primary)' }} aria-hidden="true">{display}</span>
      </div>
      <input id={id} type="range" min={min} max={max} step={step} value={value} aria-valuetext={valueText} onChange={(e) => onChange(Number(e.target.value))} />
    </div>
  );
}

const toText = (s) => Object.fromEntries(NUMBER_FIELDS.map(({ key }) => [key, String(s[key])]));

export default function SettingsTab({ state, dispatch }) {
  const settings = state.settings || DEFAULT_SETTINGS;
  const [local, setLocal] = useState({ ...settings });
  // Number fields hold raw text so a half-typed value can show an error instead of jumping
  const [numText, setNumText] = useState(() => toText(settings));
  const [saved, setSaved] = useState(false);
  const nameId = useId();
  const resolutionId = useId();
  const facingId = useId();

  const update = (key, value) => { setLocal((p) => ({ ...p, [key]: value })); setSaved(false); };
  const updateNum = (key, text) => { setNumText((p) => ({ ...p, [key]: text })); setSaved(false); };

  const errors = useMemo(() => {
    const e = {};
    NUMBER_FIELDS.forEach(({ key, min, max }) => { const msg = validateNumber(numText[key], min, max); if (msg) e[key] = msg; });
    if (!String(local.userName ?? '').trim()) e.userName = 'Enter a name, or keep “User”.';
    return e;
  }, [numText, local.userName]);
  const errorCount = Object.keys(errors).length;

  const draft = useMemo(() => {
    const d = { ...local, userName: String(local.userName ?? '').trim() };
    NUMBER_FIELDS.forEach(({ key }) => { if (!errors[key]) d[key] = Number(numText[key]); });
    return d;
  }, [local, numText, errors]);

  const isDirty = useMemo(
    () => Object.keys({ ...settings, ...draft }).some((k) => draft[k] !== settings[k]) ||
      NUMBER_FIELDS.some(({ key }) => numText[key] !== String(settings[key])),
    [draft, settings, numText]
  );

  const handleSave = () => {
    if (errorCount > 0 || !isDirty) return;
    dispatch({ type: 'UPDATE_SETTINGS', payload: draft });
    setLocal(draft);
    setNumText(toText(draft));
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  };

  const handleDiscard = () => { setLocal({ ...settings }); setNumText(toText(settings)); };

  const handleReset = () => {
    if (!window.confirm('Reset all settings to their defaults? Your workout history is not affected.')) return;
    setLocal({ ...DEFAULT_SETTINGS });
    setNumText(toText(DEFAULT_SETTINGS));
    dispatch({ type: 'UPDATE_SETTINGS', payload: DEFAULT_SETTINGS });
  };

  const handleClearHistory = () => {
    if (window.confirm('Delete all workout history from this device? This cannot be undone.')) dispatch({ type: 'CLEAR_HISTORY' });
  };

  const handleExport = () => {
    const blob = new Blob([JSON.stringify({ settings: local, sessionHistory: state.sessionHistory, exportDate: new Date().toISOString() }, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = `vizo-${new Date().toISOString().split('T')[0]}.json`; a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="page" style={{ maxWidth: '760px' }}>
      <header className="page-header">
        <div>
          <h1 className="h1">Settings</h1>
          <p className="lede">Saved on this device only.</p>
        </div>
      </header>

      <form
        noValidate
        onSubmit={(e) => { e.preventDefault(); handleSave(); }}
        style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}
      >
        <Section title="Profile">
          <div className="field">
            <label htmlFor={nameId} className="field-label">Display name</label>
            <input
              id={nameId}
              className="input"
              type="text"
              autoComplete="nickname"
              maxLength={40}
              value={local.userName}
              aria-invalid={!!errors.userName}
              aria-describedby={`${nameId}-msg`}
              onChange={(e) => update('userName', e.target.value)}
            />
            {errors.userName ? (
              <p id={`${nameId}-msg`} className="field-error"><AlertCircle size={16} aria-hidden="true" />{errors.userName}</p>
            ) : (
              <p id={`${nameId}-msg`} className="field-hint">Used in the greeting on the Home screen.</p>
            )}
          </div>
        </Section>

        <Section title="Workout defaults" description="Used whenever you start a new workout. You can still change sets and reps on the Exercises screen.">
          <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(13rem, 1fr))', gap: '1.25rem' }}>
            {NUMBER_FIELDS.map(({ key, label, min, max, hint }) => (
              <NumberField key={key} label={label} hint={hint} value={numText[key]} min={min} max={max} onChange={(t) => updateNum(key, t)} />
            ))}
          </div>
        </Section>

        <Section title="Voice coach" description="Spoken rep counts and form tips during exercises.">
          <Switch
            label="Voice coach"
            description="When off, VIZO stays silent. You can also mute it during a workout."
            checked={!!local.audioEnabled}
            onChange={(v) => update('audioEnabled', v)}
          />
          <Slider
            label="Volume"
            min={0} max={100}
            value={Math.round(local.audioVolume * 100)}
            display={`${Math.round(local.audioVolume * 100)}%`}
            valueText={`${Math.round(local.audioVolume * 100)} percent`}
            onChange={(v) => update('audioVolume', v / 100)}
          />
          <Slider
            label="Speaking speed"
            min={5} max={20}
            value={Math.round(local.audioSpeed * 10)}
            display={`${local.audioSpeed}×`}
            valueText={`${local.audioSpeed} times normal speed`}
            onChange={(v) => update('audioSpeed', v / 10)}
          />
        </Section>

        <Section title="Camera">
          <div className="field">
            <label htmlFor={resolutionId} className="field-label">Video quality</label>
            <select id={resolutionId} className="select" value={local.cameraResolution} onChange={(e) => update('cameraResolution', e.target.value)} aria-describedby={`${resolutionId}-hint`}>
              <option value="640x480">Low (640 × 480), best for older phones</option>
              <option value="1280x720">Standard (1280 × 720)</option>
              <option value="1920x1080">High (1920 × 1080)</option>
            </select>
            <p id={`${resolutionId}-hint`} className="field-hint">Higher quality can make tracking slower on some devices.</p>
          </div>
          <fieldset className="field" style={{ border: 'none' }}>
            <legend id={facingId} className="field-label" style={{ marginBottom: '0.375rem' }}>Which camera</legend>
            <div className="segmented" role="radiogroup" aria-labelledby={facingId}>
              {[
                { value: 'user', label: 'Front (selfie)' },
                { value: 'environment', label: 'Back' },
              ].map((opt) => (
                <label key={opt.value}>
                  <input
                    type="radio"
                    name="cameraFacing"
                    value={opt.value}
                    checked={local.cameraFacing === opt.value}
                    onChange={() => update('cameraFacing', opt.value)}
                  />
                  <span>{opt.label}</span>
                </label>
              ))}
            </div>
          </fieldset>
        </Section>

        <Section title="Display">
          <div>
            <Switch label="High contrast" description="Brighter text and stronger borders." checked={!!local.highContrast} onChange={(v) => update('highContrast', v)} />
            <Switch label="Larger text" description="Makes all text 10% bigger." checked={!!local.largerText} onChange={(v) => update('largerText', v)} />
          </div>
        </Section>

        <Section title="Your data" description={`${plural(state.sessionHistory.length, 'workout')} stored on this device, in plain text.`}>
          <ul className="list">
            <li className="list-row">
              <div>
                <p style={{ fontWeight: 600 }}>Export</p>
                <p className="small text-muted">Download your settings and history as a JSON file.</p>
              </div>
              <button type="button" className="btn btn-secondary" onClick={handleExport}>
                <Download size={16} aria-hidden="true" />Export
              </button>
            </li>
            <li className="list-row">
              <div>
                <p style={{ fontWeight: 600 }}>Reset settings</p>
                <p className="small text-muted">Put every setting back to its default. History is kept.</p>
              </div>
              <button type="button" className="btn btn-secondary" onClick={handleReset}>
                <RotateCcw size={16} aria-hidden="true" />Reset
              </button>
            </li>
            <li className="list-row">
              <div>
                <p style={{ fontWeight: 600 }}>Delete history</p>
                <p className="small text-muted">Remove every saved workout. This cannot be undone.</p>
              </div>
              <button type="button" className="btn btn-danger" onClick={handleClearHistory} disabled={state.sessionHistory.length === 0}>
                <Trash2 size={16} aria-hidden="true" />Delete
              </button>
            </li>
          </ul>
        </Section>

        {/* Save bar: sticks to the bottom while there are unsaved changes */}
        <div className="save-bar" style={isDirty || saved ? undefined : { position: 'static', boxShadow: 'none' }}>
          <p role="status" aria-live="polite" className="small" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            {saved ? (
              <><Check size={16} aria-hidden="true" style={{ color: 'var(--gb-good)' }} />Settings saved</>
            ) : errorCount > 0 ? (
              <><AlertCircle size={16} aria-hidden="true" style={{ color: 'var(--gb-poor)' }} />Fix {plural(errorCount, 'field')} to save</>
            ) : isDirty ? (
              'You have unsaved changes'
            ) : (
              <span className="text-muted">No changes</span>
            )}
          </p>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            {isDirty && (
              <button type="button" className="btn btn-secondary" onClick={handleDiscard}>Discard</button>
            )}
            <button type="submit" className="btn btn-primary" disabled={!isDirty || errorCount > 0}>
              <Save size={16} aria-hidden="true" />Save changes
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
