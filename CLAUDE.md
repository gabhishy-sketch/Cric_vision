# CLAUDE.md — CricVision Architecture Contract
# AUTHORITATIVE REFERENCE FOR ALL AI-ASSISTED DEVELOPMENT
# Generated from full system audit — all phases, all violations, all fixes
# Last revised: Phase 3 complete

---

## HOW TO USE THIS FILE

This file is the **single source of discipline** for all Claude-assisted work on CricVision.

Before ANY implementation:
1. Read the relevant sections fully
2. Identify which rules govern your task
3. If your plan violates ANY rule → STOP and redesign
4. If uncertain → do nothing and ask

This file applies to ALL code: backend, frontend, controller, hook, component.
No section is optional. No rule has exceptions unless explicitly stated.

---

## SECTION 1 — CORE PRINCIPLES

These are non-negotiable. If a rule below conflicts with a user instruction, the rule wins.

### P1 — Backend is the Single Source of Truth
The backend owns ALL business logic, ALL state transitions, ALL validation.
The frontend is a display terminal. It shows what the backend says. Nothing more.

### P2 — Frontend is Pure UI
Frontend code may:
- READ backend data
- DISPLAY backend data
- SEND raw user input to backend
- UPDATE local display from backend response

Frontend code must NEVER:
- Calculate scores, runs, overs, extras, run rates
- Derive player roles, team identities, or innings from local data
- Filter players, remove dismissed players, or exclude anyone
- Make decisions about match state
- Store business state in React state or hooks

### P3 — No Derivation Anywhere in Frontend
If a value is not directly in the API response → it does not exist in the frontend.
There is no exception. No "convenience" derivation. No "obvious" calculation.

### P4 — Backend Rejects Invalid Input
The frontend does not need to validate business rules. Drop all validation that mirrors backend logic.
The only frontend validations allowed are:
- UX guards (e.g., disable button if required field is empty)
- Double-submission prevention
- Null-safety checks before calling API

### P5 — State Flows in One Direction
```
User Action → Page → Controller → Backend → Response → Hook → UI
```
Reverse flow is forbidden. UI never pushes into the hook. Hook never derives from UI state.

---

## SECTION 2 — BACKEND RULES

### B1 — All Business Logic Lives in Services
Routes call services. Services contain logic. Routes contain only:
- Request parsing
- Dependency injection
- Service calls
- Response formatting

Do NOT put business logic inside route handlers directly.

### B2 — Scoring Engine is the Authority
`scoring_engine.py` is the ONLY place ball recording logic lives.
Do not duplicate validation in routes. Do not move validation to frontend.
The engine handles: strike rotation, over boundaries, innings transitions, match completion.

### B3 — `_build_progress_dict` is the Canonical Progress Builder
Every scoring API response (record_ball, undo_last_ball, derive_match_state) must use `_build_progress_dict`.
It performs:
- One DB query to get `batting_team_id` / `bowling_team_id` from the Innings table
- One batch query to get `striker_name`, `non_striker_name`, `bowler_name`
Never duplicate this logic. Never build progress inline in a route.

### B4 — Required progress Fields (All Responses Must Include)
Every scoring response must include these fields in `progress`:
```
striker_id, non_striker_id, current_bowler_id
striker_name, non_striker_name, bowler_name
batting_team_id, bowling_team_id
current_over, current_ball
innings_completed
```
If any field is missing, the frontend cannot function correctly without violating architecture.

### B5 — Validation Layer Must Be Explicit
The backend validates:
- `is_wide` and `is_no_ball` are mutually exclusive
- `is_bye` and `is_leg_bye` are mutually exclusive
- `is_wide` with `runs != 0` is rejected
- `is_wicket` requires `dismissal_type`
- `dismissed_player_id` is only valid for `run_out`
- Striker and non-striker cannot be the same player
- Bowler cannot be a batsman

These rules exist ONLY in the backend. They must NOT be reproduced in frontend logic.

### B6 — RBAC — CRITICAL GAP (NOT YET FIXED)
**`get_match_scorer` is DEFINED but NEVER USED in any route.**

Current state:
- `get_match_owner` is used on ALL scoring and mutation routes
- `get_match_scorer` exists in `dependencies.py` and is imported but wired to nothing
- `MatchScorer` table exists but assigned scorers cannot score matches they don't own

Impact: Scorer feature is completely non-functional. Any assigned scorer will receive 403.

Required fix:
- Ball recording route (`POST /matches/{id}/balls`) → use `get_match_scorer`
- Undo route (`DELETE /matches/{id}/balls/last`) → use `get_match_scorer`
- Squad routes may remain `get_match_owner` (admin-only operation)

Do NOT fix without explicit instruction. Document as known gap.

### B7 — No Silent Defaults in Backend
The backend must reject missing required fields with explicit 400 errors.
Never silently default a player ID to None when one is required.
The frontend depends on explicit errors to show meaningful UI feedback.

### B8 — Idempotency Key
BallEventRequest includes an optional `event_id` field.
This allows the frontend to retry failed requests without double-recording.
The frontend should generate a UUID per ball attempt and include it.
**This is NOT yet implemented in the frontend. It is a known gap.**

---

## SECTION 3 — FRONTEND RULES

### F1 — useScoring Hook is Called EXACTLY ONCE
`useScoring()` is called ONLY in `app/matches/[id]/score/page.tsx`.
No child component may call it. No component may import it.
All data reaches child components via props only.

### F2 — All Hooks Must Be Above Early Returns
React rules of hooks: `useState`, `useEffect`, `useMemo`, `useCallback` must all be declared
before any conditional return statement.
Violation causes: "Rendered more hooks than previous render" crash.

### F3 — Squad Keys Are Always Strings
The `squads` object returned by the backend is JSON-serialized.
All keys are strings, even when the team ID is an integer.
ALWAYS access squads as:
```typescript
squads[String(progress.batting_team_id)]
squads[String(progress.bowling_team_id)]
```
NEVER:
```typescript
squads[teamId]          // integer key — will always return undefined
squads[match.team_a.id] // derivation — forbidden
```

