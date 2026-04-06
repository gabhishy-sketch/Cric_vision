"""
api/auth.py

Authentication endpoints with:
- Phone number as optional primary contact (used for ghost player linking)
- Email optional (not required for ghost player linking use case)
- Ghost player auto-linking on registration
- Login by username OR phone number
"""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, or_
from pydantic import BaseModel, EmailStr
from typing import Optional
from datetime import timedelta

from database.connection import get_db
from database.models import User, Player, UserRole, PlayerRole
from auth.security import (
    verify_password, get_password_hash,
    create_access_token, ACCESS_TOKEN_EXPIRE_MINUTES
)
from auth.dependencies import get_current_user
from services.player_service import link_ghost_player, get_or_create_player_for_user

router = APIRouter(prefix="/api/auth", tags=["auth"])


# ─────────────────────────────────────────────
# Pydantic Schemas
# ─────────────────────────────────────────────

class SignupRequest(BaseModel):
    username:      str
    password:      str
    full_name:     Optional[str]   = None
    phone:         Optional[str]   = None   # used for ghost player linking
    email:         Optional[EmailStr] = None
    city:          Optional[str]   = None
    age:           Optional[int]   = None
    player_role:   Optional[str]   = "all_rounder"
    batting_style: Optional[str]   = "right_hand"
    bowling_style: Optional[str]   = "right_arm_medium"


class LoginRequest(BaseModel):
    # Accept username OR phone in the same field — caller decides which to send
    identifier: str   # username or phone number
    password:   str


class ProfileUpdateRequest(BaseModel):
    full_name:     Optional[str] = None
    batting_style: Optional[str] = None
    bowling_style: Optional[str] = None
    city:          Optional[str] = None
    age:           Optional[int] = None
    bio:           Optional[str] = None
    phone:         Optional[str] = None


class ChangePasswordRequest(BaseModel):
    current_password: str
    new_password:     str


# ─────────────────────────────────────────────
# POST /api/auth/signup
# ─────────────────────────────────────────────

@router.post("/signup", status_code=status.HTTP_201_CREATED)
@router.post("/register", status_code=status.HTTP_201_CREATED, include_in_schema=False)
async def signup(request: SignupRequest, db: AsyncSession = Depends(get_db)):
    """
    Register a new user.

    Ghost player linking happens here:
    - If request.phone matches an unlinked ghost player, that ghost player
      record is automatically claimed by the new user.
    - The player's match history (MatchPlayer rows, BallEvent rows) is preserved.
    """
    # ── Uniqueness checks ──────────────────────────────────────────────────
    or_clauses = [User.username == request.username]
    if request.email:
        or_clauses.append(User.email == request.email)
    if request.phone:
        or_clauses.append(User.phone == request.phone)

    duplicate = await db.execute(select(User).where(or_(*or_clauses)))
    if duplicate.scalar_one_or_none():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Username, email, or phone number is already registered."
        )

    # ── Require at least one of phone or email ─────────────────────────────
    if not request.phone and not request.email:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="At least one of phone or email is required for registration."
        )

    # ── Create User ────────────────────────────────────────────────────────
    hashed_password = get_password_hash(request.password)
    user = User(
        username=request.username,
        email=request.email,
        phone=request.phone,
        hashed_password=hashed_password,
        full_name=request.full_name or request.username,
        city=request.city,
        age=request.age,
        role=UserRole.player,
    )
    db.add(user)
    await db.flush()   # assigns user.id without committing

    # ── Ghost Player Linking ───────────────────────────────────────────────
    # If the registering user's phone matches a ghost player, claim that player.
    # This gives the user their match history from before they registered.
    linked_player = None
    if request.phone:
        linked_player = await link_ghost_player(
            phone=request.phone,
            user_id=user.id,
            db=db,
        )

    # ── Ensure a Player Profile Exists ────────────────────────────────────
    # - If a ghost was linked → that record IS now their profile (no new row needed)
    # - Otherwise → create a fresh player profile
    player = await get_or_create_player_for_user(
        user_id=user.id,
        username=request.username,
        full_name=request.full_name,
        phone=request.phone,
        db=db,
    )

    # Update player role/style if a fresh profile was created (not a reclaimed ghost)
    if not linked_player:
        role_map = {
            "batsman":       PlayerRole.batsman,
            "bowler":        PlayerRole.bowler,
            "all_rounder":   PlayerRole.all_rounder,
            "wicket_keeper": PlayerRole.wicket_keeper,
        }
        player.player_role   = role_map.get(request.player_role, PlayerRole.all_rounder)
        player.batting_style = request.batting_style
        player.bowling_style = request.bowling_style

    await db.commit()
    await db.refresh(user)

    token = create_access_token(
        {"sub": user.username, "user_id": user.id, "role": user.role.value},
        timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    )
    return {
        "access_token": token,
        "token_type":   "bearer",
        "user_id":      user.id,
        "username":     user.username,
        "player_id":    player.id,
        "ghost_linked": linked_player is not None,   # inform frontend if history was found
        "message":      "Welcome back! Your match history has been restored." if linked_player
                        else "Account created successfully.",
    }


