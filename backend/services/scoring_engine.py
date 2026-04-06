"""
services/scoring_engine.py

CORE SCORING ENGINE — Single Source of Truth for ball recording.

All ball recording business logic lives HERE.
Routes call this. Frontend never touches logic.

Phase 3: Scoring engine with ball recording, undo, and free-hit logic.
"""

import uuid
from fastapi import HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func

from database.models import (
    Match, BallEvent, MatchStatus, MatchState, DismissalType,
    Innings, MatchProgress, MatchResult, MatchPlayer, Player
)
from services.scoring_service import compute_scorecard
from services.match_service import update_player_match_stats
from websocket.manager import ws_manager


async def _build_progress_dict(
    db: AsyncSession,
    match_id: int,
    current_inning: int,
    progress: MatchProgress | None,
    innings_completed: bool = False,
) -> dict:
    """
    Build the enriched progress dict returned in every scoring API response.

    Adds:
    - batting_team_id  / bowling_team_id  — from Innings row (authoritative)
    - striker_name     / non_striker_name / bowler_name — one batch query

    Rules:
    - All values come from DB, never derived in frontend.
    - Returns None for name fields when player ID is None (e.g. after wicket or over).
    - Called identically from record_ball_event, undo_last_ball, derive_match_state.
    """
    # ── Team IDs from Innings (authoritative source) ──────────────────────
    batting_team_id: int | None = None
    bowling_team_id: int | None = None

    innings_res = await db.execute(
        select(Innings).where(
            Innings.match_id == match_id,
            Innings.innings_number == current_inning,
        )
    )
    innings_row = innings_res.scalar_one_or_none()
    if innings_row:
        batting_team_id = innings_row.batting_team_id
        bowling_team_id = innings_row.bowling_team_id

    # ── Player names — single batch query of up to 3 IDs ─────────────────
    striker_id     = progress.striker_id        if progress else None
    non_striker_id = progress.non_striker_id    if progress else None
    bowler_id      = progress.current_bowler_id if progress else None

    player_ids = [pid for pid in [striker_id, non_striker_id, bowler_id] if pid]
    name_map: dict[int, str] = {}
    if player_ids:
        players_res = await db.execute(
            select(Player.id, Player.name).where(Player.id.in_(player_ids))
        )
        name_map = {row.id: row.name for row in players_res.all()}

    return {
        "current_over":      progress.current_over      if progress else 0,
        "current_ball":      progress.current_ball      if progress else 0,
        "striker_id":        striker_id,
        "non_striker_id":    non_striker_id,
        "current_bowler_id": bowler_id,
        # Team identity — frontend uses these directly, no derivation needed
        "batting_team_id":   batting_team_id,
        "bowling_team_id":   bowling_team_id,
        # Player names — frontend displays these directly for run-out selection etc.
        "striker_name":      name_map.get(striker_id)      if striker_id      else None,
        "non_striker_name":  name_map.get(non_striker_id)  if non_striker_id  else None,
        "bowler_name":       name_map.get(bowler_id)       if bowler_id       else None,
        "innings_completed": innings_completed,
    }


