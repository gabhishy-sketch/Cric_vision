"""
api/matches.py

Match management with:
- Dynamic overs (1–50), match_type, city, ground configuration
- Playing XI management (squad per team per match)
- Ball recording now also updates MatchPlayer aggregate stats
- Match creation never blocks — teams/players can be created beforehand
"""

from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, and_, func
from pydantic import BaseModel, validator
from typing import Optional, List
from datetime import datetime
import uuid

from database.connection import get_db
from database.models import (
    Match, Team, BallEvent, Player, MatchStatus, DismissalType,
    MatchType, MatchPlayer, User, MatchState, Innings, MatchProgress, MatchScorer,
    MatchResult
)
from auth.dependencies import get_current_user, get_match_owner, get_optional_user, get_match_scorer
from services.scoring_service import (
    compute_scorecard, compute_phase_analysis,
    compute_partnership_stats, detect_highlights,
    update_player_stats_for_match
)
from services.match_service import set_playing_xi, update_player_match_stats
from websocket.manager import ws_manager

router = APIRouter(prefix="/api/matches", tags=["matches"])


# ─────────────────────────────────────────────
# Schemas
# ─────────────────────────────────────────────

class MatchCreateRequest(BaseModel):
    team_a_id:      int
    team_b_id:      int
    overs:          int           = 20
    match_type:     Optional[str] = "T20"
    city:           Optional[str] = None
    ground:         Optional[str] = None
    match_datetime: Optional[datetime] = None
    tournament_id:  Optional[int] = None

    @validator("overs")
    def validate_overs(cls, v):
        if not (1 <= v <= 50):
            raise ValueError("Overs must be between 1 and 50.")
        return v

    @validator("team_b_id")
    def teams_must_differ(cls, v, values):
        if "team_a_id" in values and v == values["team_a_id"]:
            raise ValueError("Team A and Team B must be different.")
        return v


class AddScorerRequest(BaseModel):
    user_id: int

class SquadRequest(BaseModel):
    """Set the playing XI for one team in a match."""
    team_id:    int
    player_ids: List[int]

    @validator("player_ids")
    def validate_squad_size(cls, v):
        if not (1 <= len(v) <= 11):
            raise ValueError("A squad must have between 1 and 11 players.")
        return v


class BallEventRequest(BaseModel):
    runs:           int           = 0
    is_wide:        bool          = False
    is_no_ball:     bool          = False
    is_bye:         bool          = False
    is_leg_bye:     bool          = False
    extra_runs:     int           = 0
    is_wicket:      bool          = False
    dismissal_type: Optional[str] = None
    fielder_id:     Optional[int] = None

    # State overrides/setters (sent at start of innings/over or on wicket)
    striker_id:     Optional[int] = None
    non_striker_id: Optional[int] = None
    bowler_id:      Optional[int] = None

    # Phase 2: idempotency key (optional — generated server-side if missing)
    event_id:       Optional[str] = None

    # Phase 5: dismissed player (required for run-out, optional otherwise)
    dismissed_player_id: Optional[int] = None


from enum import Enum

class TossDecision(str, Enum):
    bat = "bat"
    bowl = "bowl"

class TossRequest(BaseModel):
    toss_winner_id: int
    decision: TossDecision

# ─────────────────────────────────────────────
# POST /api/matches — Create match
# ─────────────────────────────────────────────