# ─────────────────────────────────────────────
# POST /api/auth/login
# ─────────────────────────────────────────────

@router.post("/login")
async def login(request: LoginRequest, db: AsyncSession = Depends(get_db)):
    """
    Login with username OR phone number.
    Identifier field accepts either.
    """
    # Determine if identifier looks like a phone number (digits only, 7–15 chars)
    identifier = request.identifier.strip()
    is_phone = identifier.replace("+", "").replace("-", "").isdigit()

    if is_phone:
        result = await db.execute(select(User).where(User.phone == identifier))
    else:
        result = await db.execute(select(User).where(User.username == identifier))

    user = result.scalar_one_or_none()

    if not user or not verify_password(request.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid credentials. Check your username/phone and password."
        )
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This account has been deactivated."
        )

    # Fetch linked player id
    player_result = await db.execute(select(Player).where(Player.user_id == user.id))
    player = player_result.scalar_one_or_none()

    token = create_access_token(
        {"sub": user.username, "user_id": user.id, "role": user.role.value},
        timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    )
    return {
        "access_token": token,
        "token_type":   "bearer",
        "user_id":      user.id,
        "username":     user.username,
        "role":         user.role.value,
        "player_id":    player.id if player else None,
    }


# ─────────────────────────────────────────────
# GET /api/auth/me
# ─────────────────────────────────────────────

@router.get("/me")
async def get_me(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    result = await db.execute(select(Player).where(Player.user_id == current_user.id))
    player = result.scalar_one_or_none()
    return {
        "id":            current_user.id,
        "username":      current_user.username,
        "email":         current_user.email,
        "phone":         current_user.phone,
        "full_name":     current_user.full_name,
        "city":          current_user.city,
        "age":           current_user.age,
        "role":          current_user.role.value,
        "profile_photo": current_user.profile_photo,
        "player_id":     player.id if player else None,
        "player_role":   player.player_role.value if player else None,
        "is_ghost":      player.is_ghost if player else False,
    }


# ─────────────────────────────────────────────
# PUT /api/auth/profile
# ─────────────────────────────────────────────

@router.put("/profile")
async def update_profile(
    request: ProfileUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    if request.full_name:
        current_user.full_name = request.full_name
    if request.city:
        current_user.city = request.city
    if request.age:
        current_user.age = request.age

    # Phone change — must not already be taken
    if request.phone and request.phone != current_user.phone:
        existing = await db.execute(
            select(User).where(User.phone == request.phone, User.id != current_user.id)
        )
        if existing.scalar_one_or_none():
            raise HTTPException(status_code=400, detail="Phone number already in use.")
        current_user.phone = request.phone

    result = await db.execute(select(Player).where(Player.user_id == current_user.id))
    player = result.scalar_one_or_none()
    if player:
        if request.batting_style:
            player.batting_style = request.batting_style
        if request.bowling_style:
            player.bowling_style = request.bowling_style
        if request.city:
            player.city = request.city
        if request.age:
            player.age = request.age
        if request.bio:
            player.bio = request.bio

    await db.commit()
    return {"message": "Profile updated successfully."}


# ─────────────────────────────────────────────
# PUT /api/auth/change-password
# ─────────────────────────────────────────────

@router.put("/change-password")
async def change_password(
    request: ChangePasswordRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    if not verify_password(request.current_password, current_user.hashed_password):
        raise HTTPException(status_code=400, detail="Current password is incorrect.")
    current_user.hashed_password = get_password_hash(request.new_password)
    await db.commit()
    return {"message": "Password changed successfully."}
