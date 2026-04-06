"""
CricVision — Database Models

Design principles:
- Players exist independently of user accounts (supports Ghost Players)
- Ghost players are linked to real user accounts via phone number on registration
- MatchPlayer provides O(1) career stat reads without scanning ball_events
- All schema changes are backward-compatible with existing data
"""
from sqlalchemy import (
    Column, Integer, String, Float, Boolean, DateTime, ForeignKey,
    Enum, Text, BigInteger, JSON, UniqueConstraint, Index
)
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
import enum

Base = declarative_base()


# ─────────────────────────────────────────────
# Enumerations
# ─────────────────────────────────────────────

class UserRole(str, enum.Enum):
    player  = "player"
    admin   = "admin"
    scorer  = "scorer"


class PlayerRole(str, enum.Enum):
    batsman        = "batsman"
    bowler         = "bowler"
    all_rounder    = "all_rounder"
    wicket_keeper  = "wicket_keeper"


class MatchStatus(str, enum.Enum):
    scheduled = "scheduled"
    live      = "live"
    completed = "completed"
    abandoned = "abandoned"


class MatchState(str, enum.Enum):
    scheduled     = "scheduled"
    toss_pending  = "toss_pending"
    innings_1     = "innings_1"
    innings_break = "innings_break"
    innings_2     = "innings_2"
    completed     = "completed"
    abandoned     = "abandoned"


class MatchType(str, enum.Enum):
    t20      = "T20"
    t10      = "T10"
    odi      = "ODI"
    test     = "Test"
    box      = "Box Cricket"
    custom   = "Custom"


class DismissalType(str, enum.Enum):
    bowled       = "bowled"
    caught       = "caught"
    lbw          = "lbw"
    run_out      = "run_out"
    stumped      = "stumped"
    hit_wicket   = "hit_wicket"
    retired_hurt = "retired_hurt"
    obstructing  = "obstructing"


class ExtrasType(str, enum.Enum):
    none     = "none"
    wide     = "wide"
    no_ball  = "no_ball"
    bye      = "bye"
    leg_bye  = "leg_bye"


class TournamentFormat(str, enum.Enum):
    league   = "league"
    knockout = "knockout"
    mixed    = "mixed"


# ─────────────────────────────────────────────
# User
# ─────────────────────────────────────────────

class User(Base):
    __tablename__ = "users"

    id              = Column(Integer, primary_key=True, index=True)
    username        = Column(String(50),  unique=True, index=True, nullable=False)
    # email is now optional — phone is the primary contact identifier
    email           = Column(String(100), unique=True, index=True, nullable=True)
    # phone is used to auto-link ghost player records on registration
    phone           = Column(String(20),  unique=True, index=True, nullable=True)
    hashed_password = Column(String(255), nullable=False)
    full_name       = Column(String(100))
    city            = Column(String(100))
    age             = Column(Integer)
    role            = Column(Enum(UserRole), default=UserRole.player)
    profile_photo   = Column(String(500))
    is_active       = Column(Boolean, default=True)
    created_at      = Column(DateTime(timezone=True), server_default=func.now())
    updated_at      = Column(DateTime(timezone=True), onupdate=func.now())

    # One-to-one: a registered user may have a linked player profile
    player = relationship("Player", back_populates="user", uselist=False,
                          foreign_keys="Player.user_id")


# ─────────────────────────────────────────────
# Player
# ─────────────────────────────────────────────