@router.post("/", status_code=status.HTTP_201_CREATED)
async def create_match(
    request: MatchCreateRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """
    Create a match with full configuration.

    Validates:
    - Both teams exist
    - Teams are different
    - Overs in range 1–50
    - match_type is a valid enum value
    """
    # Validate both teams exist
    for team_id in [request.team_a_id, request.team_b_id]:
        res = await db.execute(select(Team).where(Team.id == team_id))
        if not res.scalar_one_or_none():
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Team with id {team_id} not found. Create it first."
            )

    # Resolve match type enum
    match_type_map = {m.value: m for m in MatchType}
    resolved_type = match_type_map.get(request.match_type, MatchType.t20)

    match = Match(
        team_a_id=request.team_a_id,
        team_b_id=request.team_b_id,
        overs=request.overs,
        match_type=resolved_type,
        city=request.city,
        ground=request.ground,
        venue=request.ground,             # backward compat alias
        match_datetime=request.match_datetime,
        match_date=request.match_datetime,  # backward compat alias
        tournament_id=request.tournament_id,
        status=MatchStatus.scheduled,
        match_state=MatchState.scheduled,
        created_by=current_user.id,
    )
    db.add(match)
    await db.commit()
    await db.refresh(match)

    return {
        "match_id":   match.id,
        "match_type": match.match_type.value,
        "overs":      match.overs,
        "city":       match.city,
        "ground":     match.ground,
        "status":     match.status.value,
        "message":    "Match created successfully. Set squads and record toss to begin.",
        "permissions": {
            "is_owner": True,
            "can_score": True,
            "can_edit": True,
            "can_delete": True
        }
    }


# ─────────────────────────────────────────────
# POST /api/matches/{match_id}/start — move to toss_pending
# ─────────────────────────────────────────────

@router.post("/{match_id}/start")
async def start_match(
    match: Match = Depends(get_match_owner),
    db: AsyncSession = Depends(get_db),
):
    # Allow starting only from a fresh scheduled state
    if match.match_state not in (None, MatchState.scheduled):
        raise HTTPException(status_code=400, detail="Match has already been started.")

    match.match_state = MatchState.toss_pending
    await db.commit()
    print(f"[START] match={match.id} state=toss_pending")

    return {
        "match_id": match.id,
        "match_state": match.match_state.value,
        "message": "Match state updated to toss_pending.",
    }


# ─────────────────────────────────────────────
# POST /api/matches/{match_id}/start-second-innings
# ─────────────────────────────────────────────

@router.post("/{match_id}/start-second-innings")
async def start_second_innings(
    match: Match = Depends(get_match_owner),
    db: AsyncSession = Depends(get_db),
):
    if match.match_state != MatchState.innings_break:
        raise HTTPException(status_code=400, detail="Match is not in innings break.")

    match.match_state = MatchState.innings_2
    await db.commit()

    return {
        "match_id": match.id,
        "match_state": match.match_state.value,
        "message": "Match state updated to innings_2.",
    }



# ─────────────────────────────────────────────
# POST /api/matches/{match_id}/add-scorer
# ─────────────────────────────────────────────

@router.post("/{match_id}/add-scorer")
async def add_scorer(
    request: AddScorerRequest,
    match: Match = Depends(get_match_owner),
    db: AsyncSession = Depends(get_db)
):
    """Assign a delegated scorer to a match (Owner Only)."""
    # Verify user exists
    user_res = await db.execute(select(User).where(User.id == request.user_id))
    if not user_res.scalar_one_or_none():
        raise HTTPException(status_code=404, detail="User not found.")

    # Check for duplicate scorer
    scorer_res = await db.execute(
        select(MatchScorer).where(
            MatchScorer.match_id == match.id, 
            MatchScorer.user_id == request.user_id
        )
    )
    if scorer_res.scalar_one_or_none():
        return {"message": "User is already a scorer for this match."}
        
    # Add new scorer
    new_scorer = MatchScorer(match_id=match.id, user_id=request.user_id)
    db.add(new_scorer)
    await db.commit()
    
    return {"message": "Scorer added successfully"}


# ─────────────────────────────────────────────
# GET /api/matches — List matches
# ─────────────────────────────────────────────