async def record_ball_event(db: AsyncSession, match: Match, request) -> dict:
    """
    Record a single ball event for a match.

    Handles:
    - State validation
    - Idempotency (event_id)
    - Sequence numbering
    - BallEvent creation
    - MatchPlayer stat updates
    - Innings aggregation (TEMPORARY — removed in Phase 4)
    - Strike rotation
    - Over boundaries
    - Innings transitions
    - Match completion
    - WebSocket broadcast

    Returns dict with scorecard + progress for API response.
    """
    match_id = match.id

    if match.status != MatchStatus.live:
        raise HTTPException(status_code=400, detail="Match not started. Complete toss first.")

    # ── Input validation guards ──────────────────────────────────────────
    if request.is_wide and request.is_no_ball:
        raise HTTPException(status_code=400, detail="Invalid: ball cannot be both wide and no-ball.")
    if request.is_bye and request.is_leg_bye:
        raise HTTPException(status_code=400, detail="Invalid: ball cannot be both bye and leg-bye.")
    if request.is_wide and (request.is_bye or request.is_leg_bye):
        raise HTTPException(status_code=400, detail="Invalid: wide cannot combine with bye or leg-bye.")
    if request.is_wide and request.runs != 0:
        raise HTTPException(status_code=400, detail="Invalid: runs must be 0 on a wide (use extra_runs for additional runs).")
    if not request.is_wide and not request.is_no_ball and request.extra_runs != 0:
        raise HTTPException(status_code=400, detail="Invalid: extra_runs must be 0 on a normal delivery.")
    if request.is_wicket and not request.dismissal_type:
        raise HTTPException(status_code=400, detail="Invalid: dismissal_type is required when is_wicket is true.")
    if not request.is_wicket and request.dismissal_type:
        raise HTTPException(status_code=400, detail="Invalid: dismissal_type must be null when is_wicket is false.")
    if request.runs < 0:
        raise HTTPException(status_code=400, detail="Invalid: runs cannot be negative.")
    if request.extra_runs < 0:
        raise HTTPException(status_code=400, detail="Invalid: extra_runs cannot be negative.")

    # ── Player role guards ────────────────────────────────────────────────
    if request.striker_id and request.non_striker_id and request.striker_id == request.non_striker_id:
        raise HTTPException(status_code=400, detail="Invalid: striker and non-striker cannot be the same player.")
    if request.bowler_id and request.bowler_id in (request.striker_id, request.non_striker_id):
        raise HTTPException(status_code=400, detail="Invalid: bowler cannot also be a batsman.")
    if request.dismissed_player_id and (not request.is_wicket or request.dismissal_type != "run_out"):
        raise HTTPException(status_code=400, detail="Invalid: dismissed_player_id is only allowed for run-out dismissals.")

    # ── Squad guard — players must be set before scoring ──────────────────
    squad_check = await db.execute(
        select(func.count()).select_from(MatchPlayer).where(MatchPlayer.match_id == match_id)
    )
    if squad_check.scalar() == 0:
        raise HTTPException(status_code=400, detail="No squad set for this match. Add players via POST /squad before scoring.")

    # ── Player presence check — all referenced players must be in squad ───
    player_ids_to_check = [pid for pid in [request.striker_id, request.non_striker_id, request.bowler_id] if pid]
    if player_ids_to_check:
        valid_players_res = await db.execute(
            select(func.count()).select_from(MatchPlayer).where(
                MatchPlayer.match_id == match_id,
                MatchPlayer.player_id.in_(player_ids_to_check),
            )
        )
        if valid_players_res.scalar() != len(player_ids_to_check):
            raise HTTPException(status_code=400, detail="Invalid: one or more players are not part of this match squad.")

    # Lock Progress and Innings to prevent concurrent double-clicks
    mp_res = await db.execute(
        select(MatchProgress).where(MatchProgress.match_id == match_id).with_for_update()
    )
    progress = mp_res.scalar_one_or_none()
    if not progress:
        raise HTTPException(status_code=400, detail="Match progress not initialized. Run toss first.")

    # ── Null safety on progress fields ────────────────────────────────────
    if not progress.striker_id and not request.striker_id:
        raise HTTPException(status_code=400, detail="Missing striker_id. Provide striker_id for current delivery.")
    if not progress.non_striker_id and not request.non_striker_id:
        raise HTTPException(status_code=400, detail="Missing non_striker_id. Provide non_striker_id for current delivery.")
    if not progress.current_bowler_id and not request.bowler_id:
        raise HTTPException(status_code=400, detail="Missing bowler_id. Provide bowler_id for current delivery.")

    if getattr(match, 'status', None) == MatchStatus.completed or getattr(match, 'match_state', None) == MatchState.completed:
        raise HTTPException(status_code=400, detail="Match is already completed. Scoring is locked.")

    if match.match_state not in (MatchState.innings_1, MatchState.innings_2):
        raise HTTPException(status_code=400, detail="Match is not in an active innings.")

    in_res = await db.execute(
        select(Innings)
        .where(Innings.match_id == match_id, Innings.innings_number == match.current_inning)
        .with_for_update()
    )
    innings = in_res.scalar_one_or_none()
    if not innings:
        raise HTTPException(status_code=400, detail="Innings record missing.")

    # Apply setters (new batsman or bowler)
    if request.striker_id: progress.striker_id = request.striker_id
    if request.non_striker_id: progress.non_striker_id = request.non_striker_id
    if request.bowler_id: progress.current_bowler_id = request.bowler_id

    if not (progress.striker_id and progress.non_striker_id and progress.current_bowler_id):
        raise HTTPException(status_code=400, detail="Missing striker, non_striker, or bowler.")

    # Step 1: Server-side no-ball penalty enforcement (+1 minimum)
    if request.is_no_ball:
        request.extra_runs = max(request.extra_runs, 1)

    # Step 3: Server-side wide penalty enforcement (+1 minimum)
    if request.is_wide:
        request.extra_runs = max(request.extra_runs, 1)

    is_legal = not (request.is_wide or request.is_no_ball)
    ball_number = progress.current_ball + 1 if is_legal else progress.current_ball

    # Phase 2: Idempotency — generate or validate event_id
    ball_event_id = request.event_id or str(uuid.uuid4())
    existing = await db.execute(
        select(BallEvent.id).where(BallEvent.event_id == ball_event_id)
    )
    if existing.scalar_one_or_none():
        # Duplicate request — return success without re-processing
        scorecard = await compute_scorecard(match_id, db)
        return {"message": "Ball already recorded (duplicate).", "scorecard": scorecard, "duplicate": True}

    # Phase 2: Sequence numbering — strict per-match ordering
    seq_res = await db.execute(
        select(func.coalesce(func.max(BallEvent.sequence_number), 0))
        .where(BallEvent.match_id == match_id)
    )
    next_seq = seq_res.scalar() + 1

    dismissal = None
    if request.dismissal_type:
        dismissal_map = {d.value: d for d in DismissalType}
        dismissal = dismissal_map.get(request.dismissal_type)
        if dismissal is None:
            valid_types = [d.value for d in DismissalType]
            raise HTTPException(status_code=400, detail=f"Invalid dismissal_type '{request.dismissal_type}'. Valid: {valid_types}")

    # ── Lightweight logging ───────────────────────────────────────────────
    print(f"[SCORING] match={match_id} inning={match.current_inning} over={progress.current_over}.{progress.current_ball} "
          f"runs={request.runs} extras={request.extra_runs} wide={request.is_wide} nb={request.is_no_ball} "
          f"wicket={request.is_wicket} seq={next_seq}")

    # Step 3: Free-hit detection (ICC-correct)
    #
    # RULE: Free-hit applies to the NEXT LEGAL delivery after a no-ball.
    #   - Wides do NOT consume the free-hit (carry forward).
    #   - Further no-balls do NOT consume it either (they re-trigger it).
    #   - Only a legal delivery consumes it.
    #
    # QUERY: Find the last "relevant" ball in THIS innings:
    #   relevant = not a wide (i.e. is_no_ball=True OR is_legal_delivery=True)
    #   If that ball was a no-ball AND current ball is legal → free-hit.
    #
    from sqlalchemy import or_
    is_free_hit = False
    prev_relevant_res = await db.execute(
        select(BallEvent)
        .where(
            BallEvent.match_id == match_id,
            BallEvent.inning == match.current_inning,  # SAME innings only
            or_(
                BallEvent.is_no_ball == True,
                BallEvent.is_legal_delivery == True,
            ),
        )
        .order_by(BallEvent.sequence_number.desc())
        .limit(1)
    )
    prev_relevant = prev_relevant_res.scalar_one_or_none()

    # Use local variables — do NOT mutate request object
    ball_is_wicket = request.is_wicket
    ball_dismissal = dismissal

    if prev_relevant and prev_relevant.is_no_ball and is_legal:
        is_free_hit = True
        print(f"[SCORING] FREE-HIT detected match={match_id} seq={next_seq}")
        # On free-hit: only run-out is valid. Silently ignore other dismissals.
        if ball_is_wicket and ball_dismissal != DismissalType.run_out:
            ball_is_wicket = False
            ball_dismissal = None

    # Phase 5: Derive extras_type from boolean flags (server-side, clean classification)
    from database.models import ExtrasType
    if request.is_wide:
        derived_extras_type = ExtrasType.wide
    elif request.is_no_ball:
        derived_extras_type = ExtrasType.no_ball
    elif request.is_bye:
        derived_extras_type = ExtrasType.bye
    elif request.is_leg_bye:
        derived_extras_type = ExtrasType.leg_bye
    else:
        derived_extras_type = ExtrasType.none

    # Phase 5: Resolve dismissed player (STRICT)
    ball_dismissed_player_id = None
    if ball_is_wicket and ball_dismissal:
        if ball_dismissal == DismissalType.run_out:
            # Run-out: use explicit dismissed_player_id, fallback to striker
            ball_dismissed_player_id = request.dismissed_player_id or progress.striker_id
        else:
            # Non-runout: ALWAYS the striker — ignore any request override
            ball_dismissed_player_id = progress.striker_id

    ball = BallEvent(
        match_id=match_id,
        inning=match.current_inning,
        over_number=progress.current_over,
        ball_number=ball_number,
        batsman_id=progress.striker_id,
        bowler_id=progress.current_bowler_id,
        non_striker_id=progress.non_striker_id,
        runs=request.runs,
        is_wide=request.is_wide,
        is_no_ball=request.is_no_ball,
        is_bye=request.is_bye,
        is_leg_bye=request.is_leg_bye,
        extra_runs=request.extra_runs,
        is_wicket=ball_is_wicket,
        dismissal_type=ball_dismissal,
        fielder_id=request.fielder_id,
        # Phase 2: new fields
        event_id=ball_event_id,
        sequence_number=next_seq,
        is_legal_delivery=is_legal,
        # Phase 3: free-hit flag
        is_free_hit=is_free_hit,
        # Phase 5: new fields
        extras_type=derived_extras_type,
        dismissed_player_id=ball_dismissed_player_id,
    )
    db.add(ball)
    await db.flush()   # get ball.id

    # Update MatchPlayer aggregate stats in the SAME transaction
    await update_player_match_stats(match_id=match_id, ball=ball, db=db)

    # Phase 4: NO aggregate mutations on innings.runs / wickets / balls / overs.
    # BallEvent is the SINGLE source of truth. compute_scorecard() derives all values.

    # Derive current totals from events for completion checks ONLY
    from sqlalchemy import func as sa_func
    wicket_count_res = await db.execute(
        select(sa_func.count()).where(
            BallEvent.match_id == match_id,
            BallEvent.inning == match.current_inning,
            BallEvent.is_wicket == True,
        )
    )
    derived_wickets = wicket_count_res.scalar()

    legal_balls_res = await db.execute(
        select(sa_func.count()).where(
            BallEvent.match_id == match_id,
            BallEvent.inning == match.current_inning,
            BallEvent.is_legal_delivery == True,
        )
    )
    derived_legal_balls = legal_balls_res.scalar()

    derived_runs_res = await db.execute(
        select(sa_func.sum(BallEvent.runs + BallEvent.extra_runs)).where(
            BallEvent.match_id == match_id,
            BallEvent.inning == match.current_inning,
        )
    )
    derived_runs = derived_runs_res.scalar() or 0

    # Strike Rotation & Over boundaries
    over_completed = False
    if is_legal:
        progress.current_ball += 1
        if progress.current_ball == 6:
            progress.current_over += 1
            progress.current_ball = 0
            over_completed = True

    # Rotate strike on odd runs
    if request.runs % 2 == 1:
        progress.striker_id, progress.non_striker_id = progress.non_striker_id, progress.striker_id

    # Rotate strike on over completed
    if over_completed:
        progress.striker_id, progress.non_striker_id = progress.non_striker_id, progress.striker_id
        progress.current_bowler_id = None  # Forces setter for next delivery

    if ball_is_wicket:
        progress.striker_id = None  # Required to be provided on the next ball API call
        print(f"[SCORING] WICKET match={match_id} type={ball_dismissal} dismissed={ball_dismissed_player_id}")

    # Check Innings Conclusion (using derived values, NOT aggregate columns)
    if over_completed and progress.current_over >= match.overs:
        innings.is_completed = True

    if derived_wickets >= 10:
        innings.is_completed = True

    # Target pursuit logic for 2nd innings
    if match.current_inning == 2 and innings.target and derived_runs >= innings.target:
        innings.is_completed = True

    if innings.is_completed:
        print(f"[SCORING] INNINGS COMPLETE match={match_id} inning={match.current_inning} runs={derived_runs} wkts={derived_wickets}")
        if match.current_inning == 1:
            # Setup 2nd Innings
            match.current_inning = 2
            match.match_state = MatchState.innings_break
            print(f"[SCORING] INNINGS BREAK match={match_id} target={derived_runs + 1}")

            second_innings = Innings(
                match_id=match_id,
                innings_number=2,
                batting_team_id=innings.bowling_team_id,
                bowling_team_id=innings.batting_team_id,
                target=derived_runs + 1,
                runs=0,
                wickets=0,
                overs=0.0,
                balls=0
            )
            db.add(second_innings)

            # Reset progress for second innings
            progress.current_over = 0
            progress.current_ball = 0
            progress.striker_id = None
            progress.non_striker_id = None
            progress.current_bowler_id = None

        elif match.current_inning == 2:
            match.match_state = MatchState.completed
            match.status = MatchStatus.completed
            print(f"[SCORING] MATCH COMPLETE match={match_id} runs={derived_runs} target={innings.target}")
            # Compute MatchResult using derived values
            res = MatchResult(match_id=match_id)
            if derived_runs >= innings.target:
                res.winner_team_id = innings.batting_team_id
                res.win_type = "wickets"
                res.margin = 10 - derived_wickets
                res.result_text = f"Won by {res.margin} wickets"
            elif derived_runs == innings.target - 1:
                res.win_type = "tie"
                res.result_text = "Match Tied"
            else:
                res.winner_team_id = innings.bowling_team_id
                res.win_type = "runs"
                res.margin = (innings.target - 1) - derived_runs
                res.result_text = f"Won by {res.margin} runs"

            match.winner_id = res.winner_team_id
            match.result = res.result_text
            db.add(res)

    await db.commit()

    # Compute scorecard and broadcast via WebSocket (after commit)
    scorecard = await compute_scorecard(match_id, db)
    await ws_manager.broadcast_match(match_id, {
        "type":      "ball_update",
        "match_id":  match_id,
        "scorecard": scorecard,
        "last_ball": {
            "runs":       request.runs,
            "is_wide":    request.is_wide,
            "is_no_ball": request.is_no_ball,
            "is_wicket":  request.is_wicket,
            "extra_runs": request.extra_runs,
        },
    })
    # Derive FOW for response
    fow = await compute_fall_of_wickets(db, match_id, match.current_inning)

    progress_dict = await _build_progress_dict(
        db=db,
        match_id=match_id,
        current_inning=match.current_inning,
        progress=progress,
        innings_completed=innings.is_completed,
    )

    return {
        "message": "Ball recorded.",
        "scorecard": scorecard,
        "fall_of_wickets": fow,
        "progress": progress_dict,
    }


