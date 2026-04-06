"""
services/player_service.py

Ghost Player system core logic.

Three primary operations:
1. create_ghost_player() — captain adds a player by name + phone; no registration needed
2. link_ghost_player()  — called during registration to connect ghost → real user
3. search_players()     — search by name or phone (for captain adding players to team)
"""

from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, or_, update
from typing import Optional

from database.models import Player, User, PlayerRole


# ─────────────────────────────────────────────
# Ghost Player Creation
# ─────────────────────────────────────────────

async def create_ghost_player(
    name: str,
    phone: str,
    created_by_user_id: int,
    db: AsyncSession,
    player_role: str = "all_rounder",
    batting_style: Optional[str] = None,
    bowling_style: Optional[str] = None,
    city: Optional[str] = None,
) -> Player:
    """
    Create a player record that is NOT yet linked to a user account.

    Business rules:
    - If phone already exists in players table → return existing player (idempotent)
    - If phone already exists in users table → auto-link immediately (eagerly register)
    - Otherwise → create ghost player (user_id=NULL, is_ghost=True)

    This ensures duplicate players aren't created if the captain tries to add
    the same phone number twice.
    """
    # 1. Check: does a player with this phone already exist?
    existing_player_result = await db.execute(
        select(Player).where(Player.phone == phone)
    )
    existing_player = existing_player_result.scalar_one_or_none()
    if existing_player:
        # Idempotent — return the already-existing player record
        return existing_player

    # 2. Check: has this phone number already registered as a user?
    #    If so, we can link the player immediately (eager linking).
    registered_user_result = await db.execute(
        select(User).where(User.phone == phone)
    )
    registered_user = registered_user_result.scalar_one_or_none()

    role_map = {
        "batsman":       PlayerRole.batsman,
        "bowler":        PlayerRole.bowler,
        "all_rounder":   PlayerRole.all_rounder,
        "wicket_keeper": PlayerRole.wicket_keeper,
    }

    if registered_user:
        # Phone already registered — create a fully linked player (not a ghost)
        player = Player(
            user_id=registered_user.id,
            name=name,
            phone=phone,
            is_registered=True,
            is_ghost=False,
            player_role=role_map.get(player_role, PlayerRole.all_rounder),
            batting_style=batting_style,
            bowling_style=bowling_style,
            city=city,
        )
    else:
        # No matching user — create ghost player
        player = Player(
            user_id=None,
            name=name,
            phone=phone,
            is_registered=False,
            is_ghost=True,
            player_role=role_map.get(player_role, PlayerRole.all_rounder),
            batting_style=batting_style,
            bowling_style=bowling_style,
            city=city,
        )

    db.add(player)
    await db.flush()   # get player.id without committing
    return player


# ─────────────────────────────────────────────
# Ghost Player Linking (called during signup)
# ─────────────────────────────────────────────

async def link_ghost_player(
    phone: str,
    user_id: int,
    db: AsyncSession,
) -> Optional[Player]:
    """
    Link all ghost player records that match this phone number to the new user.

    Called automatically during user registration. The player may have:
    - Batted in matches
    - Wickets / fielding events
    - MatchPlayer aggregate rows

    All of these are preserved — we only update the foreign key and status flags.

    Returns the linked Player object, or None if no ghost player existed.
    """
    result = await db.execute(
        select(Player).where(
            Player.phone == phone,
            Player.user_id.is_(None),   # only unlinked (ghost) players
        )
    )
    ghost_player = result.scalar_one_or_none()

    if ghost_player is None:
        # No ghost player for this phone — nothing to link
        return None

    # Perform the link
    ghost_player.user_id       = user_id
    ghost_player.is_registered = True
    ghost_player.is_ghost      = False

    # No explicit flush needed — caller (signup) will commit the whole transaction
    return ghost_player


# ─────────────────────────────────────────────
# Player Search
# ─────────────────────────────────────────────

async def search_players(
    query: str,
    db: AsyncSession,
    limit: int = 20,
    include_ghosts: bool = True,
) -> list[Player]:
    """
    Search players by name or phone number.
    Used by captains when adding players to a team.

    - include_ghosts=True returns both ghost and registered players
    - include_ghosts=False returns only registered players
    """
    search_term = f"%{query.strip()}%"

    stmt = select(Player).where(
        or_(
            Player.name.ilike(search_term),    # case-insensitive name search
            Player.phone.like(search_term),    # phone prefix/exact search
        )
    ).limit(limit)

    if not include_ghosts:
        stmt = stmt.where(Player.is_registered == True)

    result = await db.execute(stmt)
    return result.scalars().all()


# ─────────────────────────────────────────────
# Helpers
# ─────────────────────────────────────────────

async def get_or_create_player_for_user(
    user_id: int,
    username: str,
    full_name: Optional[str],
    phone: Optional[str],
    db: AsyncSession,
) -> Player:
    """
    After user registration, ensure the user has a player profile.

    Priority:
    1. If a ghost player was linked (link_ghost_player returned something)
       — that ghost player IS now the user's profile. No new player needed.
    2. If no existing player — create a new one.
    """
    # Check if a player already exists for this user (either linked ghost or prior account)
    result = await db.execute(
        select(Player).where(Player.user_id == user_id)
    )
    existing = result.scalar_one_or_none()
    if existing:
        return existing

    # No existing player — create a fresh profile
    player = Player(
        user_id=user_id,
        name=full_name or username,
        phone=phone,
        is_registered=True,
        is_ghost=False,
    )
    db.add(player)
    await db.flush()
    return player