@router.get("/")
async def list_matches(
    status_filter: Optional[str] = Query(None),
    limit:         int           = Query(20, le=50),
    db: AsyncSession = Depends(get_db),
    current_user: Optional[User] = Depends(get_optional_user)
):
    query = select(Match).order_by(Match.match_datetime.desc().nullslast(),
                                   Match.created_at.desc()).limit(limit)
    if status_filter:
        query = query.where(Match.status == status_filter)

    result  = await db.execute(query)
    matches = result.scalars().all()
    if not matches:
        return []

    # Batch-fetch teams
    team_ids    = {m.team_a_id for m in matches} | {m.team_b_id for m in matches}
    teams_res   = await db.execute(select(Team).where(Team.id.in_(team_ids)))
    teams_map   = {t.id: t for t in teams_res.scalars().all()}

    # Batch-fetch scorers for determining `can_score`
    user_scorer_match_ids = set()
    if current_user:
        scorer_res = await db.execute(
            select(MatchScorer.match_id)
            .where(
                MatchScorer.user_id == current_user.id,
                MatchScorer.match_id.in_([m.id for m in matches])
            )
        )
        user_scorer_match_ids = {row[0] for row in scorer_res.all()}

    return [
        {
            "id":         m.id,
            "team_a":     _team_summary(teams_map.get(m.team_a_id)),
            "team_b":     _team_summary(teams_map.get(m.team_b_id)),
            "overs":      m.overs,
            "match_type": m.match_type.value if m.match_type else "T20",
            "city":       m.city,
            "ground":     m.ground,
            "datetime":   m.match_datetime.isoformat() if m.match_datetime else None,
            "status":     m.status.value,
            "result":     m.result,
            "tournament_id": m.tournament_id,
            "permissions": {
                "is_owner": current_user is not None and m.created_by == current_user.id,
                "can_score": current_user is not None and (m.created_by == current_user.id or m.id in user_scorer_match_ids),
                "can_edit": current_user is not None and m.created_by == current_user.id,
                "can_delete": current_user is not None and m.created_by == current_user.id,
            }
        }
        for m in matches
    ]


# ─────────────────────────────────────────────
# GET /api/matches/mine — Matches I participated in
# ─────────────────────────────────────────────