async def undo_last_ball(db: AsyncSession, match: Match) -> dict:
    """
    Undo the last ball event for a match.

    Deletes the most recent BallEvent (by sequence_number),
    then calls recalculate_score() to rebuild all state
    (Innings, MatchPlayer, MatchProgress) from remaining events.

    Returns dict with updated scorecard + progress.
    """
    match_id = match.id

    if match.status != MatchStatus.live:
        raise HTTPException(status_code=400, detail="Match not started. Cannot undo.")

    if match.match_state not in (MatchState.innings_1, MatchState.innings_2, MatchState.innings_break):
        raise HTTPException(status_code=400, detail="Match is not in an active state for undo.")

    # Find last ball by sequence_number
    last_ball_res = await db.execute(
        select(BallEvent)
        .where(BallEvent.match_id == match_id)
        .order_by(BallEvent.sequence_number.desc())
        .limit(1)
    )
    last_ball = last_ball_res.scalar_one_or_none()

    if not last_ball:
        raise HTTPException(status_code=400, detail="No balls to undo.")

    # Delete the last ball event
    await db.delete(last_ball)
    await db.flush()

    # Rebuild all state from remaining events
    from services.scoring_service import recalculate_score
    await recalculate_score(match_id, db)

    await db.refresh(match)

    # Compute fresh scorecard
    scorecard = await compute_scorecard(match_id, db)

    # Get current progress for response
    prog_res = await db.execute(
        select(MatchProgress).where(MatchProgress.match_id == match_id)
    )
    progress = prog_res.scalar_one_or_none()

    # Broadcast updated state
    await ws_manager.broadcast_match(match_id, {
        "type":      "ball_undo",
        "match_id":  match_id,
        "scorecard": scorecard,
    })

    progress_dict = await _build_progress_dict(
        db=db,
        match_id=match_id,
        current_inning=match.current_inning,
        progress=progress,
        innings_completed=False,  # After undo, innings is no longer completed
    )

    return {
        "message": "Last ball undone.",
        "scorecard": scorecard,
        "progress": progress_dict,
    }