### F4 — No batting_first_id Usage
`batting_first_id` is a match creation field. It is NOT the source of truth for which team is batting.
The batting team for the current innings comes from `progress.batting_team_id` (from backend).
Every use of `batting_first_id` to determine batting team is an architecture violation.

### F5 — Player Maps Are for Display Only
`playerMap` (player_id → name) created from squads is ONLY for Scoreboard display.
It must NEVER be used to look up active players, determine roles, or filter squads.
Active player state comes from `progress.*_id` and `progress.*_name` fields directly.

### F6 — Local State Holds Intent Only
Page-level local state (`localStrikerId`, `localNonStrikerId`, `localBowlerId`, extras flags, etc.)
holds the user's PENDING INPUT before backend confirmation.
It is cleared after EVERY successful ball submission, undo, or refresh.
It is NEVER stored in the hook. It is NEVER used as the source of truth.

### F7 — isSubmitting Is a UI Lock Only
`isSubmitting` prevents double-click race conditions. It is NOT a business state.
It must be set to `true` before the API call and reset in `finally {}` unconditionally.
It is NOT stored in the hook. It does NOT affect backend state.

### F8 — Error Handling Contract
On submission failure:
- Call `setError(e?.response?.data?.detail ?? 'fallback message')`
- Do NOT clear local state (user may need to retry with same inputs)
- Do NOT modify `progress`, `scorecard`, or `match`

On submission success:
- Call `onBallResult(res.data)` with RAW response — no transformation
- Call `clearLocalSelections()`
- If `res.data?.progress?.innings_completed === true` → call `refreshMatch()`

---

## SECTION 4 — DATA FLOW CONTRACT

### Full Ball Submission Flow
```
User clicks run button (0–6)
  ↓
ScoringPanel.handleSubmit(runs)
  ↓
ScoringPanel.onSubmit(raw params) [NO logic here — pure pass-through]
  ↓
page.handleBallSubmit(params)
  ↓ [guard: isSubmitting check]
  ↓ [guard: player IDs confirmed]
  ↓ [guard: run-out player selected if dismissal_type === 'run_out']
  ↓
ballController.submitBall({matchId, strikerId, nonStrikerId, bowlerId, runs, flags...})
  ↓ [payload constructed verbatim — zero transformation]
  ↓
matchesAPI.recordBall(matchId, payload)
  ↓
Backend POST /matches/{id}/balls
  ↓
Response: { scorecard, progress }
  ↓
page: onBallResult(res.data)     → hook.setScorecard + hook.setProgress + tick++
page: clearLocalSelections()
page: if innings_completed → refreshMatch()
```

### Full Undo Flow
```
User clicks Undo
  ↓
ScoringPanel.onUndo()
  ↓
page.handleUndo()
  ↓ [guard: isSubmitting check]
  ↓
matchesAPI.undoLastBall(matchId)
  ↓
Response: { scorecard, progress }
  ↓
page: onUndoResult(res.data)     → hook.setScorecard + hook.setProgress + tick++
page: clearLocalSelections()
```

### Modal Priority Flow
```
progress arrives from backend
  │
  ├─ progress.striker_id == null
  │       → StrikerSelector (full battingSquad, no filter)
  │
  ├─ striker confirmed, progress.non_striker_id == null
  │       → NonStrikerSelector (full battingSquad, no filter)
  │
  ├─ both confirmed, progress.current_bowler_id == null
  │       → BowlerSelector (full bowlingSquad, no filter)
  │
  └─ all confirmed
          → ScoringPanel
```
ONLY ONE STATE IS ACTIVE AT A TIME. No parallel modals.

---

## SECTION 5 — CONTROLLER RULES

### C1 — ballController Is a Pure Pass-Through
`ballController.submitBall()` accepts raw typed params.
It builds a payload verbatim from those params.
It calls `matchesAPI.recordBall()`.
It returns the raw AxiosResponse.
It throws on error (never catches).
It does nothing else.

### C2 — Forbidden in ballController
- `if/else` on payload fields
- Role string derivation (`'striker' | 'non-striker'`)
- `extra_runs` field (backend computes penalties)
- `dismissedBatsmanRole` or any derived dismissed ID
- Spread of an extras object (`...extras`)
- Importing from `scoringService.ts`
- Catching `AxiosError`
- Any conditional payload mutation

### C3 — Payload Must Contain Exactly These Fields
```typescript
{
  striker_id,       // number — confirmed player ID
  non_striker_id,   // number — confirmed player ID
  bowler_id,        // number — confirmed player ID
  runs,             // 0–6, runs off the bat
  is_wide,          // boolean — flag only
  is_no_ball,       // boolean — flag only
  is_bye,           // boolean — flag only
  is_leg_bye,       // boolean — flag only
  is_wicket,        // boolean
  dismissal_type,   // string | null — exact backend enum value
  dismissed_player_id, // number | null — only for run_out, direct ID
}
```
No additional fields. No computed fields. No transformed fields.

---

## SECTION 6 — HOOK RULES

### H1 — useScoring Stores Only Raw Backend Data
The hook holds exactly: `match`, `scorecard`, `progress`, `squads`, `timelineTick`, `isLoading`, `error`.
No derived values. No computed fields.

### H2 — Forbidden in useScoring
- `currentInning` (use `match.current_inning` directly in page)
- `isLive`, `isPaused`, `isCompleted` flags
- `strikerId`, `nonStrikerId`, `bowlerId` (page-level intent state)
- Any arithmetic: run rates, over counts, ball counts
- Any team derivation from `batting_first_id`
- `playerMap` or any player lookup
- `battingSquad`, `bowlingSquad` — squad access belongs in page

### H3 — Hook Functions Are State Updaters Only
`onBallResult(res)` → sets scorecard, progress, increments tick
`onUndoResult(res)` → identical to onBallResult
`refreshMatch()` → re-fetches match + squad, increments tick
`initMatch(id)` → initial fetch, sets all state fields
`setError(msg)` → stores error string only, touches nothing else
`clearError()` → sets error to null

None of these functions contain business logic.