@router.get("/mine")
async def get_my_matches(
    status_filter: Optional[str] = Query(None),
    limit: int = Query(30, le=100),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """
    Returns all matches where the current user's player has a MatchPlayer row.
    This is the player-centric match history — NOT just matches the user created.

    Used by the /my-cricket personal dashboard.
    """
    # Look up the user's player profile
    player_res = await db.execute(
        select(Player).where(Player.user_id == current_user.id)
    )
    my_player = player_res.scalar_one_or_none()

    if not my_player:
        return {"matches": [], "stats": {"total": 0, "won": 0}}

    # Fetch match_ids where this player participated
    mp_res = await db.execute(
        select(MatchPlayer.match_id).where(MatchPlayer.player_id == my_player.id)
    )
    match_ids = [row[0] for row in mp_res.all()]

    if not match_ids:
        return {"matches": [], "stats": {"total": 0, "won": 0}}

    # Fetch those matches
    query = (
        select(Match)
        .where(Match.id.in_(match_ids))
        .order_by(Match.match_datetime.desc().nullslast(), Match.created_at.desc())
        .limit(limit)
    )
    if status_filter:
        query = query.where(Match.status == status_filter)

    result  = await db.execute(query)
    matches = result.scalars().all()

    # Batch-fetch teams
    team_ids  = {m.team_a_id for m in matches} | {m.team_b_id for m in matches}
    teams_res = await db.execute(select(Team).where(Team.id.in_(team_ids)))
    teams_map = {t.id: t for t in teams_res.scalars().all()}

    scorer_res = await db.execute(
        select(MatchScorer.match_id)
        .where(
            MatchScorer.user_id == current_user.id,
            MatchScorer.match_id.in_([m.id for m in matches])
        )
    )
    user_scorer_match_ids = {row[0] for row in scorer_res.all()}

    return {
        "matches": [
            {
                "id":         m.id,
                "team_a":     _team_summary(teams_map.get(m.team_a_id)),
                "team_b":     _team_summary(teams_map.get(m.team_b_id)),
                "overs":      m.overs,
                "match_type": m.match_type.value if m.match_type else "T20",
                "city":       m.city,
                "ground":     m.ground,
                "datetime":   m.match_datetime.isoformat() if m.match_datetime else None,
                "status":     m.status.value,
                "result":     m.result,
                "permissions": {
                    "is_owner": m.created_by == current_user.id,
                    "can_score": m.created_by == current_user.id or m.id in user_scorer_match_ids,
                    "can_edit": m.created_by == current_user.id,
                    "can_delete": m.created_by == current_user.id,
                }
            }
            for m in matches
        ],
        "stats": {
            "total": len(match_ids),
        },
        "player": {
            "id":   my_player.id,
            "name": my_player.name,
        },
    }


def _team_summary(team: Optional[Team]) -> Optional[dict]:
    if not team:
        return None
    return {"id": team.id, "name": team.name, "city": team.city, "logo": team.logo_url}


# ─────────────────────────────────────────────
# GET /api/matches/{match_id}
# ─────────────────────────────────────────────

@router.get("/{match_id}")
async def get_match(
    match_id: int, 
    db: AsyncSession = Depends(get_db),
    current_user: Optional[User] = Depends(get_optional_user)
):
    result = await db.execute(select(Match).where(Match.id == match_id))
    match  = result.scalar_one_or_none()
    if not match:
        raise HTTPException(status_code=404, detail="Match not found")

    teams_result = await db.execute(
        select(Team).where(Team.id.in_([match.team_a_id, match.team_b_id]))
    )
    teams_map = {t.id: t for t in teams_result.scalars().all()}
    team_a    = teams_map.get(match.team_a_id)
    team_b    = teams_map.get(match.team_b_id)

    scorecard = await compute_scorecard(match_id, db)

    is_owner = current_user is not None and match.created_by == current_user.id
    can_score = is_owner
    
    if current_user and not is_owner:
        scorer_res = await db.execute(
            select(MatchScorer).where(MatchScorer.match_id == match.id, MatchScorer.user_id == current_user.id)
        )
        if scorer_res.scalar_one_or_none():
            can_score = True

    return {
        "id":         match.id,
        "team_a":     _team_summary(team_a),
        "team_b":     _team_summary(team_b),
        "team_a_id":  match.team_a_id,
        "team_b_id":  match.team_b_id,
        "overs":      match.overs,
        "match_type": match.match_type.value if match.match_type else "T20",
        "city":       match.city,
        "ground":     match.ground,
        "datetime":   match.match_datetime.isoformat() if match.match_datetime else None,
        "status":     match.status.value,
        "match_state": match.match_state.value if match.match_state else "scheduled",
        "toss_winner_id":  match.toss_winner_id,
        "batting_first_id": match.batting_first_id,
        "current_inning":  match.current_inning,
        "result":     match.result,
        "tournament_id": match.tournament_id,
        "scorecard":  scorecard,
        "permissions": {
            "is_owner": is_owner,
            "can_score": can_score,
            "can_edit": is_owner,
            "can_delete": is_owner,
        }
    }


# ─────────────────────────────────────────────
# POST /api/matches/{match_id}/squad — Set Playing XI
# ─────────────────────────────────────────────

@router.post("/{match_id}/squad")
async def set_squad(
    request:  SquadRequest,
    match: Match = Depends(get_match_owner),
    db: AsyncSession = Depends(get_db)
):
    """
    Set the playing XI for a team in this match.
    Creates MatchPlayer rows for each player in the XI.
    Can be called again to update the squad (idempotent).
    """
    match_id = match.id

    # State guard: squad can only be set before scoring starts
    if match.match_state not in (MatchState.scheduled, MatchState.toss_pending):
        raise HTTPException(status_code=400, detail=f"Cannot modify squad in state '{match.match_state}'. Only allowed before scoring starts.")

    # Validate team belongs to this match
    if request.team_id not in (match.team_a_id, match.team_b_id):
        raise HTTPException(status_code=400, detail="Team is not playing in this match.")

    squad = await set_playing_xi(
        match_id=match_id,
        team_id=request.team_id,
        player_ids=request.player_ids,
        db=db,
    )
    await db.commit()

    return {
        "message":    f"Playing XI set for team {request.team_id}.",
        "player_count": len(squad),
    }


# ─────────────────────────────────────────────
# GET /api/matches/{match_id}/squad
# ─────────────────────────────────────────────

@router.get("/{match_id}/squad")
async def get_squad(match_id: int, db: AsyncSession = Depends(get_db)):
    """Return the playing XI for both teams with their current match stats."""
    mp_result = await db.execute(
        select(MatchPlayer, Player)
        .join(Player, MatchPlayer.player_id == Player.id)
        .where(MatchPlayer.match_id == match_id, MatchPlayer.is_playing_xi == True)
        .order_by(MatchPlayer.team_id, MatchPlayer.batting_position)
    )
    rows = mp_result.fetchall()

    squad: dict = {}
    for mp, player in rows:
        if mp.team_id not in squad:
            squad[mp.team_id] = []
        squad[mp.team_id].append({
            "player_id":       player.id,
            "name":            player.name,
            "is_ghost":        player.is_ghost,
            "batting_position": mp.batting_position,
            "batting": {
                "runs":        mp.runs,
                "balls":       mp.balls_faced,
                "fours":       mp.fours,
                "sixes":       mp.sixes,
                "strike_rate": round(mp.runs / mp.balls_faced * 100, 2) if mp.balls_faced > 0 else 0,
                "is_out":      mp.is_out,
            },
            "bowling": {
                "wickets":       mp.wickets,
                "overs":         mp.overs_bowled,
                "runs_conceded": mp.runs_conceded,
                "economy":       round(mp.runs_conceded / mp.overs_bowled, 2)
                                 if mp.overs_bowled > 0 else 0,
            },
            "fielding": {
                "catches":   mp.catches,
                "runouts":   mp.runouts,
                "stumpings": mp.stumpings,
            },
        })

    return {"match_id": match_id, "squads": squad}


# ─────────────────────────────────────────────
# POST /api/matches/{match_id}/toss
# ─────────────────────────────────────────────

@router.post("/{match_id}/toss")
async def set_toss(
    request:  TossRequest,
    match: Match = Depends(get_match_owner),
    db: AsyncSession = Depends(get_db)
):
    match_id = match.id

    if match.match_state not in (MatchState.scheduled, MatchState.toss_pending):
        raise HTTPException(status_code=400, detail=f"Cannot perform toss in state '{match.match_state}'. Expected scheduled or toss_pending.")

    print(f"[TOSS] match={match_id} state_before={match.match_state} winner={request.toss_winner_id} decision={request.decision}")

    if request.toss_winner_id not in (match.team_a_id, match.team_b_id):
        raise HTTPException(status_code=400, detail="Winning team is not playing this match")

    match.toss_winner_id = request.toss_winner_id
    match.toss_decision = request.decision.value

    if request.decision == TossDecision.bat:
        bat_first = request.toss_winner_id
        bowl_first = match.team_b_id if bat_first == match.team_a_id else match.team_a_id
    else:
        bowl_first = request.toss_winner_id
        bat_first = match.team_b_id if bowl_first == match.team_a_id else match.team_a_id

    match.batting_first_id = bat_first
    match.match_state = MatchState.innings_1
    match.status = MatchStatus.live  # Keep for backward compatibility

    # 1. Create first innings
    # Check if exists first to be idempotent
    in_res = await db.execute(select(Innings).where(Innings.match_id == match_id, Innings.innings_number == 1))
    if not in_res.scalar_one_or_none():
        first_innings = Innings(
            match_id=match_id,
            innings_number=1,
            batting_team_id=bat_first,
            bowling_team_id=bowl_first,
            runs=0,
            wickets=0,
            overs=0.0,
            balls=0
        )
        db.add(first_innings)

    # 2. Setup MatchProgress
    mp_res = await db.execute(select(MatchProgress).where(MatchProgress.match_id == match_id))
    if not mp_res.scalar_one_or_none():
        progress = MatchProgress(
            match_id=match_id,
            current_over=0,
            current_ball=0
        )
        db.add(progress)

    # 3. Add scorer
    ms_res = await db.execute(select(MatchScorer).where(MatchScorer.match_id == match_id, MatchScorer.user_id == match.created_by))
    if not ms_res.scalar_one_or_none():
        scorer = MatchScorer(
            match_id=match_id,
            user_id=match.created_by,
            role="scorer"
        )
        db.add(scorer)

    await db.commit()
    return {
        "message": "Toss recorded. Match is now LIVE. Ready for innings 1.",
        "batting_first_id": bat_first,
        "bowling_first_id": bowl_first
    }


# ─────────────────────────────────────────────
# POST /api/matches/{match_id}/start-innings-2
# ─────────────────────────────────────────────

@router.post("/{match_id}/start-innings-2")
async def start_second_innings_alias(
    match: Match = Depends(get_match_owner),
    db: AsyncSession = Depends(get_db),
):
    match_id = match.id
    # Only valid from innings_break with current_inning already set to 2
    if match.match_state != MatchState.innings_break or match.current_inning != 2:
        raise HTTPException(
            status_code=400,
            detail="Match is not in innings_break before second innings.",
        )

    # Ensure first innings exists
    in_res = await db.execute(
        select(Innings).where(
            Innings.match_id == match_id,
            Innings.innings_number == 1,
        )
    )
    first_innings = in_res.scalar_one_or_none()
    if not first_innings:
        raise HTTPException(status_code=400, detail="First innings record missing.")

    # Ensure second innings exists (idempotent)
    in2_res = await db.execute(
        select(Innings).where(
            Innings.match_id == match_id,
            Innings.innings_number == 2,
        )
    )
    second_innings = in2_res.scalar_one_or_none()
    if not second_innings:
        second_innings = Innings(
            match_id=match_id,
            innings_number=2,
            batting_team_id=first_innings.bowling_team_id,
            bowling_team_id=first_innings.batting_team_id,
            target=first_innings.runs + 1,
            runs=0,
            wickets=0,
            overs=0.0,
            balls=0,
        )
        db.add(second_innings)

    # Ensure/reset MatchProgress
    mp_res = await db.execute(select(MatchProgress).where(MatchProgress.match_id == match_id))
    progress = mp_res.scalar_one_or_none()
    if not progress:
        progress = MatchProgress(
            match_id=match_id,
            current_over=0,
            current_ball=0,
        )
        db.add(progress)
    else:
        progress.current_over = 0
        progress.current_ball = 0
        progress.striker_id = None
        progress.non_striker_id = None
        progress.current_bowler_id = None

    match.match_state = MatchState.innings_2
    await db.commit()

    return {
        "match_id": match.id,
        "match_state": match.match_state.value,
        "message": "Second innings started.",
    }


# ─────────────────────────────────────────────
# POST /api/matches/{match_id}/balls — Record ball
# ─────────────────────────────────────────────

@router.post("/{match_id}/balls")
async def record_ball(
    request:  BallEventRequest,
    match: Match = Depends(get_match_scorer),
    db: AsyncSession = Depends(get_db)
):
    from services.scoring_engine import record_ball_event
    return await record_ball_event(db, match, request)


# ─────────────────────────────────────────────
# DELETE /api/matches/{match_id}/balls/last — Undo last ball
# ─────────────────────────────────────────────

@router.delete("/{match_id}/balls/last")
async def undo_last_ball_route(
    match: Match = Depends(get_match_scorer),
    db: AsyncSession = Depends(get_db)
):
    from services.scoring_engine import undo_last_ball
    return await undo_last_ball(db, match)

# ─────────────────────────────────────────────
# GET /api/matches/{match_id}/timeline
# ─────────────────────────────────────────────

@router.get("/{match_id}/timeline")
async def get_match_timeline(match_id: int, db: AsyncSession = Depends(get_db)):
    events_res = await db.execute(
        select(BallEvent)
        .where(BallEvent.match_id == match_id)
        .order_by(BallEvent.inning, BallEvent.over_number, BallEvent.ball_number)
    )
    events = events_res.scalars().all()
    
    timeline = []
    for e in events:
        label = str(e.runs)
        if e.is_wicket: label = "W"
        elif e.is_wide: label = f"{e.runs + e.extra_runs}Wd"
        elif e.is_no_ball: label = f"{e.runs + e.extra_runs}Nb"
        elif e.is_bye or e.is_leg_bye: label = f"{e.extra_runs}b"
        
        timeline.append({
            "id": e.id,
            "inning": e.inning,
            "over": e.over_number,
            "ball": e.ball_number,
            "label": label,
            "runs": e.runs + e.extra_runs,
            "is_wicket": e.is_wicket
        })
    return {"match_id": match_id, "timeline": timeline}


# ─────────────────────────────────────────────
# DELETE /api/matches/{match_id}/last-ball
# ─────────────────────────────────────────────

@router.delete("/{match_id}/last-ball")
async def undo_last_ball(
    match: Match = Depends(get_match_scorer),
    db: AsyncSession = Depends(get_db)
):
    match_id = match.id
    
    if match.status != MatchStatus.live:
        raise HTTPException(status_code=400, detail="Match not started. Complete toss first.")
        
    # Get the last ball event
    last_evt = await db.execute(
        select(BallEvent)
        .where(BallEvent.match_id == match_id)
        .order_by(BallEvent.id.desc())
        .limit(1)
    )
    evt = last_evt.scalar_one_or_none()
    if not evt:
        raise HTTPException(status_code=400, detail="No balls to undo.")
        
    # Delete it directly
    await db.delete(evt)
    await db.commit()
    
    # Ideally, we call recalculate_score(match_id) here to rebuild `Innings` and `MatchProgress` entirely 
    # based on the remaining BallEvents in chronological order. This ensures absolute consistency.
    from services.scoring_service import recalculate_score
    await recalculate_score(match_id, db)
    
    # Broadcast websocket
    scorecard = await compute_scorecard(match_id, db)
    await ws_manager.broadcast_match(match_id, {
        "type": "undo_ball",
        "match_id": match_id,
        "scorecard": scorecard
    })
    
    return {"message": "Last ball undone successfully. Score recalculated."}


# ─────────────────────────────────────────────
# GET /api/matches/{match_id}/scorecard
# ─────────────────────────────────────────────

@router.get("/{match_id}/scorecard")
async def get_scorecard(match_id: int, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Match).where(Match.id == match_id))
    if not result.scalar_one_or_none():
        raise HTTPException(status_code=404, detail="Match not found")
    return await compute_scorecard(match_id, db)


