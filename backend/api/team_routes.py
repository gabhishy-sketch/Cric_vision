"""
api/teams.py

Team management with simplified creation workflow.

Key behaviors:
- Team creation requires only name + city (captain = current user's player)
- Players can be added by player_id OR phone (ghost player auto-created if needed)
- GET /mine returns teams created by current user (drives match creation flow)
- Match creation flow never blocks — teams can be created inline
"""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, and_
from pydantic import BaseModel
from typing import Optional, List

from database.connection import get_db
from database.models import Team, TeamPlayer, Player, Match, User
from auth.dependencies import get_current_user
from services.scoring_service import get_team_stats
from services.player_service import create_ghost_player

router = APIRouter(prefix="/api/teams", tags=["teams"])


# ─────────────────────────────────────────────
# Schemas
# ─────────────────────────────────────────────

class TeamCreateRequest(BaseModel):
    name:         str
    city:         str                       # required — used to identify teams geographically
    short_name:   Optional[str]  = None
    home_ground:  Optional[str]  = None
    founded_year: Optional[int]  = None
    add_self:     bool           = True     # auto-add captain to team roster


class AddPlayerRequest(BaseModel):
    """Add player by player_id (existing) or phone (auto-creates ghost if needed)."""
    player_id:     Optional[int] = None
    phone:         Optional[str] = None
    name:          Optional[str] = None    # required if adding by phone
    jersey_number: Optional[int] = None
    role:          Optional[str] = "player"


class SetCaptainRequest(BaseModel):
    captain_id:      int
    vice_captain_id: Optional[int] = None


# ─────────────────────────────────────────────
# POST /api/teams — Create team
# ─────────────────────────────────────────────