class Player(Base):
    """
    A Player can exist without a User account (ghost player).

    Ghost Player lifecycle:
      1. Captain creates player via POST /api/players with name + phone.
      2. player.user_id = NULL, player.is_ghost = True, player.is_registered = False
      3. Player participates in matches; BallEvent + MatchPlayer rows record stats.
      4. Player installs app, registers with same phone number.
      5. signup() calls link_ghost_player(phone) which sets:
             user_id = new_user.id
             is_registered = True
             is_ghost = False
      6. Player sees complete match history instantly.
    """
    __tablename__ = "players"

    id              = Column(Integer, primary_key=True, index=True)
    # Nullable — NULL means ghost player (not yet registered)
    user_id         = Column(Integer, ForeignKey("users.id"), unique=True, nullable=True)
    name            = Column(String(100), nullable=False, index=True)
    # Phone is the ghost-player linking key — unique across all players
    phone           = Column(String(20), unique=True, nullable=True, index=True)
    is_registered   = Column(Boolean, default=False, nullable=False)
    is_ghost        = Column(Boolean, default=False, nullable=False)

    player_role     = Column(Enum(PlayerRole), default=PlayerRole.all_rounder)
    batting_style   = Column(String(50))   # right_hand, left_hand
    bowling_style   = Column(String(100))  # right_arm_fast, left_arm_spin, etc.
    city            = Column(String(100))
    age             = Column(Integer)
    profile_photo   = Column(String(500))
    bio             = Column(Text)

    # AI-computed fields — updated by analytics engine
    player_classification  = Column(String(100))  # power_hitter, anchor, etc.
    composite_rank_score   = Column(Float, default=0.0)

    created_at = Column(DateTime(timezone=True), server_default=func.now())

    # Relationships
    user             = relationship("User", back_populates="player",
                                    foreign_keys=[user_id])
    batting_events   = relationship("BallEvent", foreign_keys="BallEvent.batsman_id",
                                    back_populates="batsman")
    bowling_events   = relationship("BallEvent", foreign_keys="BallEvent.bowler_id",
                                    back_populates="bowler")
    team_memberships = relationship("TeamPlayer", back_populates="player")
    match_stats      = relationship("MatchPlayer", back_populates="player")


# ─────────────────────────────────────────────
# Team
# ─────────────────────────────────────────────

class Team(Base):
    __tablename__ = "teams"

    id               = Column(Integer, primary_key=True, index=True)
    name             = Column(String(100), nullable=False, index=True)
    short_name       = Column(String(10))
    city             = Column(String(100))             # NEW: required on creation
    captain_id       = Column(Integer, ForeignKey("players.id"), nullable=True)
    vice_captain_id  = Column(Integer, ForeignKey("players.id"), nullable=True)
    logo_url         = Column(String(500))
    home_ground      = Column(String(200))
    founded_year     = Column(Integer)
    created_by       = Column(Integer, ForeignKey("users.id"))
    created_at       = Column(DateTime(timezone=True), server_default=func.now())

    captain      = relationship("Player", foreign_keys=[captain_id])
    vice_captain = relationship("Player", foreign_keys=[vice_captain_id])
    players      = relationship("TeamPlayer", back_populates="team")
    home_matches = relationship("Match", foreign_keys="Match.team_a_id",
                                back_populates="team_a")
    away_matches = relationship("Match", foreign_keys="Match.team_b_id",
                                back_populates="team_b")


# ─────────────────────────────────────────────
# TeamPlayer (team roster)
# ─────────────────────────────────────────────

class TeamPlayer(Base):
    __tablename__ = "team_players"

    id            = Column(Integer, primary_key=True, index=True)
    team_id       = Column(Integer, ForeignKey("teams.id"), nullable=False)
    player_id     = Column(Integer, ForeignKey("players.id"), nullable=False)
    jersey_number = Column(Integer)
    role          = Column(String(50))  # captain, vice_captain, player
    joined_at     = Column(DateTime(timezone=True), server_default=func.now())

    __table_args__ = (
        UniqueConstraint("team_id", "player_id", name="uq_team_player"),
    )

    team   = relationship("Team",   back_populates="players")
    player = relationship("Player", back_populates="team_memberships")


# ─────────────────────────────────────────────
# Tournament
# ─────────────────────────────────────────────

class Tournament(Base):
    __tablename__ = "tournaments"

    id              = Column(Integer, primary_key=True, index=True)
    name            = Column(String(200), nullable=False, index=True)
    format          = Column(Enum(TournamentFormat), default=TournamentFormat.league)
    description     = Column(Text)
    logo_url        = Column(String(500))
    start_date      = Column(DateTime(timezone=True))
    end_date        = Column(DateTime(timezone=True))
    overs_per_match = Column(Integer, default=20)
    venue           = Column(String(200))
    prize_pool      = Column(String(100))
    created_by      = Column(Integer, ForeignKey("users.id"))
    is_active       = Column(Boolean, default=True)
    created_at      = Column(DateTime(timezone=True), server_default=func.now())

    teams    = relationship("TournamentTeam", back_populates="tournament")
    fixtures = relationship("Match", back_populates="tournament")


