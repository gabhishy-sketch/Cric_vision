"""Enforce NOT NULL defaults on match_state, status, innings, progress

Revision ID: c3d4e5f6a7b8
Revises: b2c3d4e5f6a7
Create Date: 2026-03-30

Backfills existing NULL values, then enforces NOT NULL constraints.
Safe for existing data.
"""
from alembic import op
import sqlalchemy as sa

revision = 'c3d4e5f6a7b8'
down_revision = 'b2c3d4e5f6a7'
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Step 1: Backfill NULLs with safe defaults
    op.execute("UPDATE matches SET match_state = 'scheduled' WHERE match_state IS NULL")
    op.execute("UPDATE matches SET status = 'scheduled' WHERE status IS NULL")
    op.execute("UPDATE innings SET runs = 0 WHERE runs IS NULL")
    op.execute("UPDATE innings SET wickets = 0 WHERE wickets IS NULL")
    op.execute("UPDATE innings SET balls = 0 WHERE balls IS NULL")
    op.execute("UPDATE match_progress SET current_over = 0 WHERE current_over IS NULL")
    op.execute("UPDATE match_progress SET current_ball = 0 WHERE current_ball IS NULL")

    # Step 2: Apply NOT NULL constraints
    op.alter_column('matches', 'match_state', existing_type=sa.Enum('scheduled', 'toss_pending', 'innings_1', 'innings_break', 'innings_2', 'completed', 'abandoned', name='matchstate'), nullable=False, server_default='scheduled')
    op.alter_column('matches', 'status', existing_type=sa.Enum('scheduled', 'live', 'completed', 'abandoned', name='matchstatus'), nullable=False, server_default='scheduled')
    op.alter_column('innings', 'runs', existing_type=sa.Integer(), nullable=False, server_default='0')
    op.alter_column('innings', 'wickets', existing_type=sa.Integer(), nullable=False, server_default='0')
    op.alter_column('innings', 'balls', existing_type=sa.Integer(), nullable=False, server_default='0')
    op.alter_column('match_progress', 'current_over', existing_type=sa.Integer(), nullable=False, server_default='0')
    op.alter_column('match_progress', 'current_ball', existing_type=sa.Integer(), nullable=False, server_default='0')


def downgrade() -> None:
    op.alter_column('match_progress', 'current_ball', existing_type=sa.Integer(), nullable=True, server_default=None)
    op.alter_column('match_progress', 'current_over', existing_type=sa.Integer(), nullable=True, server_default=None)
    op.alter_column('innings', 'balls', existing_type=sa.Integer(), nullable=True, server_default=None)
    op.alter_column('innings', 'wickets', existing_type=sa.Integer(), nullable=True, server_default=None)
    op.alter_column('innings', 'runs', existing_type=sa.Integer(), nullable=True, server_default=None)
    op.alter_column('matches', 'status', existing_type=sa.Enum('scheduled', 'live', 'completed', 'abandoned', name='matchstatus'), nullable=True, server_default=None)
    op.alter_column('matches', 'match_state', existing_type=sa.Enum('scheduled', 'toss_pending', 'innings_1', 'innings_break', 'innings_2', 'completed', 'abandoned', name='matchstate'), nullable=True, server_default=None)