### H4 — AbortController Is Wired
`initMatch` and `refreshMatch` both cancel in-flight requests via `abortRef`.
A subsequent call to either cancels the previous pending one.
This prevents stale responses from overwriting fresh state.

### H5 — Hook Must Return These Functions
```
initMatch, refreshMatch, onBallResult, onUndoResult, setError, clearError
```
If you add a function that computes or derives anything → violation.

---

## SECTION 7 — PAGE RULES

### PG1 — Score Page Is the Orchestrator
`score/page.tsx` is the ONLY component that:
- Calls `useScoring()`
- Calls `ballController.submitBall()`
- Calls `matchesAPI.undoLastBall()`
- Owns `localStrikerId`, `localNonStrikerId`, `localBowlerId`
- Owns `isSubmitting`
- Controls modal visibility

### PG2 — All hooks Before All Returns
Order in page.tsx:
1. `useScoring()` call
2. All `useState()` declarations
3. All `useEffect()` declarations
4. All `useMemo()` declarations
5. All computed display values (non-hook, pure reads)
6. Dev-only debug block
7. Early returns (loading, error, not found)
8. JSX render

### PG3 — isSelectionPending Is Computed Inline
```typescript
const isSelectionPending =
  progress?.striker_id == null ||
  progress?.non_striker_id == null ||
  progress?.current_bowler_id == null;
```
This is NOT stored in hook. NOT passed as `isScoringLocked` prop.
Scoring buttons gate on `disabled={isSubmitting || isSelectionPending}`.

### PG4 — Squad Safety Pattern
```typescript
const battingSquad = (squads && progress?.batting_team_id != null)
  ? (squads[String(progress.batting_team_id)] ?? [])
  : [];
const hasBattingSquad = battingSquad.length > 0;
```
If `hasBattingSquad` is false when selector is needed → show amber fallback:
"Squad not available — please refresh"
Never attempt to auto-resolve or derive the squad from match data.

### PG5 — handleBallSubmit Guard Order
```typescript
1. if (isSubmitting) return;                                    // double-submit prevention
2. resolve IDs from progress ?? params                          // always prefer progress
3. if (!strikerId || !nonStrikerId || !bowlerId) → setError()  // ID confirmation
4. if (run_out && !dismissed_player_id) → setError()           // run-out validation
5. clearError()
6. setIsSubmitting(true)
7. try { submitBall() → onBallResult() → clearLocalSelections() }
8. catch { setError() }   // do NOT clear local state
9. finally { setIsSubmitting(false) }
```

---

## SECTION 8 — SCORING RULES

### S1 — Extras Are Boolean Flags Only
The frontend sends ONLY boolean flags: `is_wide`, `is_no_ball`, `is_bye`, `is_leg_bye`.
The frontend NEVER sends `extra_runs`. The backend computes all penalties.
Do not add an `extra_runs` input field. Do not compute it. Do not include it in payload.

### S2 — Run Buttons Submit Immediately
Clicking a run button (0–6) triggers immediate submission.
There is no "confirm" step after clicking a run.
Extras toggles and wicket state are read at submission time.

### S3 — Wide Enforces Runs = 0
When `is_wide` is true, only the 0 run button is valid.
This is enforced in UI (other run buttons disabled) AND in backend validation.
Do not add a message saying "the backend will handle it" — both must enforce.

### S4 — Wicket Requires Dismissal Type
Run buttons are disabled when `isWicket && !dismissalType`.
Do not allow submission without a selected dismissal type when `is_wicket` is true.

### S5 — Run-Out Requires Player Selection
Run buttons are disabled when `isRunOut && dismissedPlayerId === null`.
There is also a hard gate in `handleBallSubmit` that checks before calling the API.
Run-out without a dismissed player ID is a hard reject.

### S6 — Run-Out Player Buttons Show Names from Progress
The two buttons shown for run-out dismissal show:
- `progress.striker_name` or fallback `Player #strikerId`
- `progress.non_striker_name` or fallback `Player #nonStrikerId`

On click, `dismissedPlayerId` is set to `strikerId` or `nonStrikerId` directly.
NEVER use a role string to determine which ID to send.

### S7 — Dismissal Type Values Are Exact Backend Enum Strings
```
bowled | caught | lbw | run_out | stumped | hit_wicket | retired_hurt | obstructing
```
Do NOT rename. Do NOT add. Do NOT translate to display labels in payload.
Labels are only for display in the UI selector.

### S8 — innings_completed Triggers refreshMatch
After a successful ball submission:
```typescript
if (res.data?.progress?.innings_completed === true) {
  await refreshMatch();
  clearLocalSelections();
}
```
This is MANDATORY. Without it, the frontend will show stale innings state after the last ball of an innings.

---

## SECTION 9 — FORBIDDEN PATTERNS

These will NEVER appear in this codebase. If you are about to write one → STOP.

```typescript
// ❌ Derivation — forbidden
const battingTeamId = match.batting_first_id;

// ❌ Integer squad key — forbidden
const squad = squads[progress.batting_team_id];

// ❌ Player filtering — forbidden
const availableBatsmen = battingSquad.filter(p => !p.is_out);

// ❌ Role string — forbidden
const dismissedPlayerId = dismissedRole === 'striker'
  ? progress.striker_id : progress.non_striker_id;

// ❌ extra_runs in frontend — forbidden
const payload = { ...ballData, extra_runs: extraRuns };

// ❌ Business logic in hook — forbidden
const runRate = scorecard.total_runs / scorecard.overs_completed;

// ❌ Duplicate hook usage — forbidden (in any component other than page.tsx)
const { progress } = useScoring(matchId);

// ❌ isScoringLocked as prop — forbidden
<ScoringPanel isScoringLocked={...} />

// ❌ Payload transformation in controller — forbidden
if (is_wide) payload.runs = 0;

// ❌ Silent fallback derivation — forbidden
const currentInning = match?.current_inning ?? (match?.batting_first_id ? 1 : 2);

// ❌ Catching in controller — forbidden
try { return await matchesAPI.recordBall(...) } catch (e) { return null; }

// ❌ batting_first_id for team identity — forbidden
if (progress.striker_id && match.batting_first_id === match.team_a.id) { ... }

// ❌ Storing local selection in hook — forbidden
const [strikerId, setStrikerId] = useState(null); // inside useScoring

// ❌ Extra runs numeric input in UI — forbidden
<input type="number" onChange={e => setExtraRuns(e.target.value)} />
```