# ─────────────────────────────────────────────
# TournamentTeam
# ─────────────────────────────────────────────

class TournamentTeam(Base):
    __tablename__ = "tournament_teams"

    id              = Column(Integer, primary_key=True, index=True)
    tournament_id   = Column(Integer, ForeignKey("tournaments.id"), nullable=False)
    team_id         = Column(Integer, ForeignKey("teams.id"), nullable=False)
    points          = Column(Integer, default=0)
    matches_played  = Column(Integer, default=0)
    matches_won     = Column(Integer, default=0)
    matches_lost    = Column(Integer, default=0)
    matches_tied    = Column(Integer, default=0)
    runs_scored     = Column(Integer, default=0)
    runs_conceded   = Column(Integer, default=0)
    overs_faced     = Column(Float,   default=0.0)
    overs_bowled    = Column(Float,   default=0.0)
    nrr             = Column(Float,   default=0.0)

    tournament = relationship("Tournament", back_populates="teams")
    team       = relationship("Team")


# ─────────────────────────────────────────────
# Match
# ─────────────────────────────────────────────

class Match(Base):
    __tablename__ = "matches"

    id              = Column(Integer, primary_key=True, index=True)
    team_a_id       = Column(Integer, ForeignKey("teams.id"), nullable=False)
    team_b_id       = Column(Integer, ForeignKey("teams.id"), nullable=False)
    tournament_id   = Column(Integer, ForeignKey("tournaments.id"), nullable=True)

    # Match configuration — all user-configurable
    overs           = Column(Integer, nullable=False, default=20)  # 1–50
    match_type      = Column(Enum(MatchType), default=MatchType.t20)  # NEW
    city            = Column(String(100))                              # NEW
    ground          = Column(String(200))                              # NEW
    venue           = Column(String(200))                              # kept for compat
    match_datetime  = Column(DateTime(timezone=True))                  # NEW (replaces match_date)
    match_date      = Column(DateTime(timezone=True))                  # kept for compat

    # Match state
    status          = Column(Enum(MatchStatus), default=MatchStatus.scheduled, nullable=False)
    match_state     = Column(Enum(MatchState), default=MatchState.scheduled, nullable=False)
    toss_winner_id  = Column(Integer, ForeignKey("teams.id"), nullable=True)
    toss_decision   = Column(String(50), nullable=True) # bat or bowl
    batting_first_id = Column(Integer, ForeignKey("teams.id"), nullable=True)
    current_inning  = Column(Integer, default=1)
    result          = Column(String(300))
    winner_id       = Column(Integer, ForeignKey("teams.id"), nullable=True)
    man_of_match_id = Column(Integer, ForeignKey("players.id"), nullable=True)
    created_by      = Column(Integer, ForeignKey("users.id"))
    created_at      = Column(DateTime(timezone=True), server_default=func.now())

    team_a       = relationship("Team", foreign_keys=[team_a_id],
                                back_populates="home_matches")
    team_b       = relationship("Team", foreign_keys=[team_b_id],
                                back_populates="away_matches")
    tournament   = relationship("Tournament", back_populates="fixtures")
    toss_winner  = relationship("Team", foreign_keys=[toss_winner_id])
    batting_first = relationship("Team", foreign_keys=[batting_first_id])
    winner       = relationship("Team", foreign_keys=[winner_id])
    man_of_match = relationship("Player", foreign_keys=[man_of_match_id])
    ball_events   = relationship("BallEvent", back_populates="match",
                                 order_by="BallEvent.id", cascade="all, delete-orphan")
    match_players = relationship("MatchPlayer", back_populates="match", cascade="all, delete-orphan")
    
    # Cascading deletions for sub-entities
    innings       = relationship("Innings", cascade="all, delete-orphan")
    progress      = relationship("MatchProgress", uselist=False, cascade="all, delete-orphan")
    scorers       = relationship("MatchScorer", cascade="all, delete-orphan")
    match_result  = relationship("MatchResult", uselist=False, cascade="all, delete-orphan")
    highlights    = relationship("Highlight", cascade="all, delete-orphan")


