// ============================================================
// VIZO — Exercise Session HUD Screen
// ============================================================
import React, { useRef, useEffect, useCallback, useState } from 'react';
import { Volume2, VolumeX, AlertTriangle, Square, ArrowLeft, Play, Pause, Timer, RotateCcw, Camera } from 'lucide-react';
import { getTier } from './ui.jsx';
import { FilesetResolver, PoseLandmarker } from '@mediapipe/tasks-vision';
import { LANDMARK_CONNECTIONS, MODEL_URL } from './constants.js';
import { calculateAngle, getFormScore, getPrimaryAngle, smoothAngle, speak, playChime, cancelAllSpeech, enableSpeech } from './utils.js';

// MediaPipe WASM files are copied from node_modules into public/ by
// scripts/copy-mediapipe-wasm.mjs, so they are served from this site.
const WASM_BASE_PATH = `${import.meta.env.BASE_URL}mediapipe/wasm`;

// Skeleton drawing colors
const JOINT_COLORS = { good: '#10b981', moderate: '#f59e0b', poor: '#ef4444' };

// Min time between reps (ms)
const MIN_REP_DURATION = 600;
// Min time in down phase before counting (ms)
const MIN_DOWN_PHASE_DURATION = 200;
// Slow down warning threshold (ms between reps)
const SLOW_DOWN_THRESHOLD = 1500;
// Slow down audio throttle (ms)
const SLOW_DOWN_AUDIO_INTERVAL = 8000;

