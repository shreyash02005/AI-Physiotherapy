# Changelog

All changes are on the `fix-and-redesign` branch. Nothing has been committed.

Untouched in every phase: pose-detection math, the rep-counting state machine, the exercise thresholds in `src/constants.js`, how data is stored (plain text in browser storage), and the reducer's actions and state shape.

---

## Phase 1: bug fixes and security

| Change | Why | Files |
|---|---|---|
| Spoken rep count now uses a live counter (`repCountRef`) | The voice could say the wrong rep number because it read an old value | `src/ExerciseScreen.jsx` |
| Speech is unlocked again each time the exercise screen opens | The voice went silent after set 1 | `src/ExerciseScreen.jsx`, `src/utils.js` |
| 10-second watchdog on each spoken phrase; a safer queue | One stuck phrase could block all later speech | `src/utils.js` |
| One shared audio context for the chime, reopened if closed | Each chime created a new context, and browsers cap how many you can have | `src/utils.js` |
| Camera is shut off if the screen closes while it is still starting | The camera light could stay on after leaving | `src/ExerciseScreen.jsx` |
| An old pose model is closed before a new one loads | Memory leak in development mode | `src/ExerciseScreen.jsx` |
| Removed an invalid `activeScale` style; press effect moved to CSS | It did nothing and caused a React warning | `src/ExerciseScreen.jsx`, `src/index.css` |
| MediaPipe WASM files served from this site, not a CDN; version pinned to exactly `0.10.14` | The code ran unchecked from a third-party CDN | `package.json`, `package-lock.json`, `scripts/copy-mediapipe-wasm.mjs`, `src/constants.js`, `.gitignore` |
| Content-Security-Policy added to the production build | Limits where scripts and data can load from | `vite.config.js` |
| Storage keys renamed `gb_*` → `vizo_*`, with a one-time move of existing data | Old name from an earlier project; nothing is lost | `src/constants.js`, `src/reducer.js` |
| Saved default sets and reps now apply after a reload and after a workout | They reset to 12 × 3 every time | `src/constants.js`, `src/reducer.js` |
| High contrast and Larger text settings now do something | They were saved but never applied | `src/App.jsx`, `src/index.css` |
| "Not medical advice" notice on Home and the exercise screen; README claims toned down | The README said "medical-grade precision" with no evidence | `src/DashboardTab.jsx`, `src/ExerciseScreen.jsx`, `README.md` |
| `dist/` removed from git (local folder kept) | Built files don't belong in the repo | git index |
| `patch.cjs` deleted (nothing used it) | Leftover one-off script | `patch.cjs` |

---

## Phase 3: redesign

### Shared foundations
| Change | Why | Files |
|---|---|---|
| New design tokens: muted text `#9fada3`, input borders `#6b7f74`, tier colours, radii by size | The old muted text and borders failed WCAG AA contrast | `src/index.css` |
| Visible `:focus-visible` ring on every control; removed every `outline: none` | Keyboard users couldn't see where they were | `src/index.css` |
| All animation and transition turned off under `prefers-reduced-motion` | Required; confetti is hidden too | `src/index.css` |
| Responsive grids (2 → 4 stat columns; cards auto-fit from 280px) | Pages were 850px wide on a 375px phone | `src/index.css` |
| Score tiers always shown as colour **plus a word plus a symbol** (✓ Good, ~ OK, ! Needs work), with a legend | Grade was shown by colour alone | `src/ui.jsx`, `src/index.css` |
| New shared pieces: `Switch`, `NumberField`, `TierBadge`, `RepChips`, `ExerciseCard` | One accessible version of each, used on every screen | `src/ui.jsx` (new) |
| Removed shimmer, glows, ALL-CAPS labels and decorative extras | Visual noise; harder to read | `src/index.css`, all screens |