async def compute_fall_of_wickets(db: AsyncSession, match_id: int, innings_number: int) -> list:
    """
    Derive Fall of Wickets (FOW) from BallEvents.

    Returns list of wickets in order:
    [
        {"wicket_number": 1, "score": 45, "overs": "6.3", "batsman_id": 12, "batsman_name": ...},
        ...
    ]

    Derived entirely from events — no separate storage needed.
    """
    from database.models import Player

    events_res = await db.execute(
        select(BallEvent)
        .where(BallEvent.match_id == match_id, BallEvent.inning == innings_number)
        .order_by(BallEvent.sequence_number.asc())
    )
    events = events_res.scalars().all()

    fow = []
    running_runs = 0
    legal_balls = 0
    wicket_count = 0

    for ball in events:
        running_runs += ball.runs + ball.extra_runs
        is_legal = not (ball.is_wide or ball.is_no_ball)
        if is_legal:
            legal_balls += 1

        if ball.is_wicket:
            wicket_count += 1
            overs_completed = legal_balls // 6
            balls_in_over = legal_balls % 6
            overs_str = f"{overs_completed}.{balls_in_over}"

            fow.append({
                "wicket_number": wicket_count,
                "score": running_runs,
                "overs": overs_str,
                "batsman_id": ball.batsman_id,
            })

    # Batch-fetch batsman names
    if fow:
        batsman_ids = [w["batsman_id"] for w in fow]
        players_res = await db.execute(
            select(Player).where(Player.id.in_(batsman_ids))
        )
        name_map = {p.id: p.name for p in players_res.scalars().all()}
        for w in fow:
            w["batsman_name"] = name_map.get(w["batsman_id"], "Unknown")

    return fow