export default function ExerciseScreen({ state, dispatch, videoRef, canvasRef, poseLandmarkerRef, animFrameRef, repPhaseRef, lastCompensationTimeRef, frameScoresRef, formScoreRef, compensationAlertRef }) {
  const { selectedExercise, currentSet, currentRep, customSets, customReps, isMuted: sessionMuted, streak, settings } = state;
  // Voice is off if muted for this session OR turned off in Settings ("AI Voice Coach")
  const voiceOffInSettings = settings?.audioEnabled === false;
  const isMuted = sessionMuted || voiceOffInSettings;
  const [hasStarted, setHasStarted] = useState(false);
  // UI-only state: pausing stops detection (and so rep counting) without touching rep logic
  const [isPaused, setIsPaused] = useState(false);
  // Bumped by "Try again" on the camera error card to restart camera + model setup
  const [retryCount, setRetryCount] = useState(0);
  // Copies of the per-frame refs, refreshed a few times a second so the HUD is live
  const [liveScore, setLiveScore] = useState(0);
  const [liveAlert, setLiveAlert] = useState(null);
  const hasStartedRef = useRef(false);
  const [showSlowDown, setShowSlowDown] = useState(false);
  const compensationTimersRef = useRef({});
  const processFrameRef = useRef(null);
  const lastRepTimeRef = useRef(0);
  const downPhaseStartRef = useRef(0);
  const angleBufferRef = useRef([]);
  const lastSlowDownSpeechRef = useRef(0);
  const slowDownTimerRef = useRef(null);
  // Live rep count for speech. Updated the moment a rep is counted, so the
  // spoken "Rep N" never reads a stale value from an old closure.
  const repCountRef = useRef(currentRep);

  useEffect(() => {
    repCountRef.current = currentRep;
  }, [currentRep]);

  useEffect(() => {
    document.title = `${selectedExercise?.name || 'Workout'} · Set ${currentSet} · VIZO`;
  }, [selectedExercise, currentSet]);

  // Stop camera helper
  const stopCamera = useCallback(() => {
    if (animFrameRef.current) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }
    if (videoRef.current?.srcObject) {
      videoRef.current.srcObject.getTracks().forEach((t) => t.stop());
      videoRef.current.srcObject = null;
    }
  }, [animFrameRef, videoRef]);

  // Start camera + detection loop on mount
  useEffect(() => {
    let mounted = true;
    // Speech is switched off whenever a set ends or this screen unmounts.
    // Switch it back on for this set, or sets 2+ would be silent.
    enableSpeech();

    const startCamera = async () => {
      try {
        const [w, h] = (settings?.cameraResolution || '1280x720').split('x').map(Number);
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: settings?.cameraFacing || 'user',
            width: w || 1280,
            height: h || 720,
          },
        });
        // The screen may have closed while the permission prompt was open.
        // Stop the camera instead of leaving it running with nothing to show it.
        if (!mounted || !videoRef.current) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        videoRef.current.srcObject = stream;
        videoRef.current.onloadeddata = () => {
          if (canvasRef.current) {
            canvasRef.current.width = videoRef.current.videoWidth;
            canvasRef.current.height = videoRef.current.videoHeight;
          }
          startDetectionLoop();
        };
      } catch (err) {
        dispatch({ type: 'SET_CAMERA_ERROR', payload: err.message || 'Camera access denied' });
      }
    };

    const startDetectionLoop = () => {
      const detectPose = () => {
        // Screen closed: stop the loop instead of scheduling more frames
        if (!mounted) return;
        if (!videoRef.current || !canvasRef.current) {
          animFrameRef.current = requestAnimationFrame(detectPose);
          return;
        }
        const video = videoRef.current;
        if (video.readyState < 2) {
          animFrameRef.current = requestAnimationFrame(detectPose);
          return;
        }

        const canvas = canvasRef.current;
        const ctx = canvas.getContext('2d');

        // 1. Clear the canvas
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        // 2. Draw the Video Frame FIRST (mirrored)
        ctx.save();
        ctx.translate(canvas.width, 0);
        ctx.scale(-1, 1);
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        ctx.restore();

        // 3. Draw the Skeleton SECOND
        if (hasStartedRef.current && poseLandmarkerRef.current) {
          const startTimeMs = performance.now();
          const result = poseLandmarkerRef.current.detectForVideo(video, startTimeMs);
          if (result?.landmarks?.length > 0) {
            const landmarks = result.landmarks[0];
            drawSkeleton(landmarks, canvas, ctx);
            if (processFrameRef.current) processFrameRef.current(landmarks);
          }
        }

        animFrameRef.current = requestAnimationFrame(detectPose);
      };
      animFrameRef.current = requestAnimationFrame(detectPose);
    };

    const initAndStart = async () => {
      if (!poseLandmarkerRef.current) {
        try {
          const fileset = await FilesetResolver.forVisionTasks(WASM_BASE_PATH);
          const landmarker = await PoseLandmarker.createFromOptions(fileset, {
            baseOptions: {
              modelAssetPath: MODEL_URL,
              delegate: 'GPU',
            },
            runningMode: 'VIDEO',
            numPoses: 1,
          });
          // If another mount finished loading first, keep that one and free this copy
          if (poseLandmarkerRef.current) {
            landmarker.close();
          } else {
            poseLandmarkerRef.current = landmarker;
          }
        } catch (e) {
          console.error('MediaPipe init error:', e);
          dispatch({ type: 'SET_CAMERA_ERROR', payload: 'Failed to load pose detection model' });
          return;
        }
      }
      // Don't ask for the camera if the screen closed while the model loaded
      if (!mounted) return;
      await startCamera();
    };

    initAndStart();

    return () => {
      mounted = false;
      stopCamera();
      cancelAllSpeech();
    };
  }, [retryCount]);

  // Refresh the on-screen form score and alert ~5 times a second. The detection
  // loop writes them to refs every frame, which on its own never re-renders.
  useEffect(() => {
    if (!hasStarted || isPaused) return undefined;
    const id = setInterval(() => {
      setLiveScore(formScoreRef.current);
      const a = compensationAlertRef.current;
      setLiveAlert(a && Date.now() - a.time < 3000 ? a : null);
    }, 200);
    return () => clearInterval(id);
  }, [hasStarted, isPaused, formScoreRef, compensationAlertRef]);

  // Draw skeleton on canvas
  const drawSkeleton = useCallback((landmarks, canvas, ctx) => {
    ctx.save();
    ctx.translate(canvas.width, 0);
    ctx.scale(-1, 1);

    const w = canvas.width;
    const h = canvas.height;

    // Draw connections in emerald green
    ctx.strokeStyle = 'rgba(78, 222, 163, 0.6)';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    for (const [i, j] of LANDMARK_CONNECTIONS) {
      const a = landmarks[i];
      const b = landmarks[j];
      if (a && b && a.visibility > 0.5 && b.visibility > 0.5) {
        ctx.beginPath();
        ctx.moveTo(a.x * w, a.y * h);
        ctx.lineTo(b.x * w, b.y * h);
        ctx.stroke();
      }
    }

    // Draw joints
    const formScore = formScoreRef.current;
    const jointColor = formScore >= 80 ? JOINT_COLORS.good : formScore >= 60 ? JOINT_COLORS.moderate : JOINT_COLORS.poor;

    for (let i = 0; i < landmarks.length; i++) {
      const lm = landmarks[i];
      if (lm && lm.visibility > 0.5) {
        if ((i >= 11 && i <= 16) || (i >= 23 && i <= 28)) {
          ctx.beginPath();
          ctx.arc(lm.x * w, lm.y * h, 6, 0, Math.PI * 2);
          ctx.fillStyle = jointColor;
          ctx.shadowColor = jointColor;
          ctx.shadowBlur = 8;
          ctx.fill();
          ctx.shadowBlur = 0;
        }
      }
    }
    ctx.restore();
  }, []);

  // Process each frame: form score, rep counting, compensation
  const processFrame = useCallback((landmarks) => {
    if (!selectedExercise) return;

    // Form score
    const score = getFormScore(landmarks, selectedExercise);
    formScoreRef.current = score;
    frameScoresRef.current.push(score);
    if (frameScoresRef.current.length > 30) frameScoresRef.current.shift();

    // Angle smoothing
    const rawAngle = getPrimaryAngle(landmarks, selectedExercise);
    if (rawAngle !== null) {
      angleBufferRef.current.push(rawAngle);
      if (angleBufferRef.current.length > 5) angleBufferRef.current.shift();
      const smoothedAngle = smoothAngle(angleBufferRef.current);

      if (hasStarted) {
        countRep(smoothedAngle, score);
      }
    }

    // Compensation detection
    if (hasStarted) {
      detectCompensation(landmarks);
    }
  }, [selectedExercise, currentRep, currentSet, customReps, customSets, isMuted, hasStarted, dispatch]);

  useEffect(() => {
    processFrameRef.current = processFrame;
  }, [processFrame]);

  // Improved rep counting state machine
  const countRep = useCallback((angle, currentScore) => {
    const { phases } = selectedExercise;
    const phase = repPhaseRef.current;
    const HYSTERESIS = 4; // Reduced from 8 for better sensitivity
    const now = Date.now();

    if (phase === 'idle' || phase === 'up') {
      const threshold = phases.down.angle;
      const crossed = phases.down.direction === 'below'
        ? angle < threshold - HYSTERESIS
        : angle > threshold + HYSTERESIS;
      if (crossed) {
        repPhaseRef.current = 'down';
        downPhaseStartRef.current = now;
      }
    } else if (phase === 'down') {
      // Require minimum time in down phase
      const downDuration = now - downPhaseStartRef.current;
      if (downDuration < MIN_DOWN_PHASE_DURATION) return;

      const threshold = phases.up.angle;
      const crossed = phases.up.direction === 'below'
        ? angle < threshold - HYSTERESIS
        : angle > threshold + HYSTERESIS;
      if (crossed) {
        // Enforce minimum rep duration
        const timeSinceLastRep = now - lastRepTimeRef.current;
        if (lastRepTimeRef.current > 0 && timeSinceLastRep < MIN_REP_DURATION) {
          return; // Too fast, ignore
        }

        repPhaseRef.current = 'up';
        lastRepTimeRef.current = now;

        // Check if user is going too fast — slow down prompt
        if (lastRepTimeRef.current > 0 && timeSinceLastRep < SLOW_DOWN_THRESHOLD && timeSinceLastRep >= MIN_REP_DURATION) {
          setShowSlowDown(true);
          if (slowDownTimerRef.current) clearTimeout(slowDownTimerRef.current);
          slowDownTimerRef.current = setTimeout(() => setShowSlowDown(false), 3000);

          // Throttled audio
          if (now - lastSlowDownSpeechRef.current > SLOW_DOWN_AUDIO_INTERVAL) {
            lastSlowDownSpeechRef.current = now;
            speak('Slow down for better form', 1, isMuted,
              settings?.audioVolume || 0.8, settings?.audioSpeed || 1.0);
          }
        }

        // Count the rep
        const avgFrameScore = frameScoresRef.current.length > 0
          ? Math.round(frameScoresRef.current.reduce((a, b) => a + b, 0) / frameScoresRef.current.length)
          : currentScore;

        dispatch({ type: 'COUNT_REP', payload: { score: avgFrameScore } });
        frameScoresRef.current = [];
        angleBufferRef.current = [];

        // Read the live count from the ref, not from this callback's closure,
        // so the spoken number matches the on-screen number.
        const newRepCount = repCountRef.current + 1;
        repCountRef.current = newRepCount;
        speak(`Rep ${newRepCount} of ${customReps}`, 2, isMuted,
          settings?.audioVolume || 0.8, settings?.audioSpeed || 1.0);

        if (avgFrameScore >= 85) {
          playChime('success');
        }

        // Check if set is complete
        if (newRepCount >= customReps) {
          setTimeout(() => {
            speak(
              currentSet >= customSets
                ? 'Session complete! Great work!'
                : `Great set! Rest for ${settings?.restDuration || 30} seconds.`,
              2, isMuted, settings?.audioVolume || 0.8, settings?.audioSpeed || 1.0
            );
            dispatch({ type: 'COMPLETE_SET' });
            repPhaseRef.current = 'idle';
          }, 500);
        }
      }
    }
  }, [selectedExercise, currentRep, customReps, currentSet, customSets, isMuted, dispatch, settings]);

  // Compensation detection
  const detectCompensation = useCallback((landmarks) => {
    if (!selectedExercise?.compensationRules) return;
    const now = Date.now();

    for (const rule of selectedExercise.compensationRules) {
      if (rule.check(landmarks)) {
        if (!compensationTimersRef.current[rule.id]) {
          compensationTimersRef.current[rule.id] = now;
        } else if (now - compensationTimersRef.current[rule.id] > 500) {
          const lastTime = lastCompensationTimeRef.current[rule.id] || 0;
          if (now - lastTime > 5000) {
            lastCompensationTimeRef.current[rule.id] = now;
            compensationAlertRef.current = { message: rule.message, time: now };
            dispatch({ type: 'ADD_COMPENSATION', payload: { ruleId: rule.id, name: rule.name, message: rule.message } });
            speak(rule.message, 1, isMuted,
              settings?.audioVolume || 0.8, settings?.audioSpeed || 1.0);
            setTimeout(() => {
              if (compensationAlertRef.current?.time === now) {
                compensationAlertRef.current = null;
              }
            }, 3000);
          }
        }
      } else {
        compensationTimersRef.current[rule.id] = null;
      }
    }
  }, [selectedExercise, isMuted, dispatch, settings]);

  const handleEndSession = () => {
    stopCamera();
    cancelAllSpeech();
    dispatch({ type: 'END_SESSION' });
  };

  const handleBackToHome = () => {
    stopCamera();
    cancelAllSpeech();
    dispatch({ type: 'RESET' });
  };

  const handleStart = () => {
    hasStartedRef.current = true;
    setHasStarted(true);
    setIsPaused(false);
  };

  // Pause stops pose detection, so no frames reach the rep counter. Resume turns it back on.
  const handlePause = () => {
    hasStartedRef.current = false;
    setIsPaused(true);
    setLiveAlert(null);
  };

  const handleRetryCamera = () => {
    dispatch({ type: 'SET_CAMERA_ERROR', payload: null });
    setRetryCount((n) => n + 1);
  };

  // HUD tiers match the skeleton joint colours drawn on the video (80 / 60)
  const scoreTier = getTier(liveScore, { good: 80, ok: 60 });
  const tierColor = { good: 'var(--gb-good)', ok: 'var(--gb-ok)', poor: 'var(--gb-poor)' }[scoreTier.key];
  // A score of 0 means no body has been scored yet, not bad form
  const noScoreYet = liveScore <= 0;
  const tierText = noScoreYet ? 'Waiting for you' : { good: 'Good form', ok: 'Adjust your form', poor: 'Needs correction' }[scoreTier.key];
  const isModelError = /model|pose/i.test(state.cameraError || '');

  return (
    <div className="hud">
      <video ref={videoRef} className="hud-video" autoPlay playsInline muted aria-hidden="true" />
      <canvas
        ref={canvasRef}
        className="hud-canvas"
        role="img"
        aria-label={`Camera view for ${selectedExercise?.name || 'your exercise'}, with your tracked pose drawn on top`}
      />

      {/* Screen reader announcements: rep count (polite) */}
      <div className="visually-hidden" aria-live="polite" aria-atomic="true">
        {hasStarted && currentRep > 0 ? `Rep ${currentRep} of ${customReps}` : ''}
      </div>

      {/* Top bar: leave, what you're doing, voice */}
      <header className="hud-top hud-scrim">
        <button type="button" className="btn btn-secondary" onClick={handleBackToHome} aria-label="Leave workout and go home">
          <ArrowLeft size={18} aria-hidden="true" />
          <span className="btn-label">Home</span>
        </button>
        <div className="hud-title">
          <strong>{selectedExercise?.name}</strong>
          <span>
            Set {currentSet} of {customSets}
            {streak > 3 && <> <span aria-hidden="true">🔥</span> {streak} good reps in a row</>}
          </span>
        </div>
        {voiceOffInSettings ? (
          <span className="tiny text-dim" style={{ display: 'flex', alignItems: 'center', gap: '0.375rem' }}>
            <VolumeX size={18} aria-hidden="true" /> Voice off in Settings
          </span>
        ) : (
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => dispatch({ type: 'TOGGLE_MUTE' })}
            aria-pressed={sessionMuted}
            aria-label={sessionMuted ? 'Voice coach muted. Turn voice on' : 'Voice coach on. Mute voice'}
          >
            {sessionMuted ? <VolumeX size={18} aria-hidden="true" /> : <Volume2 size={18} aria-hidden="true" />}
            <span className="btn-label">{sessionMuted ? 'Voice off' : 'Voice on'}</span>
          </button>
        )}
      </header>

      {/* Alerts sit at the top, so the body in the middle of the video stays visible */}
      <div className="hud-alerts">
        {!hasStarted && !state.cameraError && (
          <div className="hud-alert" role="status" style={{ borderColor: 'var(--gb-outline)' }}>
            <Camera size={22} aria-hidden="true" style={{ color: 'var(--gb-primary)' }} />
            <span>
              Step back until your whole body is in view, then press Start.
              <small>Reps are counted only after you press Start.</small>
            </span>
          </div>
        )}
        {liveAlert && (
          <div className="hud-alert" role="alert">
            <AlertTriangle size={22} aria-hidden="true" />
            <span>{liveAlert.message}</span>
          </div>
        )}
        {showSlowDown && (
          <div className="hud-alert hud-alert-ok" role="status">
            <Timer size={22} aria-hidden="true" />
            <span>
              Slow down
              <small>Control the movement for better form</small>
            </span>
          </div>
        )}
      </div>

      {/* Bottom dock: reps (the big number), live form score, actions */}
      <section className="hud-dock hud-scrim" aria-label="Workout controls">
        <div className="hud-reps">
          <div>
            <span className="hud-rep-count" aria-hidden="true">{currentRep}</span>
            <span className="hud-rep-of" aria-hidden="true"> / {customReps}</span>
            <span className="hud-rep-label">reps this set</span>
          </div>
        </div>

        <div className="hud-score">
          <div className="hud-score-head">
            <span className="small text-dim">Form score</span>
            {isPaused ? (
              <span className="hud-paused-badge"><Pause size={14} aria-hidden="true" />Paused</span>
            ) : hasStarted && noScoreYet ? (
              <span className="small text-dim">Waiting for you</span>
            ) : hasStarted ? (
              <span className={`tier tier-${scoreTier.key}`}>
                <span aria-hidden="true">{scoreTier.symbol}</span>{tierText}
              </span>
            ) : null}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <span className="hud-score-value">{hasStarted && !noScoreYet ? `${liveScore}%` : '–'}</span>
            <div
              className="meter"
              style={{ flex: 1 }}
              role="meter"
              aria-label="Form score"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={hasStarted ? liveScore : 0}
              aria-valuetext={hasStarted ? `${liveScore}%, ${tierText}` : 'Not started'}
            >
              <span style={{ width: `${hasStarted ? liveScore : 0}%`, background: tierColor }} />
            </div>
          </div>
        </div>

        <div className="hud-actions">
          {!hasStarted ? (
            <button type="button" className="btn btn-primary btn-lg" onClick={handleStart}>
              <Play size={20} fill="currentColor" aria-hidden="true" />
              Start
            </button>
          ) : (
            <>
              {isPaused ? (
                <button type="button" className="btn btn-primary btn-lg" onClick={handleStart}>
                  <Play size={20} fill="currentColor" aria-hidden="true" />
                  Resume
                </button>
              ) : (
                <button type="button" className="btn btn-secondary btn-lg" onClick={handlePause}>
                  <Pause size={20} aria-hidden="true" />
                  Pause
                </button>
              )}
              <button type="button" className="btn btn-danger btn-lg" onClick={handleEndSession}>
                <Square size={18} aria-hidden="true" />
                End workout
              </button>
            </>
          )}
        </div>

        <p className="hud-note" role="note">
          VIZO is not medical advice. Check with your physiotherapist or doctor before starting any exercise programme.
        </p>
      </section>

      {/* Camera or model error: always offers a way out */}
      {state.cameraError && (
        <div className="hud-overlay" role="alertdialog" aria-modal="true" aria-labelledby="hud-error-title" aria-describedby="hud-error-desc">
          <div className="card">
            <AlertTriangle size={36} aria-hidden="true" style={{ color: 'var(--gb-ok)' }} />
            <h2 id="hud-error-title" className="h2">{isModelError ? "Pose tracking didn't load" : 'Camera not available'}</h2>
            <div id="hud-error-desc" className="text-dim" style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              <p>
                {isModelError
                  ? 'VIZO needs to download its pose model to count reps. Check your internet connection, then try again.'
                  : "VIZO needs your camera to count reps. Allow camera access for this site in your browser's settings, then try again."}
              </p>
              <p className="small text-muted">Browser message: {state.cameraError}</p>
            </div>
            <div className="card-actions">
              <button type="button" className="btn btn-primary" onClick={handleRetryCamera} autoFocus>
                <RotateCcw size={18} aria-hidden="true" />
                Try again
              </button>
              <button type="button" className="btn btn-secondary" onClick={handleBackToHome}>
                <ArrowLeft size={18} aria-hidden="true" />
                Back to home
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