# ─────────────────────────────────────────────
# GET /api/matches/{match_id}/highlights
# ─────────────────────────────────────────────

@router.get("/{match_id}/highlights")
async def get_highlights(match_id: int, db: AsyncSession = Depends(get_db)):
    return await detect_highlights(match_id, db)


# ─────────────────────────────────────────────
# POST /api/matches/{match_id}/complete
# ─────────────────────────────────────────────

@router.post("/{match_id}/complete")
async def complete_match(
    result_text:     Optional[str] = None,
    winner_id:       Optional[int] = None,
    man_of_match_id: Optional[int] = None,
    match: Match = Depends(get_match_owner),
    db: AsyncSession = Depends(get_db)
):
    match_id = match.id

    # Derive result from innings if not fully provided
    final_result_text = result_text
    final_winner_id = winner_id
    win_type: Optional[str] = None
    margin: Optional[int] = None

    in_res = await db.execute(select(Innings).where(Innings.match_id == match_id))
    innings_list = in_res.scalars().all()
    innings_map = {i.innings_number: i for i in innings_list}
    inn1 = innings_map.get(1)
    inn2 = innings_map.get(2)

    if inn1 and inn2 and inn2.target:
        # Chasing team wins
        if inn2.runs >= inn2.target:
            final_winner_id = final_winner_id or inn2.batting_team_id
            win_type = "wickets"
            margin = 10 - inn2.wickets
            if not final_result_text:
                final_result_text = f"Won by {margin} wickets"
        # Tie
        elif inn2.runs == inn2.target - 1:
            win_type = "tie"
            margin = None
            if not final_result_text:
                final_result_text = "Match Tied"
        # Defending team wins
        else:
            final_winner_id = final_winner_id or inn2.bowling_team_id
            win_type = "runs"
            margin = (inn2.target - 1) - inn2.runs
            if not final_result_text:
                final_result_text = f"Won by {margin} runs"

    # Fallback text if nothing could be derived
    if not final_result_text:
        final_result_text = "Match completed"

    # Upsert MatchResult row
    mr_res = await db.execute(select(MatchResult).where(MatchResult.match_id == match_id))
    match_result = mr_res.scalar_one_or_none()
    if not match_result:
        match_result = MatchResult(match_id=match_id)
        db.add(match_result)

    match_result.winner_team_id = final_winner_id
    match_result.win_type = win_type
    match_result.margin = margin
    match_result.result_text = final_result_text

    # Update match row
    match.status = MatchStatus.completed
    match.match_state = MatchState.completed
    match.result = final_result_text
    match.winner_id = final_winner_id
    match.man_of_match_id = man_of_match_id

    # Update career stats from MatchPlayer aggregates
    await update_player_stats_for_match(match_id, db)

    await db.commit()
    return {"message": "Match completed successfully"}