async def derive_match_state(db: AsyncSession, match_id: int) -> dict:
    """
    Derive complete match state by combining scorecard, progress, and FOW.

    Single function for any API that needs the full match snapshot.
    All data derived from events and existing state — no new DB writes.
    """
    from database.models import Match

    match_res = await db.execute(select(Match).where(Match.id == match_id))
    match = match_res.scalar_one_or_none()
    if not match:
        raise HTTPException(status_code=404, detail="Match not found")

    scorecard = await compute_scorecard(match_id, db)

    prog_res = await db.execute(
        select(MatchProgress).where(MatchProgress.match_id == match_id)
    )
    progress = prog_res.scalar_one_or_none()

    current_inning = match.current_inning or 1
    fow_1 = await compute_fall_of_wickets(db, match_id, 1)
    fow_2 = await compute_fall_of_wickets(db, match_id, 2) if current_inning >= 2 else []

    return {
        "match_id": match_id,
        "match_state": match.match_state.value if match.match_state else "scheduled",
        "current_inning": current_inning,
        "scorecard": scorecard,
        "fall_of_wickets": {
            "inning_1": fow_1,
            "inning_2": fow_2,
        },
        "progress": await _build_progress_dict(
            db=db,
            match_id=match_id,
            current_inning=current_inning,
            progress=progress,
            innings_completed=False,
        ),
    }
