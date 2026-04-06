from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, and_
from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime

from database.connection import get_db
from database.models import Tournament, TournamentTeam, Team, Match, BallEvent, Player, MatchStatus
from auth.dependencies import get_current_user
from database.models import User
from services.tournament_service import (
    calculate_points_table, calculate_leaderboards, generate_fixtures
)

router = APIRouter(prefix="/api/tournaments", tags=["tournaments"])


class TournamentCreateRequest(BaseModel):
    name: str
    format: str = "league"
    description: Optional[str] = None
    start_date: Optional[datetime] = None
    end_date: Optional[datetime] = None
    overs_per_match: int = 20
    venue: Optional[str] = None
    prize_pool: Optional[str] = None


class AddTeamRequest(BaseModel):
    team_id: int


@router.post("/", status_code=status.HTTP_201_CREATED)
async def create_tournament(
    request: TournamentCreateRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    from database.models import TournamentFormat
    fmt_map = {f.value: f for f in TournamentFormat}
    tournament = Tournament(
        name=request.name,
        format=fmt_map.get(request.format, TournamentFormat.league),
        description=request.description,
        start_date=request.start_date,
        end_date=request.end_date,
        overs_per_match=request.overs_per_match,
        venue=request.venue,
        prize_pool=request.prize_pool,
        created_by=current_user.id
    )
    db.add(tournament)
    await db.commit()
    await db.refresh(tournament)
    return {"tournament_id": tournament.id, "name": tournament.name, "message": "Tournament created"}


@router.get("/")
async def list_tournaments(db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(Tournament).where(Tournament.is_active == True).order_by(Tournament.start_date.desc())
    )
    tournaments = result.scalars().all()
    return [
        {
            "id": t.id,
            "name": t.name,
            "format": t.format.value,
            "start_date": t.start_date.isoformat() if t.start_date else None,
            "end_date": t.end_date.isoformat() if t.end_date else None,
            "venue": t.venue,
            "prize_pool": t.prize_pool,
            "logo_url": t.logo_url,
        }
        for t in tournaments
    ]


@router.get("/{tournament_id}")
async def get_tournament(tournament_id: int, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Tournament).where(Tournament.id == tournament_id))
    t = result.scalar_one_or_none()
    if not t:
        raise HTTPException(status_code=404, detail="Tournament not found")

    teams_result = await db.execute(
        select(Team, TournamentTeam).join(TournamentTeam, Team.id == TournamentTeam.team_id)
        .where(TournamentTeam.tournament_id == tournament_id)
    )
    teams = teams_result.fetchall()

    return {
        "id": t.id,
        "name": t.name,
        "format": t.format.value,
        "description": t.description,
        "start_date": t.start_date.isoformat() if t.start_date else None,
        "end_date": t.end_date.isoformat() if t.end_date else None,
        "venue": t.venue,
        "prize_pool": t.prize_pool,
        "overs_per_match": t.overs_per_match,
        "logo_url": t.logo_url,
        "teams": [
            {"id": team.id, "name": team.name, "logo_url": team.logo_url, "points": tt.points}
            for team, tt in teams
        ]
    }


@router.post("/{tournament_id}/teams")
async def add_team_to_tournament(
    tournament_id: int,
    request: AddTeamRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    t_result = await db.execute(select(Tournament).where(Tournament.id == tournament_id))
    if not t_result.scalar_one_or_none():
        raise HTTPException(status_code=404, detail="Tournament not found")

    existing = await db.execute(
        select(TournamentTeam).where(
            and_(TournamentTeam.tournament_id == tournament_id, TournamentTeam.team_id == request.team_id)
        )
    )
    if existing.scalar_one_or_none():
        raise HTTPException(status_code=400, detail="Team already in tournament")

    tt = TournamentTeam(tournament_id=tournament_id, team_id=request.team_id)
    db.add(tt)
    await db.commit()
    return {"message": "Team added to tournament"}


@router.get("/{tournament_id}/fixtures")
async def get_fixtures(tournament_id: int, db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(Match).where(Match.tournament_id == tournament_id).order_by(Match.match_date)
    )
    matches = result.scalars().all()

    if not matches:
        return []

    # Collect all team IDs and batch-fetch in one query
    team_ids = set()
    for m in matches:
        team_ids.add(m.team_a_id)
        team_ids.add(m.team_b_id)

    teams_result = await db.execute(select(Team).where(Team.id.in_(team_ids)))
    teams_map = {t.id: t for t in teams_result.scalars().all()}

    fixtures = []
    for m in matches:
        team_a = teams_map.get(m.team_a_id)
        team_b = teams_map.get(m.team_b_id)
        fixtures.append({
            "match_id": m.id,
            "team_a": {"id": team_a.id, "name": team_a.name, "logo": team_a.logo_url} if team_a else None,
            "team_b": {"id": team_b.id, "name": team_b.name, "logo": team_b.logo_url} if team_b else None,
            "date": m.match_date.isoformat() if m.match_date else None,
            "venue": m.venue,
            "status": m.status.value,
            "result": m.result,
        })
    return fixtures


@router.get("/{tournament_id}/points_table")
async def get_points_table(tournament_id: int, db: AsyncSession = Depends(get_db)):
    return await calculate_points_table(tournament_id, db)


@router.get("/{tournament_id}/leaderboards")
async def get_leaderboards(tournament_id: int, db: AsyncSession = Depends(get_db)):
    return await calculate_leaderboards(tournament_id, db)


@router.post("/{tournament_id}/generate_fixtures")
async def generate_tournament_fixtures(
    tournament_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    fixtures = await generate_fixtures(tournament_id, db, current_user.id)
    return {"message": f"Generated {fixtures} fixtures"}
