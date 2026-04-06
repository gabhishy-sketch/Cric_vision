from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, and_
from typing import Dict, List
from database.models import Match, Team, TournamentTeam, BallEvent, Player, MatchStatus


async def calculate_points_table(tournament_id: int, db: AsyncSession) -> List[Dict]:
    """Calculate league points table with NRR"""
    teams_result = await db.execute(
        select(TournamentTeam, Team).join(Team, TournamentTeam.team_id == Team.id)
        .where(TournamentTeam.tournament_id == tournament_id)
        .order_by(TournamentTeam.points.desc(), TournamentTeam.nrr.desc())
    )
    tournament_teams = teams_result.fetchall()

    table = []
    for tt, team in tournament_teams:
        table.append({
            "team_id": team.id,
            "team_name": team.name,
            "logo_url": team.logo_url,
            "played": tt.matches_played,
            "won": tt.matches_won,
            "lost": tt.matches_lost,
            "tied": tt.matches_tied,
            "points": tt.points,
            "nrr": round(tt.nrr, 3),
            "runs_scored": tt.runs_scored,
            "runs_conceded": tt.runs_conceded,
        })
    return table


async def calculate_leaderboards(tournament_id: int, db: AsyncSession) -> Dict:
    """Calculate orange cap, purple cap, best SR, best economy"""
    # Get match IDs for this tournament
    matches_result = await db.execute(
        select(Match.id).where(Match.tournament_id == tournament_id)
    )
    match_ids = [row[0] for row in matches_result.fetchall()]

    if not match_ids:
        return {"orange_cap": [], "purple_cap": [], "best_sr": [], "best_economy": []}

    # Get all ball events for these matches
    events_result = await db.execute(
        select(BallEvent).where(BallEvent.match_id.in_(match_ids))
    )
    events = events_result.scalars().all()

    # Aggregate batting stats
    batsman_data = {}
    for e in events:
        bid = e.batsman_id
        if bid not in batsman_data:
            batsman_data[bid] = {"runs": 0, "balls": 0}
        if not e.is_wide:
            batsman_data[bid]["runs"] += e.runs
            batsman_data[bid]["balls"] += 1

    # Aggregate bowling stats
    bowler_data = {}
    for e in events:
        bid = e.bowler_id
        if bid not in bowler_data:
            bowler_data[bid] = {"runs": 0, "balls": 0, "wickets": 0}
        bowler_data[bid]["runs"] += e.runs + e.extra_runs
        if not e.is_wide and not e.is_no_ball:
            bowler_data[bid]["balls"] += 1
        if e.is_wicket:
            bowler_data[bid]["wickets"] += 1

    async def get_name(pid):
        r = await db.execute(select(Player).where(Player.id == pid))
        p = r.scalar_one_or_none()
        return p.name if p else f"Player {pid}"

    # Orange cap: most runs
    orange_sorted = sorted(batsman_data.items(), key=lambda x: x[1]["runs"], reverse=True)[:5]
    orange_cap = []
    for pid, d in orange_sorted:
        sr = round(d["runs"] / d["balls"] * 100, 2) if d["balls"] > 0 else 0
        orange_cap.append({"player_id": pid, "name": await get_name(pid), "runs": d["runs"], "balls": d["balls"], "strike_rate": sr})

    # Purple cap: most wickets
    purple_sorted = sorted(bowler_data.items(), key=lambda x: x[1]["wickets"], reverse=True)[:5]
    purple_cap = []
    for pid, d in purple_sorted:
        eco = round(d["runs"] / (d["balls"] / 6), 2) if d["balls"] > 0 else 0
        purple_cap.append({"player_id": pid, "name": await get_name(pid), "wickets": d["wickets"], "economy": eco})

    # Best strike rate (min 50 balls)
    sr_sorted = sorted(
        [(pid, d) for pid, d in batsman_data.items() if d["balls"] >= 30],
        key=lambda x: x[1]["runs"] / x[1]["balls"],
        reverse=True
    )[:5]
    best_sr = []
    for pid, d in sr_sorted:
        best_sr.append({"player_id": pid, "name": await get_name(pid), "runs": d["runs"], "strike_rate": round(d["runs"] / d["balls"] * 100, 2)})

    # Best economy (min 12 balls)
    eco_sorted = sorted(
        [(pid, d) for pid, d in bowler_data.items() if d["balls"] >= 12],
        key=lambda x: x[1]["runs"] / (x[1]["balls"] / 6) if x[1]["balls"] > 0 else 999
    )[:5]
    best_eco = []
    for pid, d in eco_sorted:
        eco = round(d["runs"] / (d["balls"] / 6), 2) if d["balls"] > 0 else 0
        best_eco.append({"player_id": pid, "name": await get_name(pid), "wickets": d["wickets"], "economy": eco})

    return {
        "orange_cap": orange_cap,
        "purple_cap": purple_cap,
        "best_strike_rate": best_sr,
        "best_economy": best_eco,
    }


async def generate_fixtures(tournament_id: int, db: AsyncSession, created_by: int) -> int:
    """Generate round-robin fixtures for tournament teams"""
    teams_result = await db.execute(
        select(TournamentTeam.team_id).where(TournamentTeam.tournament_id == tournament_id)
    )
    team_ids = [row[0] for row in teams_result.fetchall()]

    if len(team_ids) < 2:
        return 0

    # Get tournament overs
    t_result = await db.execute(
        select(Match.overs).where(Match.tournament_id == tournament_id).limit(1)
    )
    # Generate round-robin pairings
    created_count = 0
    for i in range(len(team_ids)):
        for j in range(i + 1, len(team_ids)):
            match = Match(
                team_a_id=team_ids[i],
                team_b_id=team_ids[j],
                tournament_id=tournament_id,
                overs=20,
                status=MatchStatus.scheduled,
                created_by=created_by,
            )
            db.add(match)
            created_count += 1

    await db.commit()
    return created_count