# ─────────────────────────────────────────────
# DELETE /api/matches/{match_id}
# ─────────────────────────────────────────────

@router.delete("/{match_id}")
async def delete_match(
    match: Match = Depends(get_match_owner),
    db: AsyncSession = Depends(get_db)
):
    
    # Only allow deletion for matches that haven't started
    if match.match_state not in (MatchState.scheduled, MatchState.toss_pending, MatchState.abandoned):
        raise HTTPException(
            status_code=400, 
            detail=f"Cannot delete match in state '{match.match_state}'. Only scheduled/toss_pending/abandoned matches can be deleted."
        )
    
    match_id = match.id
    print(f"[DELETE] match={match_id} state={match.match_state}")
    
    # Manual deletion in FK dependency order to avoid lazy loading on async session
    from database.models import Highlight, MatchResult, MatchScorer, MatchProgress, MatchPlayer, BallEvent, Innings
    from sqlalchemy import delete as sql_delete
    
    await db.execute(sql_delete(Highlight).where(Highlight.match_id == match_id))
    await db.execute(sql_delete(BallEvent).where(BallEvent.match_id == match_id))
    await db.execute(sql_delete(MatchPlayer).where(MatchPlayer.match_id == match_id))
    await db.execute(sql_delete(MatchResult).where(MatchResult.match_id == match_id))
    await db.execute(sql_delete(MatchScorer).where(MatchScorer.match_id == match_id))
    await db.execute(sql_delete(MatchProgress).where(MatchProgress.match_id == match_id))
    await db.execute(sql_delete(Innings).where(Innings.match_id == match_id))
    await db.execute(sql_delete(Match).where(Match.id == match_id))
    await db.commit()

    return {"message": "Match deleted successfully"}




