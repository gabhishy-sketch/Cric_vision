"""
api/players.py

Player management endpoints.

Key behaviors:
- Captains can create ghost players (name + phone only, no user account needed)
- Players can be searched by name or phone (for team-building UI)
- Full player profile with career stats is available per player
- Ghost players show stats from matches even before they register
"""

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from pydantic import BaseModel
from typing import Optional, List

from database.connection import get_db
from database.models import Player, BallEvent, Match, TeamPlayer, Team, User, MatchPlayer
from auth.dependencies import get_current_user
from services.player_service import create_ghost_player, search_players
from services.scoring_service import get_player_batting_stats, get_player_bowling_stats

router = APIRouter(prefix="/api/players", tags=["players"])


# ─────────────────────────────────────────────
# Schemas
# ─────────────────────────────────────────────

class GhostPlayerRequest(BaseModel):
    """Captain adds a player using only name + phone — no account required."""
    name:          str
    phone:         str
    player_role:   Optional[str] = "all_rounder"
    batting_style: Optional[str] = None
    bowling_style: Optional[str] = None
    city:          Optional[str] = None


# ─────────────────────────────────────────────
# POST /api/players — Create ghost player
# ─────────────────────────────────────────────

@router.post("/", status_code=201)
async def add_player(
    request: GhostPlayerRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """
    Captain adds a player to the platform using name + phone.

    If the player is already registered → returns their existing record.
    If not registered → creates a ghost player (user_id=NULL).
    Ghost players accumulate stats and are linked when they register.
    """
    player = await create_ghost_player(
        name=request.name,
        phone=request.phone,
        created_by_user_id=current_user.id,
        db=db,
        player_role=request.player_role,
        batting_style=request.batting_style,
        bowling_style=request.bowling_style,
        city=request.city,
    )
    await db.commit()
    await db.refresh(player)

    return {
        "id":            player.id,
        "name":          player.name,
        "phone":         player.phone,
        "is_ghost":      player.is_ghost,
        "is_registered": player.is_registered,
        "player_role":   player.player_role.value,
        "message":       "Player added. They can claim their stats when they register with this phone number."
                         if player.is_ghost else "Player already registered.",
    }


# ─────────────────────────────────────────────
# GET /api/players/search — Search by name or phone
# ─────────────────────────────────────────────

@router.get("/search")
async def search(
    q: str = Query(..., min_length=2, description="Name or phone number to search"),
    include_ghosts: bool = Query(True),
    limit: int = Query(20, le=50),
    db: AsyncSession = Depends(get_db)
):
    """
    Search players by name (partial) or phone number.
    Used by captain when adding players to team or selecting playing XI.
    """
    players = await search_players(q, db, limit=limit, include_ghosts=include_ghosts)
    return [
        {
            "id":            p.id,
            "name":          p.name,
            "phone":         p.phone,
            "is_ghost":      p.is_ghost,
            "is_registered": p.is_registered,
            "player_role":   p.player_role.value,
            "city":          p.city,
            "profile_photo": p.profile_photo,
            "rank_score":    round(p.composite_rank_score, 2),
        }
        for p in players
    ]


# ─────────────────────────────────────────────
# GET /api/players/ranking
# ─────────────────────────────────────────────

@router.get("/ranking")
async def get_player_rankings(
    limit: int = Query(50, le=100),
    db: AsyncSession = Depends(get_db)
):
    result = await db.execute(
        select(Player)
        .where(Player.is_registered == True)   # only registered players in rankings
        .order_by(Player.composite_rank_score.desc())
        .limit(limit)
    )
    players = result.scalars().all()
    return [
        {
            "rank":          i + 1,
            "player_id":     p.id,
            "name":          p.name,
            "role":          p.player_role.value,
            "classification": p.player_classification,
            "rank_score":    round(p.composite_rank_score, 2),
            "profile_photo": p.profile_photo,
        }
        for i, p in enumerate(players)
    ]


# ─────────────────────────────────────────────
# GET /api/players/{player_id}
# ─────────────────────────────────────────────

@router.get("/{player_id}")
async def get_player(player_id: int, db: AsyncSession = Depends(get_db)):
    """
    Full player profile with career stats.
    Works for ghost players too — stats are available even before registration.
    """
    result = await db.execute(select(Player).where(Player.id == player_id))
    player = result.scalar_one_or_none()
    if not player:
        raise HTTPException(status_code=404, detail="Player not found")

    batting_stats = await get_player_batting_stats(player_id, db)
    bowling_stats = await get_player_bowling_stats(player_id, db)

    # Get teams this player belongs to
    teams_result = await db.execute(
        select(Team).join(TeamPlayer, Team.id == TeamPlayer.team_id)
        .where(TeamPlayer.player_id == player_id)
    )
    teams = teams_result.scalars().all()

    # Get MatchPlayer aggregate stats (fast O(1) read)
    mp_result = await db.execute(
        select(MatchPlayer).where(MatchPlayer.player_id == player_id)
    )
    match_records = mp_result.scalars().all()
    total_matches   = len(match_records)
    total_catches   = sum(m.catches   for m in match_records)
    total_runouts   = sum(m.runouts   for m in match_records)
    total_stumpings = sum(m.stumpings for m in match_records)

    return {
        "id":             player.id,
        "name":           player.name,
        "phone":          player.phone,
        "is_ghost":       player.is_ghost,
        "is_registered":  player.is_registered,
        "role":           player.player_role.value,
        "batting_style":  player.batting_style,
        "bowling_style":  player.bowling_style,
        "city":           player.city,
        "age":            player.age,
        "profile_photo":  player.profile_photo,
        "bio":            player.bio,
        "classification": player.player_classification,
        "rank_score":     player.composite_rank_score,
        "batting":        batting_stats,
        "bowling":        bowling_stats,
        "fielding": {
            "catches":   total_catches,
            "runouts":   total_runouts,
            "stumpings": total_stumpings,
        },
        "teams": [{"id": t.id, "name": t.name, "logo_url": t.logo_url} for t in teams],
    }


# ─────────────────────────────────────────────
# GET /api/players/{player_id}/history
# ─────────────────────────────────────────────

@router.get("/{player_id}/history")
async def get_player_history(
    player_id: int,
    limit: int = Query(20, le=50),
    db: AsyncSession = Depends(get_db)
):
    """
    Per-match history — served directly from MatchPlayer table (fast).
    Ghost players see history from before they registered.
    """
    # Read from MatchPlayer aggregate (no ball event scanning)
    mp_result = await db.execute(
        select(MatchPlayer)
        .where(MatchPlayer.player_id == player_id)
        .order_by(MatchPlayer.match_id.desc())
        .limit(limit)
    )
    match_records = mp_result.scalars().all()

    if not match_records:
        return []

    # Batch-fetch match metadata
    match_ids = [m.match_id for m in match_records]
    matches_result = await db.execute(
        select(Match).where(Match.id.in_(match_ids))
    )
    matches_map = {m.id: m for m in matches_result.scalars().all()}

    return [
        {
            "match_id":  mp.match_id,
            "team_id":   mp.team_id,
            "date":      matches_map[mp.match_id].match_datetime.isoformat()
                         if mp.match_id in matches_map and matches_map[mp.match_id].match_datetime else None,
            "venue":     matches_map[mp.match_id].ground or matches_map[mp.match_id].venue
                         if mp.match_id in matches_map else None,
            "batting": {
                "runs":        mp.runs,
                "balls":       mp.balls_faced,
                "fours":       mp.fours,
                "sixes":       mp.sixes,
                "strike_rate": round(mp.runs / mp.balls_faced * 100, 2)
                               if mp.balls_faced > 0 else 0,
                "is_out":      mp.is_out,
            },
            "bowling": {
                "wickets":      mp.wickets,
                "overs":        mp.overs_bowled,
                "runs_conceded": mp.runs_conceded,
                "economy":      round(mp.runs_conceded / mp.overs_bowled, 2)
                                if mp.overs_bowled > 0 else 0,
            },
            "fielding": {
                "catches":   mp.catches,
                "runouts":   mp.runouts,
                "stumpings": mp.stumpings,
            },
        }
        for mp in match_records
    ]


# ─────────────────────────────────────────────
# GET /api/players/{player_id}/stats
# ─────────────────────────────────────────────

@router.get("/{player_id}/stats")
async def get_player_stats(player_id: int, db: AsyncSession = Depends(get_db)):
    batting  = await get_player_batting_stats(player_id, db)
    bowling  = await get_player_bowling_stats(player_id, db)
    return {"batting": batting, "bowling": bowling}