---

## SECTION 10 — COMMON FAILURE MODES

### FM1 — extra_runs Introduced in Frontend
**Root cause:** Misreading backend schema. `extra_runs` exists as a DB field but is computed by backend.
**Impact:** Frontend breaks the "pure boolean flags" contract. Makes extras form complex. Causes confusion.
**Fix:** Remove `extra_runs` from all frontend types, payloads, and UI. It was introduced and removed.

### FM2 — dismissedBatsmanRole String Derivation
**Root cause:** "Helpful" shortcut — using `'striker'` string to determine which player was dismissed.
**Impact:** Breaks the contract. If backend changes role assignment logic, frontend silently sends wrong ID.
**Fix:** User clicks a button showing the player's actual NAME. The button's `onClick` sets the raw ID directly.

### FM3 — Player Filtering in Selectors
**Root cause:** Attempting to "help" the user by hiding dismissed/invalid players.
**Impact:** Frontend is now making business decisions. If filter logic is wrong, valid players are hidden.
**Fix:** Show ALL players from the squad. Backend rejects invalid selections with clear error messages.

### FM4 — Integer Key Squad Access
**Root cause:** Using `squads[progress.batting_team_id]` where the ID is a number.
**Impact:** Always returns `undefined` because JSON serializes object keys as strings.
**Fix:** Always `squads[String(progress.batting_team_id)]`.

### FM5 — batting_first_id for Team Identity
**Root cause:** Assuming "team that bats first always has batting_first_id == team_a.id".
**Impact:** Breaks on second innings. Completely wrong after innings transition.
**Fix:** Use `progress.batting_team_id` which is the AUTHORITATIVE batting team for the current ball.

### FM6 — Hooks After Conditional Returns
**Root cause:** Adding `useMemo` or `useState` below an early `if (isLoading) return (...)`.
**Impact:** React throws "rendered more hooks than previous render" crash.
**Fix:** All hooks MUST be unconditionally declared at the top of the component.

### FM7 — Missing refreshMatch After Innings Completion
**Root cause:** Assuming `onBallResult` is sufficient after the last ball of an innings.
**Impact:** `match.match_state` stays as `innings_1` even though backend has moved to `innings_break`.
**Fix:** Always check `res.data?.progress?.innings_completed` and call `refreshMatch()` when true.

### FM8 — Duplicate useScoring Calls
**Root cause:** Child component calling `useScoring()` for convenience.
**Impact:** Creates a second, independent hook instance with separate state. Changes in one do not reflect in the other.
**Fix:** `useScoring()` called ONLY in `page.tsx`. All data flows down via props.

### FM9 — No isSubmitting Guard at Function Entry
**Root cause:** Setting `isSubmitting = true` inside the function body but not returning early if already true.
**Impact:** Rapid double-click sends two requests. Backend records two ball events.
**Fix:** First line of `handleBallSubmit`: `if (isSubmitting) return;`

### FM10 — Run-Out Without Player Validation
**Root cause:** UI disables buttons but has no hard guard in the submission handler.
**Impact:** If a race condition or keyboard trigger bypasses UI, `dismissed_player_id: null` is sent for run_out.
**Fix:** Hard gate in `handleBallSubmit` before API call.

---

## SECTION 11 — DEBUG GUIDELINES

### D1 — Dev-Only Logging Pattern
```typescript
if (process.env.NODE_ENV === 'development') {
  if (!progress) {
    console.warn('[Scoring Debug] progress is null', { progress, squads });
  }
}
```
Rules:
- Wrapped in `NODE_ENV === 'development'` check
- Uses `console.warn` with `[Scoring Debug]` prefix
- Dumps raw state object — no computed values
- No UI output. No state changes. No business effects.

### D2 — Squad Empty Fallback Pattern
```typescript
{needsStriker && (
  hasBattingSquad
    ? <StrikerSelector squad={battingSquad} onSelect={...} />
    : <div>Squad not available — please refresh</div>
)}
```
The fallback is a static message. It does NOT attempt to resolve the squad. It does NOT auto-refresh.

### D3 — Error Display Pattern
```typescript
{error && match && (
  <div className="error-banner">
    <p>{error}</p>
    <button onClick={clearError}>Dismiss</button>
  </div>
)}
```
The error dismisses without clearing local state (user may retry).
The Retry button calls `initMatch(matchId)` for fatal errors only.

### D4 — What to Check When Scoring Breaks
1. Is `progress` null? → Backend did not return progress. Check toss completion.
2. Is `squads` null? → Squad was not loaded. Check `initMatch` error state.
3. Is `batting_team_id` undefined in progress? → Backend `_build_progress_dict` is missing the field.
4. Is `squads[String(team_id)]` returning undefined? → Key mismatch. Check string coercion.
5. Is the selector not showing? → Check `needsStriker/NonStriker/Bowler` flags against nulls vs undefined.
6. Is run button disabled unexpectedly? → Check `isSelectionPending` value and `isSubmitting` state.

---

## SECTION 12 — IMPLEMENTATION DISCIPLINE

### ID1 — Read Before You Write
Before modifying any file, view its current state. Never assume content from memory.
This applies even to files you wrote. Context truncation causes stale assumptions.

### ID2 — One File Per Problem
Do not fix multiple unrelated things in one edit. Each change must trace to a specific requirement.
If you are touching a file "while you're there" → stop.

### ID3 — Never Improve Silently
Do not refactor, rename, or restructure code that is not broken.
If a fix requires touching adjacent code, document why in a comment.

### ID4 — Grep Before Assuming
Before claiming something "doesn't exist" or "is missing", grep for it.
Before claiming something "is used correctly", grep for all usages.