# ─────────────────────────────────────────────
# MatchPlayer — per-match aggregate player stats
# ─────────────────────────────────────────────

class MatchPlayer(Base):
    """
    One row per player per match.

    Purpose:
    - Fast O(1) reads for career stats
    - Stores stats for ghost players before they register
    - Updated incrementally as each ball is bowled
    """

    __tablename__ = "match_players"

    id = Column(BigInteger, primary_key=True)

    match_id = Column(Integer, ForeignKey("matches.id"), nullable=False)
    player_id = Column(Integer, ForeignKey("players.id"), nullable=False)
    team_id = Column(Integer, ForeignKey("teams.id"), nullable=False)

    # Playing status
    is_playing_xi = Column(Boolean, default=True)
    batting_position = Column(Integer, nullable=True)

    # Batting aggregate
    runs = Column(Integer, default=0)
    balls_faced = Column(Integer, default=0)
    fours = Column(Integer, default=0)
    sixes = Column(Integer, default=0)
    is_out = Column(Boolean, default=False)
    dismissal_type = Column(String(50), nullable=True)

    # Bowling aggregate
    wickets = Column(Integer, default=0)
    overs_bowled = Column(Float, default=0.0)
    balls_bowled = Column(Integer, default=0)
    runs_conceded = Column(Integer, default=0)
    wides = Column(Integer, default=0)
    no_balls = Column(Integer, default=0)

    # Fielding aggregate
    catches = Column(Integer, default=0)
    runouts = Column(Integer, default=0)
    stumpings = Column(Integer, default=0)

    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())

    __table_args__ = (
        UniqueConstraint("match_id", "player_id", name="uq_match_player"),
        Index("ix_match_players_match_id", "match_id"),
        Index("ix_match_players_player_id", "player_id"),
        {"extend_existing":True}
    )

    match = relationship("Match", back_populates="match_players")
    player = relationship("Player", back_populates="match_stats")
    team = relationship("Team")
# ─────────────────────────────────────────────
# BallEvent — immutable ball-by-ball audit log
# ─────────────────────────────────────────────

class BallEvent(Base):
    __tablename__ = "ball_events"

    id             = Column(BigInteger, primary_key=True, index=True)
    match_id       = Column(Integer, ForeignKey("matches.id"), nullable=False, index=True)
    inning         = Column(Integer, nullable=False, default=1)
    over_number    = Column(Integer, nullable=False)
    ball_number    = Column(Integer, nullable=False)
    batsman_id     = Column(Integer, ForeignKey("players.id"), nullable=False)
    bowler_id      = Column(Integer, ForeignKey("players.id"), nullable=False)
    non_striker_id = Column(Integer, ForeignKey("players.id"), nullable=True)
    runs           = Column(Integer, default=0)
    is_wide        = Column(Boolean, default=False)
    is_no_ball     = Column(Boolean, default=False)
    is_bye         = Column(Boolean, default=False)
    is_leg_bye     = Column(Boolean, default=False)
    extra_runs     = Column(Integer, default=0)
    is_wicket      = Column(Boolean, default=False)
    dismissal_type = Column(Enum(DismissalType), nullable=True)
    fielder_id     = Column(Integer, ForeignKey("players.id"), nullable=True)
    timestamp      = Column(DateTime(timezone=True), server_default=func.now())

    # Phase 2: Event-sourcing safety columns
    event_id          = Column(String(36), unique=True, nullable=True)   # UUID idempotency key
    sequence_number   = Column(Integer, nullable=True)                    # Per-match strict ordering
    is_legal_delivery = Column(Boolean, default=True, nullable=True)     # True=legal, False=wide/no-ball
    is_free_hit       = Column(Boolean, default=False, nullable=True)    # True if delivery is a free-hit

    # Phase 5: Schema evolution — additive only, nullable for backward compat
    dismissed_player_id = Column(Integer, ForeignKey("players.id"), nullable=True)  # Who got out (for run-outs)
    extras_type         = Column(Enum(ExtrasType), nullable=True)                    # Clean extras classification

    __table_args__ = (
        # Composite index: all scorecard queries filter by match_id + inning
        Index("ix_ball_events_match_inning", "match_id", "inning"),
        # Per-player analytics queries: batsman or bowler within a match
        Index("ix_ball_events_batsman",  "batsman_id", "match_id"),
        Index("ix_ball_events_bowler",   "bowler_id",  "match_id"),
        # Phase 2: strict per-match event ordering
        Index("ix_ball_events_match_seq", "match_id", "sequence_number"),
    )

    match       = relationship("Match",  back_populates="ball_events")
    batsman     = relationship("Player", foreign_keys=[batsman_id],
                               back_populates="batting_events")
    bowler      = relationship("Player", foreign_keys=[bowler_id],
                               back_populates="bowling_events")
    non_striker = relationship("Player", foreign_keys=[non_striker_id])
    fielder     = relationship("Player", foreign_keys=[fielder_id])