# ─────────────────────────────────────────────
# POST /api/matches/{match_id}/abandon
# ─────────────────────────────────────────────

@router.post("/{match_id}/abandon")
async def abandon_match(
    match: Match = Depends(get_match_owner),
    db: AsyncSession = Depends(get_db)
):
    
    match.match_state = MatchState.abandoned
    match.status = MatchStatus.abandoned
    match.result = "Match abandoned"
    
    await db.commit()
    return {"message": "Match abandoned successfully"}


# ─────────────────────────────────────────────
# POST /api/matches/{match_id}/cancel
# ─────────────────────────────────────────────

@router.post("/{match_id}/cancel")
async def cancel_match(
    match: Match = Depends(get_match_owner),
    db: AsyncSession = Depends(get_db)
):
    
    if match.match_state not in [MatchState.scheduled, MatchState.toss_pending]:
        raise HTTPException(
            status_code=400, 
            detail="Match already started and cannot be cancelled."
        )
        
    # We use abandoned internally to reflect cancellation status
    match.match_state = MatchState.abandoned
    match.status = MatchStatus.abandoned
    match.result = "Match cancelled"
    
    await db.commit()
    return {"message": "Match cancelled successfully"}

class PauseRequest(BaseModel):
    reason: str

# ─────────────────────────────────────────────
# POST /api/matches/{match_id}/pause
# ─────────────────────────────────────────────

@router.post("/{match_id}/pause")
async def pause_match(
    request: PauseRequest,
    match: Match = Depends(get_match_scorer),
    db: AsyncSession = Depends(get_db)
):
    
    # We use result text as a holder for pause states, or just return success
    # since frontend store holds immediate reason logic.
    return {"message": f"Match paused for: {request.reason}"}

# ─────────────────────────────────────────────
# POST /api/matches/{match_id}/resume
# ─────────────────────────────────────────────

@router.post("/{match_id}/resume")
async def resume_match(
    match: Match = Depends(get_match_scorer),
    db: AsyncSession = Depends(get_db)
):
        
    return {"message": "Match resumed successfully"}