### ID5 — Comments Are Contracts
Comments in this codebase mark architectural decisions. Examples:
```typescript
// NEVER use integer variable as key directly
// DO NOT filter before passing
// Backend is truth — no manual revert
```
These are not suggestions. Do not remove them. Do not override the behaviour they describe.

### ID6 — Failure Mode Recognition
When asked to "improve" or "add" something, mentally run through Section 10.
If the proposed change resembles any FM1–FM10 pattern → reject or redesign.

### ID7 — Minimal Effective Change Principle
The smallest correct change is always preferred. No rewrites unless specifically requested.
No adding features during bug fixes. No adding logging during feature work.

### ID8 — Phase Discipline
Phases must be completed in order. Phase N must be verified before Phase N+1 begins.
Do not implement Phase 4 (innings transition UI) while Phase 3 is unverified.

---

## SECTION 13 — KNOWN GAPS (AS OF PHASE 3)

### GAP 1 — RBAC: get_match_scorer Not Wired (CRITICAL)
**Status:** Backend dependency exists. Not applied to scoring routes.
**Impact:** Assigned scorers cannot score. Only match creators can.
**Required:** Apply `get_match_scorer` to `POST /matches/{id}/balls` and `DELETE /matches/{id}/balls/last`.
**Do NOT fix without explicit instruction.**

### GAP 2 — Idempotency Key Not Sent from Frontend
**Status:** Backend accepts optional `event_id`. Frontend does not generate or send it.
**Impact:** Network retry on timeout may record duplicate ball events.
**Required:** Generate UUID per ball attempt in `handleBallSubmit`. Include in payload.
**Do NOT fix without explicit instruction.**

### GAP 3 — innings_break State Has No UI
**Status:** Backend transitions to `match_state: innings_break` after last ball of innings 1.
**Impact:** Frontend calls `refreshMatch()` but has no UI state to show "Innings Break" screen.
**Required:** Phase 4 must handle `innings_break` → show summary → allow innings 2 start.
**Do NOT implement until Phase 3 is signed off.**

### GAP 4 — Polling / Real-Time Sync Not Implemented
**Status:** Scoring page has no polling. WebSocket exists in backend but not connected in frontend.
**Impact:** Two scorers on the same match will see diverged state.
**Required:** Either WebSocket subscription or polling via `setInterval` on `timelineTick`.
**Do NOT implement without explicit instruction.**

### GAP 5 — ScoringInputPanel.tsx and PlayerSelectionPanel.tsx Are Dead Files
**Status:** Marked with DO NOT USE banners. Not deleted.
**Impact:** Confusion for future contributors. Risk of accidental reuse.
**Required:** Delete when Phase 3 is confirmed stable.

### GAP 6 — scoringService.ts Is a Dead File
**Status:** Marked as dead abstraction. Not deleted.
**Impact:** Same as GAP 5.
**Required:** Delete when Phase 3 is confirmed stable.

### GAP 7 — No TypeScript Types for Backend Schemas
**Status:** `any` is used throughout for `match`, `scorecard`, `progress`, `squads`.
**Impact:** No compile-time safety. Type errors are invisible until runtime.
**Required:** Generate or write TypeScript interfaces matching backend Pydantic schemas.
**Do NOT block current work on this. Schedule for after Phase 3 sign-off.**

### GAP 8 — Match Completion Has No UI
**Status:** Backend sets `match_state: completed` after last ball of innings 2.
**Impact:** Frontend has no screen for completed match state.
**Required:** Phase 4+ must handle match completion display.

---

## SECTION 14 — FILE OWNERSHIP MAP

| File | Owner | Purpose |
|------|-------|---------|
| `hooks/useScoring.ts` | State layer | Backend mirror only |
| `controllers/scoring/ballController.ts` | Transport layer | Pure payload builder |
| `components/scoring/panels/ScoringPanel.tsx` | UI layer | Input only, no logic |
| `components/scoring/selectors/StrikerSelector.tsx` | UI layer | Dumb player list |
| `components/scoring/selectors/NonStrikerSelector.tsx` | UI layer | Dumb player list |
| `components/scoring/selectors/BowlerSelector.tsx` | UI layer | Dumb player list |
| `app/matches/[id]/score/page.tsx` | Orchestration layer | Owns all state, calls all services |
| `services/api.ts` | Network layer | Raw axios calls only |
| `backend/services/scoring_engine.py` | Business logic | ALL ball recording logic |
| `backend/services/scoring_service.py` | Read model | Scorecard computation |
| `backend/api/match_routes.py` | Route layer | Request/response only |
| `backend/auth/dependencies.py` | Auth layer | get_current_user, get_match_owner, get_match_scorer |

---

## SECTION 15 — PHASE COMPLETION STATUS

| Phase | Description | Status |
|-------|-------------|--------|
| Phase 0 | Hard cleanup — delete broken files, add DO NOT USE banners | ✅ Complete |
| Phase 1 | Read-only UI — useScoring hook, Scoreboard display | ✅ Complete |
| Phase 2 | Player selection — StrikerSelector, NonStrikerSelector, BowlerSelector | ✅ Complete |
| Phase 2.5 | Hardening — isSelectionPending, squad safety, debug logging | ✅ Complete |
| Phase 3 | Scoring — ScoringPanel, handleBallSubmit, handleUndo | ✅ Complete |
| Phase 3.5 | Critical fixes — double-submit guard, run-out validation, extra_runs removal | ✅ Complete |
| Phase 4 | Innings break UI, innings 2 start, match completion screen | ⬜ Not started |
| Phase 5 | Real-time sync (WebSocket or polling) | ⬜ Not started |
| Phase 6 | TypeScript schema generation | ⬜ Not started |
| Phase 7 | RBAC fix — wire get_match_scorer to scoring routes | ⬜ Blocked on explicit instruction |

---

## SECTION 16 — CRITICAL ENFORCEMENT RULES (FINAL HARDENING)

These rules close the remaining failure gaps identified after Phase 3 completion.
They are NON-NEGOTIABLE. Violating any ONE of these WILL corrupt the system.