@router.post("/", status_code=status.HTTP_201_CREATED)
async def create_team(
    request: TeamCreateRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """
    Minimal team creation — only name + city required.
    Captain is automatically set to the current user's player profile.
    """
    # Resolve the current user's player profile to set as captain
    captain_result = await db.execute(
        select(Player).where(Player.user_id == current_user.id)
    )
    captain = captain_result.scalar_one_or_none()

    team = Team(
        name=request.name,
        city=request.city,
        short_name=request.short_name,
        home_ground=request.home_ground,
        founded_year=request.founded_year,
        captain_id=captain.id if captain else None,
        created_by=current_user.id,
    )
    db.add(team)
    await db.flush()   # get team.id

    # Auto-add captain to roster if requested
    if request.add_self and captain:
        tp = TeamPlayer(
            team_id=team.id,
            player_id=captain.id,
            role="captain",
        )
        db.add(tp)

    await db.commit()
    await db.refresh(team)

    return {
        "team_id":    team.id,
        "name":       team.name,
        "city":       team.city,
        "captain_id": team.captain_id,
        "message":    "Team created successfully.",
    }


# ─────────────────────────────────────────────
# GET /api/teams — All teams
# ─────────────────────────────────────────────

@router.get("/")
async def list_teams(db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(Team, func.count(TeamPlayer.id).label("player_count"))
        .outerjoin(TeamPlayer, Team.id == TeamPlayer.team_id)
        .group_by(Team.id)
        .order_by(Team.name)
    )
    rows = result.all()
    return [
        {
            "id":           t.id,
            "name":         t.name,
            "city":         t.city,
            "short_name":   t.short_name,
            "logo_url":     t.logo_url,
            "home_ground":  t.home_ground,
            "player_count": player_count,
        }
        for t, player_count in rows
    ]


# ─────────────────────────────────────────────
# GET /api/teams/mine — Teams created by current user
# ─────────────────────────────────────────────

@router.get("/mine")
async def get_my_teams(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """
    Returns two buckets of teams for the current user:

    my_teams    — teams the user created (owner)
    played_in   — teams where the user's player has a TeamPlayer row
                  but the user is NOT the owner (opponent / invited teams)

    This drives the wizard team selector and the My Cricket page.
    """
    # ── Teams I created ───────────────────────────────────────────────────
    owned_result = await db.execute(
        select(Team, func.count(TeamPlayer.id).label("player_count"))
        .outerjoin(TeamPlayer, Team.id == TeamPlayer.team_id)
        .where(Team.created_by == current_user.id)
        .group_by(Team.id)
        .order_by(Team.created_at.desc())
    )
    owned_rows = owned_result.all()

    # ── Teams I have played in (via player record) ───────────────────────
    # Resolve current user's player profile first
    player_result = await db.execute(
        select(Player).where(Player.user_id == current_user.id)
    )
    my_player = player_result.scalar_one_or_none()

    played_in_rows = []
    if my_player:
        played_result = await db.execute(
            select(Team, func.count(TeamPlayer.id).label("player_count"))
            .join(TeamPlayer, Team.id == TeamPlayer.team_id)
            .where(
                TeamPlayer.player_id == my_player.id,   # user played in this team
                Team.created_by != current_user.id,     # but doesn't own it
            )
            .group_by(Team.id)
            .order_by(Team.name)
        )
        played_in_rows = played_result.all()


    def _serialize(t: Team, player_count: int) -> dict:
        return {
            "id":           t.id,
            "name":         t.name,
            "city":         t.city,
            "short_name":   t.short_name,
            "logo_url":     t.logo_url,
            "player_count": player_count,
        }

    my_teams    = [_serialize(t, pc) for t, pc in owned_rows]
    played_in   = [_serialize(t, pc) for t, pc in played_in_rows]

    return {
        "my_teams":        my_teams,
        "played_in":       played_in,
        # Flat combined list for backward compat (wizard uses this)
        "teams":           my_teams,
        "can_create_match": len(owned_rows) >= 2,
        "message":         "Create at least 2 teams to start a match." if len(owned_rows) < 2 else "",
    }



# ─────────────────────────────────────────────
# GET /api/teams/{team_id}
# ─────────────────────────────────────────────

@router.get("/{team_id}")
async def get_team(team_id: int, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Team).where(Team.id == team_id))
    team = result.scalar_one_or_none()
    if not team:
        raise HTTPException(status_code=404, detail="Team not found")

    players_result = await db.execute(
        select(Player, TeamPlayer.jersey_number, TeamPlayer.role)
        .join(TeamPlayer, Player.id == TeamPlayer.player_id)
        .where(TeamPlayer.team_id == team_id)
    )
    players = players_result.fetchall()

    captain = None
    if team.captain_id:
        cap_result = await db.execute(select(Player).where(Player.id == team.captain_id))
        captain = cap_result.scalar_one_or_none()

    stats = await get_team_stats(team_id, db)

    return {
        "id":          team.id,
        "name":        team.name,
        "city":        team.city,
        "short_name":  team.short_name,
        "logo_url":    team.logo_url,
        "home_ground": team.home_ground,
        "founded_year": team.founded_year,
        "captain":     {"id": captain.id, "name": captain.name} if captain else None,
        "players": [
            {
                "id":            p.id,
                "name":          p.name,
                "role":          p.player_role.value,
                "team_role":     roster_role,
                "classification": p.player_classification,
                "jersey_number": jersey,
                "profile_photo": p.profile_photo,
                "is_ghost":      p.is_ghost,
                "is_registered": p.is_registered,
            }
            for p, jersey, roster_role in players
        ],
        "stats": stats,
    }


# ─────────────────────────────────────────────
# POST /api/teams/{team_id}/players — Add player
# ─────────────────────────────────────────────

@router.post("/{team_id}/players")
async def add_player_to_team(
    team_id: int,
    request: AddPlayerRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """
    Add a player to a team.

    Two modes:
    1. By player_id → add existing player record
    2. By phone     → auto-create ghost player (if not exists), then add to team

    This enables a captain to build a full roster even before players register.
    """
    team_result = await db.execute(select(Team).where(Team.id == team_id))
    team = team_result.scalar_one_or_none()
    if not team:
        raise HTTPException(status_code=404, detail="Team not found")

    # ── Resolve the player to add ──────────────────────────────────────────
    player_id = request.player_id

    if player_id is None and request.phone:
        # Add by phone — create ghost player if doesn't exist
        if not request.name:
            raise HTTPException(
                status_code=422,
                detail="Player name is required when adding by phone number."
            )
        ghost = await create_ghost_player(
            name=request.name,
            phone=request.phone,
            created_by_user_id=current_user.id,
            db=db,
        )
        player_id = ghost.id

    if player_id is None:
        raise HTTPException(
            status_code=422,
            detail="Provide either player_id or phone to add a player."
        )

    # ── Check player exists ────────────────────────────────────────────────
    player_result = await db.execute(select(Player).where(Player.id == player_id))
    if not player_result.scalar_one_or_none():
        raise HTTPException(status_code=404, detail="Player not found")

    # ── Prevent duplicates ─────────────────────────────────────────────────
    existing = await db.execute(
        select(TeamPlayer).where(
            and_(TeamPlayer.team_id == team_id, TeamPlayer.player_id == player_id)
        )
    )
    if existing.scalar_one_or_none():
        raise HTTPException(status_code=400, detail="Player is already in this team.")

    tp = TeamPlayer(
        team_id=team_id,
        player_id=player_id,
        jersey_number=request.jersey_number,
        role=request.role or "player",
    )
    db.add(tp)
    await db.commit()
    return {"message": "Player added to team successfully.", "player_id": player_id}


# ─────────────────────────────────────────────
# PUT /api/teams/{team_id}/captain
# ─────────────────────────────────────────────

@router.put("/{team_id}/captain")
async def set_captain(
    team_id: int,
    request: SetCaptainRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    result = await db.execute(select(Team).where(Team.id == team_id))
    team = result.scalar_one_or_none()
    if not team:
        raise HTTPException(status_code=404, detail="Team not found")
    team.captain_id = request.captain_id
    if request.vice_captain_id:
        team.vice_captain_id = request.vice_captain_id
    await db.commit()
    return {"message": "Captain updated successfully."}


# ─────────────────────────────────────────────
# GET /api/teams/{team_id}/analytics
# ─────────────────────────────────────────────

@router.get("/{team_id}/analytics")
async def get_team_analytics(team_id: int, db: AsyncSession = Depends(get_db)):
    stats = await get_team_stats(team_id, db)
    return stats