### a. Exercise screen
| Change | Why | Files |
|---|---|---|
| Thin top bar plus a bottom dock; the middle of the video stays clear | Panels covered the body on phones | `src/ExerciseScreen.jsx`, `src/index.css` |
| Large rep counter (56–96px) you can read from across the room | The main number was small | same |
| **Pause / Resume** and **End workout** buttons | No way to pause; required | same |
| Form score and alerts now update live (5 times a second) | They were read once per render and froze (audit H5) | `src/ExerciseScreen.jsx` |
| Shows "Waiting for you" instead of "0% Needs correction" before a body is scored | 0% looked like bad form | `src/ExerciseScreen.jsx` |
| Alerts moved to a banner at the top, with `role="alert"`; rep count announced to screen readers | Alerts covered the video; nothing was announced | same |
| Camera error card has **Try again** and **Back to home**; plain-language reasons | The error covered the only way out (audit H4) | same |
| Voice toggle respects "Voice coach: off" in Settings | That setting was never read (audit H6) | same |
| Portrait: video letterboxed (`contain`) so the whole body shows. Landscape phones: controls move to a side column | Video was cropped; controls overflowed | `src/index.css` |
| Page title shows exercise and set | Title never changed | `src/ExerciseScreen.jsx` |

### b. Home and exercise library
| Change | Why | Files |
|---|---|---|
| Bottom tab bar on phones; top tabs on wider screens; `aria-current`; skip link; focus moves to the new page | Nav overflowed at 375px (audit H2) | `src/Layout.jsx`, `src/index.css` |
| One **Start** button per card, with description and "3 sets × 12 reps" | Whole card was a clickable `div` | `src/ui.jsx`, `src/DashboardTab.jsx`, `src/ExercisesTab.jsx` |
| Home: "Start [last exercise] again", honest stat labels ("Total reps", "1 day") | "Exercises Completed" showed reps; "1 Days" | `src/DashboardTab.jsx` |
| Labelled search with an empty state and a "Clear search" button | Search had no label | `src/ExercisesTab.jsx` |
| Sets/reps panel uses the new number fields with inline errors | No validation | `src/ExercisesTab.jsx` |

### c. Rest, summary and history
| Change | Why | Files |
|---|---|---|
| Rest: **Pause timer**, **Start set N now**, **End workout** (asks first); "Get ready" at 3s; announced at 10s and 3s | No control over rest (audit M8) | `src/RestScreen.jsx` |
| Summary: score with tier word, rep-by-rep chart with a written trend, a per-set table, a form-alert list | Copy overstated results; chart had no text version | `src/SummaryScreen.jsx` |
| One **Save and finish** button, with a note that this is what saves to History | Saving only on that button was unclear (audit H9) | `src/SummaryScreen.jsx` |
| Charts show Good (85%) and OK (70%) lines and are hidden from screen readers in favour of the written trend | Charts were the only way to read the trend | `src/SummaryScreen.jsx`, `src/HistoryTab.jsx` |
| History: expandable workouts use real buttons with `aria-expanded`; each set shows per-rep chips | Rows weren't keyboard-accessible; C and D grades looked the same | `src/HistoryTab.jsx` |

### d. Settings
| Change | Why | Files |
|---|---|---|
| Grouped into Profile, Workout defaults, Voice coach, Camera, Display, Your data | One long list | `src/SettingsTab.jsx` |
| Number fields with − / + buttons and inline errors (reps 3–30, sets 1–10, rest 10–120) | Required | `src/SettingsTab.jsx`, `src/ui.jsx` |
| Save is disabled until something changes and every field is valid; a sticky bar says "unsaved changes" or "Fix 1 field" and offers **Discard** | Unsaved changes were lost silently (audit M10) | `src/SettingsTab.jsx`, `src/index.css` |
| Switches use `role="switch"` with label and description; camera choice is a radio group; sliders read out "80 percent" | Toggles had no name or state (audit H7) | same |
| **Reset settings** now asks first; **Delete history** disabled when empty | Reset ran with no warning | `src/SettingsTab.jsx` |

### Build and size
- CSS went from 22 kB to 31 kB (6.8 kB gzipped). JS went from 821 kB to 797 kB.
- The "chunk over 500 kB" warning is unchanged. That's audit L1, not addressed.