# ─────────────────────────────────────────────
# Event-Sourced Scoring Engine Tables
# ─────────────────────────────────────────────

class Innings(Base):
    __tablename__ = "innings"

    id              = Column(Integer, primary_key=True, index=True)
    match_id        = Column(Integer, ForeignKey("matches.id"), nullable=False, index=True)
    innings_number  = Column(Integer, nullable=False) # 1 or 2
    batting_team_id = Column(Integer, ForeignKey("teams.id"), nullable=False)
    bowling_team_id = Column(Integer, ForeignKey("teams.id"), nullable=False)
    
    runs            = Column(Integer, default=0, nullable=False)
    wickets         = Column(Integer, default=0, nullable=False)
    overs           = Column(Float, default=0.0)
    balls           = Column(Integer, default=0, nullable=False)
    target          = Column(Integer, nullable=True)
    is_completed    = Column(Boolean, default=False)
    
    __table_args__ = (
        UniqueConstraint("match_id", "innings_number", name="uq_match_inning"),
    )


class MatchProgress(Base):
    """Singleton row per live match tracking current batsmen/bowler."""
    __tablename__ = "match_progress"

    match_id          = Column(Integer, ForeignKey("matches.id"), primary_key=True)
    striker_id        = Column(Integer, ForeignKey("players.id"), nullable=True)
    non_striker_id    = Column(Integer, ForeignKey("players.id"), nullable=True)
    current_bowler_id = Column(Integer, ForeignKey("players.id"), nullable=True)
    current_over      = Column(Integer, default=0, nullable=False)
    current_ball      = Column(Integer, default=0, nullable=False)


class MatchScorer(Base):
    __tablename__ = "match_scorers"

    id       = Column(Integer, primary_key=True, index=True)
    match_id = Column(Integer, ForeignKey("matches.id"), nullable=False)
    user_id  = Column(Integer, ForeignKey("users.id"), nullable=False)
    role     = Column(String(50), default="scorer")
    
    __table_args__ = (
        UniqueConstraint("match_id", "user_id", name="uq_match_scorer"),
    )


class MatchResult(Base):
    __tablename__ = "match_results"

    match_id       = Column(Integer, ForeignKey("matches.id"), primary_key=True)
    winner_team_id = Column(Integer, ForeignKey("teams.id"), nullable=True)
    win_type       = Column(String(50), nullable=True) # runs, wickets, tie, super_over
    margin         = Column(Integer, nullable=True)
    result_text    = Column(String(300))


class PlayerStats(Base):
    """Career aggregate stats updated at match completion."""
    __tablename__ = "player_stats"

    player_id     = Column(Integer, ForeignKey("players.id"), primary_key=True)
    matches       = Column(Integer, default=0)
    
    # Batting
    runs          = Column(Integer, default=0)
    balls_faced   = Column(Integer, default=0)
    fours         = Column(Integer, default=0)
    sixes         = Column(Integer, default=0)
    
    # Bowling
    wickets       = Column(Integer, default=0)
    balls_bowled  = Column(Integer, default=0)
    runs_conceded = Column(Integer, default=0)


class Highlight(Base):
    __tablename__ = "highlights"

    id            = Column(Integer, primary_key=True, index=True)
    match_id      = Column(Integer, ForeignKey("matches.id"), nullable=False)
    ball_event_id = Column(BigInteger, ForeignKey("ball_events.id"), nullable=False)
    highlight_type = Column(String(50), nullable=False) # six, wicket, fifty, etc.
