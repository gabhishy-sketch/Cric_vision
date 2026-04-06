"""Add event_id, sequence_number, is_legal_delivery to ball_events

Revision ID: a1b2c3d4e5f6
Revises: 2831f79fa7b7
Create Date: 2026-03-28

Phase 2: Safe additive columns for event-sourcing readiness.
All columns nullable to not break existing data.
"""
from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision = 'a1b2c3d4e5f6'
down_revision = '2831f79fa7b7'
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Add idempotency key
    op.add_column('ball_events', sa.Column('event_id', sa.String(36), nullable=True))
    op.create_unique_constraint('uq_ball_events_event_id', 'ball_events', ['event_id'])

    # Add per-match strict ordering
    op.add_column('ball_events', sa.Column('sequence_number', sa.Integer(), nullable=True))

    # Add explicit legal delivery flag
    op.add_column('ball_events', sa.Column('is_legal_delivery', sa.Boolean(), nullable=True, server_default='true'))

    # Composite index for efficient sequence lookups
    op.create_index('ix_ball_events_match_seq', 'ball_events', ['match_id', 'sequence_number'])


def downgrade() -> None:
    op.drop_index('ix_ball_events_match_seq', table_name='ball_events')
    op.drop_column('ball_events', 'is_legal_delivery')
    op.drop_column('ball_events', 'sequence_number')
    op.drop_constraint('uq_ball_events_event_id', 'ball_events', type_='unique')
    op.drop_column('ball_events', 'event_id')