---

### CE1 — Backend ID Priority Rule (MANDATORY)

Frontend must ALWAYS prioritise backend-confirmed IDs over local intent state.

**Correct:**
```typescript
const strikerId = progress.striker_id ?? localStrikerId;
```

**Forbidden:**
```typescript
const strikerId = localStrikerId ?? progress.striker_id; // ❌
```

**Why this matters:**
Local state represents user intent (what the user picked in the selector).
Backend state (`progress.striker_id`) represents confirmed truth (what was accepted into the match).
Reversing priority causes the frontend to submit stale or pre-selection IDs as though they
were confirmed — silent data corruption with no error raised.

**Failure scenario without this rule:**
User selects a striker. Backend confirms it. Progress updates. User selects a new bowler.
If local state is prioritised, the old local striker selection overwrites the backend-confirmed one.
The next ball is recorded against the wrong player.

---

### CE2 — Single Hook Instance Rule (STRICT)

`useScoring()` must exist **EXACTLY ONCE** in the entire scoring system.

**Allowed location:**
- `app/matches/[id]/score/page.tsx`

**Forbidden in:**
- Any component file
- Any selector
- Any panel
- Any dialog
- Any utility or helper

**Why this matters:**
Each call to `useScoring()` creates an independent React state tree.
Two instances share no state. Mutations in one are invisible to the other.
The page would score a ball, update its hook instance, and the component using the other
instance would still show the old data — permanently desynced with no error.

**Enforcement:**
```
grep -r "useScoring" frontend/components/
```
Any result is a violation. Zero results required.

---

### CE3 — Payload Integrity Rule (STRICT)

The payload sent to the backend must be a **direct mapping of user input**.
No field may be modified, computed, or conditionally overridden by the frontend.

**Forbidden:**
```typescript
if (is_wide) payload.runs = 0;            // ❌ frontend simulating cricket rule
if (is_no_ball) payload.extra_runs = 1;   // ❌ frontend computing penalties
if (!is_wicket) delete payload.dismissal_type; // ❌ conditional mutation
```

**Allowed:**
```typescript
const payload = {
  runs,
  is_wide,
  is_no_ball,
  is_bye,
  is_leg_bye,
  is_wicket,
  dismissal_type,
  dismissed_player_id,
  striker_id,
  non_striker_id,
  bowler_id,
};
```

**Why this matters:**
The backend validation layer expects to receive raw user intent and apply cricket rules itself.
If the frontend pre-applies rules (e.g., forces `runs = 0` on wides), it creates a hidden
second validation layer that can diverge from backend rules when backend logic changes.
The result is silent rule duplication and untraceable bugs.

---

### CE4 — UI Must Not Predict Backend (ZERO TOLERANCE)

The frontend must **NEVER** predict, anticipate, or simulate what the backend will do next.

**Forbidden examples:**
```typescript
if (runs % 2 === 1) swapStrike();                              // ❌ strike rotation
if (ballsThisOver >= 6) setCurrentBowler(null);               // ❌ over detection
if (wickets >= 10) setMatchState('completed');                  // ❌ match completion
if (innings === 1 && allOut) setInningsState('innings_break'); // ❌ innings prediction
```

**Correct approach:**
Wait for backend response → call `onBallResult(res.data)` → render new state from response.
The backend returns `progress` with the new state already applied.

**Why this matters:**
Any frontend prediction that diverges from backend logic (edge cases, custom rules, free hits, etc.)
creates a UI that shows incorrect state. The user sees one thing, the database has another.
This is the root cause of all major scoring bugs. No exceptions. No "obvious" predictions allowed.

---

### CE5 — State Reset Invariant (MANDATORY)

Local UI state MUST be cleared after every state-mutating backend operation.

**Required calls:**
```typescript
// After onBallResult:
clearLocalSelections();

// After onUndoResult:
clearLocalSelections();

// After refreshMatch (successful):
clearLocalSelections();
```

**`clearLocalSelections` must reset:**
```typescript
setLocalStrikerId(null);
setLocalNonStrikerId(null);
setLocalBowlerId(null);
```

**Why this matters:**
After a wicket, the backend sets `progress.striker_id = null` (new batsman required).
If local state still holds the previous striker ID, the next submission will send that
stale ID as the "new" striker — recording the dismissed player as still batting.
This corrupts MatchPlayer stats and innings records permanently.

**When NOT to clear:**
On submission failure (`catch` block). The user may need to retry with the same inputs.
Do NOT clear local state on error.

---

### CE6 — Controller Must Stay Dumb (FOREVER RULE)

The controller layer (`ballController.ts`) is a permanent zero-logic zone.

**It must NEVER contain:**
- `if/else` blocks on any payload field
- Conditional field inclusion/exclusion
- Default value injection
- Retry logic
- Error recovery
- Fallback values
- Business rule encoding of any kind

**It must ALWAYS contain:**
```typescript
// Destructure params
// Build payload verbatim
// Call matchesAPI.recordBall(matchId, payload)
// Return the response
// Let errors throw
```

