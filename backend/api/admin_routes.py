from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from database.connection import get_db
from database.models import User, Player, Team, Match, Tournament, BallEvent
from auth.dependencies import get_current_admin

router = APIRouter(prefix="/api/admin", tags=["admin"])


@router.get("/stats")
async def get_platform_stats(
    admin: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db)
):
    users_count = await db.execute(select(func.count(User.id)))
    players_count = await db.execute(select(func.count(Player.id)))
    teams_count = await db.execute(select(func.count(Team.id)))
    matches_count = await db.execute(select(func.count(Match.id)))
    tournaments_count = await db.execute(select(func.count(Tournament.id)))
    balls_count = await db.execute(select(func.count(BallEvent.id)))

    live_matches = await db.execute(select(func.count(Match.id)).where(Match.status == "live"))

    return {
        "total_users": users_count.scalar(),
        "total_players": players_count.scalar(),
        "total_teams": teams_count.scalar(),
        "total_matches": matches_count.scalar(),
        "total_tournaments": tournaments_count.scalar(),
        "total_balls_recorded": balls_count.scalar(),
        "live_matches": live_matches.scalar(),
    }


@router.get("/users")
async def list_users(
    admin: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db)
):
    result = await db.execute(select(User).order_by(User.created_at.desc()).limit(100))
    users = result.scalars().all()
    return [{"id": u.id, "username": u.username, "email": u.email, "role": u.role.value, "is_active": u.is_active} for u in users]


@router.put("/users/{user_id}/toggle")
async def toggle_user(
    user_id: int,
    admin: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db)
):
    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()
    if not user:
        from fastapi import HTTPException
        raise HTTPException(status_code=404, detail="User not found")
    user.is_active = not user.is_active
    await db.commit()
    return {"message": f"User {'activated' if user.is_active else 'deactivated'}"}
