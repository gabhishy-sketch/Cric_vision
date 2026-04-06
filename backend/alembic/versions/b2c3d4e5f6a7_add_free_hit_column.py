"""Add is_free_hit to ball_events

Revision ID: b2c3d4e5f6a7
Revises: a1b2c3d4e5f6
Create Date: 2026-03-30

Phase 3: Free-hit tracking column.
"""
from alembic import op
import sqlalchemy as sa

revision = 'b2c3d4e5f6a7'
down_revision = 'a1b2c3d4e5f6'
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column('ball_events', sa.Column('is_free_hit', sa.Boolean(), nullable=True, server_default='false'))


def downgrade() -> None:
    op.drop_column('ball_events', 'is_free_hit')