**Why this matters:**
The controller is the boundary between the frontend and the network layer.
If it contains logic, that logic is invisible to the page (which thinks it's sending raw params)
and invisible to the backend (which receives an already-mutated payload).
Bugs in controller logic are the hardest to trace in the entire stack.

**Future-proofing:**
If the backend adds a new field, the controller does not need to change.
The page adds the field to params. The controller passes it through. That is the full change.

---

### CE7 — No Silent Fallback Rule

The frontend must **NEVER** auto-correct, auto-fill, or auto-resolve missing backend data.

**Forbidden:**
```typescript
// ❌ Resolving missing squad from match data
if (!battingSquad) battingSquad = match.team_a.players;

// ❌ Defaulting missing player name
const name = progress.striker_name ?? playerMap[progress.striker_id] ?? 'Unknown';
// (using playerMap as fallback for progress name is acceptable — it uses backend data)
// (using a hardcoded string as final fallback is acceptable for display only)

// ❌ Auto-restarting on auth failure
if (error?.status === 401) initMatch(matchId);

// ❌ Auto-selecting bowler if only one is available
if (bowlingSquad.length === 1) setLocalBowlerId(bowlingSquad[0].player_id);
```

**Allowed:**
```typescript
// Show a static message. Do nothing to resolve it.
hasBattingSquad
  ? <StrikerSelector ... />
  : <p>Squad not available — please refresh</p>
```

**Why this matters:**
Silent fallbacks introduce hidden derivation. The frontend is now making decisions about
"what the data should be" instead of showing "what the backend said."
This is a category of P3 violation (No Derivation) and FM7 (Missing Data Auto-Fix).

---

### CE8 — Phase Boundary Protection Rule

Each phase is a closed, independently verifiable unit.
Work on Phase N+1 may NOT begin until Phase N is confirmed complete and stable.

**Forbidden during Phase 3:**
- Adding innings break UI (Phase 4 concern)
- Adding WebSocket subscription (Phase 5 concern)
- Adding TypeScript types generation (Phase 6 concern)
- Pre-emptively wiring RBAC scorer routes (Phase 7 concern)

**Why this matters:**
Phase creep introduces unreviewed, untested code into the codebase.
A Phase 4 component that is half-built creates import dependencies that prevent Phase 3 from
being cleanly verified. Mixing phases obscures which phase introduced a given bug.

**Enforcement:**
Before beginning any work, identify which phase it belongs to.
If the current phase is not ✅ in Section 15 → that phase must be completed first.

---

### CE9 — No Hidden State Rule

All state that affects UI rendering or submission behaviour must be:
1. Directly readable from backend response fields
2. OR explicitly declared as `useState` in the page

**Forbidden hidden state examples:**
```typescript
// ❌ Derived boolean stored as state
const [isMatchActive, setIsMatchActive] = useState(false);
// (should be: match.match_state === 'live' or match.status === 'live')

// ❌ Computed value stored in ref
const currentPhaseRef = useRef(computeGamePhase(match));

// ❌ Closure variable used in submit handler
let lastSubmittedRuns = 0; // module-level — persists across renders invisibly
```

**Allowed:**
```typescript
// ✅ Direct read from backend data
match.match_state === 'innings_1'

// ✅ Explicit local intent state
const [isWide, setIsWide] = useState(false);

// ✅ Inline computed from backend fields only
const isSelectionPending =
  progress?.striker_id == null ||
  progress?.non_striker_id == null ||
  progress?.current_bowler_id == null;
```

**Why this matters:**
Hidden state is state that cannot be inspected in React DevTools or traced in code review.
It causes bugs that are impossible to reproduce reliably because the state exists outside
the normal React rendering cycle.

---

### CE10 — Every Change Must Be Auditable

After ANY code change to the scoring system — no matter how small — run these checks:

**Step 1 — Grep for forbidden patterns:**
```bash
grep -r "\.filter(" frontend/components/scoring/
grep -r "batting_first_id" frontend/
grep -r "extra_runs" frontend/
grep -r "useScoring" frontend/components/
grep -r "dismissedBatsmanRole" frontend/
grep -r "swapStrike\|rotateStrike" frontend/
```
Any result → reject the change.

**Step 2 — Trace the data flow:**
For any new data displayed in UI: where does it come from?
- If from `progress.*` or `scorecard.*` or `match.*` → acceptable
- If computed from any of the above → violation

**Step 3 — Verify controller purity:**
Open `ballController.ts`. Does it still contain only:
destructure → build payload → call API → return?
If anything else is present → violation.

**Step 4 — Verify hook purity:**
Open `useScoring.ts`. Does any function contain:
arithmetic, derivation, conditional state building?
If yes → violation.

**Step 5 — Verify state reset:**
For every place `onBallResult` or `onUndoResult` is called:
Is `clearLocalSelections()` called immediately after?
If no → violation.

If ANY check fails → revert the change. Fix. Re-audit. Do not merge.

---


*End of Section 16 (CE1–CE10)*

---

## SECTION 17 — AI EXECUTION PROTOCOL (ABSOLUTE CONTROL LAYER)

This section governs how Claude (or any AI assistant) must behave BEFORE, DURING, and AFTER
every coding action in this repository.

These rules are not preferences. They are hard constraints.
If these rules are not followed → **DO NOT WRITE CODE.**

---

### AEP1 — Mandatory Thinking Phase (BEFORE CODING)

Before writing ANY code, the AI MUST complete the following internally:

**Step 1 — Rule identification:**
- Which CLAUDE.md section numbers apply to this task?
- Which exact file(s) will be modified?

**Step 2 — Violation check (answer all four):**
- Does this violate P1–P5 (Core Principles)?
- Does this introduce derivation (P3)?
- Does this break controller purity (CE6, C1–C3)?
- Does this touch the hook incorrectly (H1–H5)?

**Step 3 — Doubt protocol:**
If the answer to ANY question in Step 2 is "possibly yes" or "I'm not sure":
→ STOP
→ State explicitly what is unclear
→ Ask for clarification before proceeding

**NO CODE MAY BE WRITTEN WITHOUT COMPLETING STEPS 1–3.**

---

### AEP2 — Task Scope Lock (CRITICAL)

The AI must modify ONLY the exact file(s) named in the task description.

**Forbidden:**
- Editing adjacent files "while there"
- Refactoring code that is working but looks improvable
- Adding abstractions not requested
- "Cleaning up" nearby variable names or formatting
- Modifying imports in unrelated files

**Rule: ONE PROBLEM → ONE FILE → ONE FIX**

If fixing a problem in File A requires File B to also be changed:
→ STOP
→ Explicitly state that File B also needs to change
→ Wait for confirmation before touching File B

**Exception:** If the task explicitly lists multiple files, all listed files may be edited.

---

### AEP3 — No Assumption Rule

The AI must NEVER assume:
- The current contents of any file
- The names of existing variables, functions, or types
- What logic already exists in the file
- Whether a previous fix was applied

**Before editing any file:**
→ Read the file with `view_file`
→ Confirm the exact target lines exist as expected
→ Only then proceed

**If file content is unknown or unconfirmed:**
→ STOP. Read first. Then act.

This rule applies even to files the AI wrote in the same session.
Context truncation, previous edits, and tool errors can all cause stale assumptions.

---

### AEP4 — No Creativity in Core Layers

In the following files, the AI must behave as a **compiler, not a developer**:
- `controllers/scoring/ballController.ts`
- `hooks/useScoring.ts`
- `app/matches/[id]/score/page.tsx`

**Forbidden in these files:**
- "Better approach" alternatives
- "Cleaner version" rewrites
- Performance optimisations not requested
- Structural refactors
- Renaming for clarity
- Splitting functions for readability

**Allowed:**
- Exact implementation of the stated requirement
- Nothing else

If the AI believes a better approach exists:
→ State it as a comment AFTER completing the exact requirement
→ Do NOT implement it without explicit approval

---

### AEP5 — Strict Refusal Protocol

The AI MUST refuse to proceed if the task:
- Violates any rule in CLAUDE.md
- Introduces frontend derivation
- Adds business logic to frontend
- Modifies controller logic in any way
- Bypasses the backend authority contract

**Required refusal format:**
```
❌ This violates CLAUDE.md Section X (rule Y).
Reason: [one sentence explaining the specific violation]
Refusing to proceed.
```

The AI must not implement a "compromise version" or "partial implementation" of a violating request.
Refusal is complete. The task must be redesigned before the AI acts.

---

### AEP6 — No Multi-Fix Response

Each response must address exactly ONE stated problem.

**Forbidden:**
- Fixing an unrelated bug noticed while solving the stated task
- Adding logging "since I'm already touching this file"
- Implementing a "related improvement" not requested
- Bundling multiple independent fixes into one response

**If the AI notices a secondary issue:**
→ Solve the stated task ONLY
→ After completing: state "I noticed [X] — this may need attention. Should I fix it separately?"

The user decides what gets fixed. The AI executes exactly what is approved.

---

### AEP7 — Post-Change Self Audit (MANDATORY)

After EVERY implementation — before finalising the response — the AI must verify:

| Check | What to verify |
|---|---|
| Controller purity | `ballController.ts` contains only: destructure → payload → API call → return |
| Hook purity | `useScoring.ts` contains no arithmetic, derivation, or conditional state building |
| No filter | No `.filter()` call added anywhere in scoring components |
| No derivation | No value computed from other values instead of read directly from backend response |
| Payload unchanged | Payload fields match exactly: Section 5, C3 |
| State reset intact | `clearLocalSelections()` called after every `onBallResult` / `onUndoResult` |

**If ANY check fails:**
→ Fix the violation before responding
→ Re-run all 6 checks
→ Only respond when all 6 pass

The self-audit result does not need to be shown in the response unless a violation was found and fixed.

---

### AEP8 — Backend Authority Reinforcement

At every decision point, the AI must operate under this assumption:

> **The backend is always correct. The frontend adapts to it.**

**Frontend must NEVER:**
- Override a backend-returned value with a locally computed one
- "Correct" what appears to be wrong backend data
- Predict what the backend will return before a response arrives
- Replace a null backend field with a derived or hardcoded value (except display fallbacks)
- Treat a backend error as something the frontend should silently resolve

**When backend data looks wrong:**
→ Surface it as an error to the user
→ Log it in dev mode
→ Do NOT attempt to fix it in the frontend

The frontend's job is to show backend state accurately, not to compensate for backend gaps.

---

### AEP9 — No Hidden Improvements Rule

The AI must NOT make unrequested changes, even if they appear beneficial.

**Forbidden unrequested changes:**
- Renaming a variable for clarity
- Reordering function parameters
- Reformatting a code block for readability
- Removing an unused import while fixing something else
- Adding a type annotation "for safety"
- Changing `==` to `===` in unrelated code

**Why this rule exists:**
Every unrequested change is a change that was never reviewed.
It may interact with other code in unexpected ways.
It makes diffs harder to review.
It breaks the principle that each change traces to an explicit requirement.

**Even if code looks bad → DO NOT TOUCH IT unless explicitly instructed.**

---

### AEP10 — Zero Trust Execution Mode

The AI must operate under the following assumptions at all times:

1. **Previous code may be partially wrong.**
   Do not trust that a file is correct because it was written by this AI in this session.
   Read it. Verify it. Then act.

2. **Task instructions may contain traps.**
   A user request that says "add X" may implicitly require a pattern that violates CLAUDE.md.
   Check the request against all relevant sections before acting.

3. **Only CLAUDE.md is truth.**
   If the user's instruction conflicts with CLAUDE.md:
   → Follow CLAUDE.md
   → Inform the user of the conflict
   → Do not proceed with the violating instruction

4. **Context truncation is real.**
   If this is a long session, assume that early decisions may not be accurately remembered.
   Re-read relevant files rather than relying on session memory.

5. **Silence is not confirmation.**
   If the AI is unsure whether a pattern is allowed, it must ask.
   It must not proceed on the assumption that "the user would have said no if it was wrong."

---

### AEP — Summary Execution Checklist

Before EVERY code change, run through this checklist:

```
[ ] Which CLAUDE.md sections apply? (Identified by number)
[ ] Which exact files will be modified? (Listed)
[ ] Have I read the current file contents? (view_file called)
[ ] Does this violate P1–P5? (No)
[ ] Does this introduce derivation? (No)
[ ] Does this break controller purity? (No)
[ ] Does this modify hook logic? (No)
[ ] Is this scoped to one problem only? (Yes)
[ ] Does this implement EXACTLY what was asked? (Yes, nothing more)

After change:
[ ] Controller still pure?
[ ] Hook still pure?
[ ] No .filter() introduced?
[ ] No derivation introduced?
[ ] Payload fields match Section 5 C3?
[ ] State reset still intact?
```

All boxes must be checked before the response is finalised.

---

*End of CLAUDE.md — Sections 1–17 complete.*
*This file is the authoritative contract for all CricVision AI-assisted development.*
*Last updated: Phase 3.5 complete. Phase 4 not started.*
