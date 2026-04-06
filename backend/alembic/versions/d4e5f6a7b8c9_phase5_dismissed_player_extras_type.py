"""Phase 5: Add dismissed_player_id and extras_type to ball_events

Revision ID: d4e5f6a7b8c9
Revises: c3d4e5f6a7b8
Create Date: 2026-03-30

Additive-only schema evolution. Both columns nullable. No data loss.
"""
from alembic import op
import sqlalchemy as sa

revision = 'd4e5f6a7b8c9'
down_revision = 'c3d4e5f6a7b8'
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Create ExtrasType enum
    extras_type_enum = sa.Enum('none', 'wide', 'no_ball', 'bye', 'leg_bye', name='extrastype')
    extras_type_enum.create(op.get_bind(), checkfirst=True)

    # Add columns — both nullable for backward compat
    op.add_column('ball_events', sa.Column('dismissed_player_id', sa.Integer(), nullable=True))
    op.add_column('ball_events', sa.Column('extras_type', extras_type_enum, nullable=True))

    # Add FK constraint for dismissed_player_id
    op.create_foreign_key(
        'fk_ball_events_dismissed_player',
        'ball_events', 'players',
        ['dismissed_player_id'], ['id']
    )


def downgrade() -> None:
    op.drop_constraint('fk_ball_events_dismissed_player', 'ball_events', type_='foreignkey')
    op.drop_column('ball_events', 'extras_type')
    op.drop_column('ball_events', 'dismissed_player_id')

    # Drop enum
    sa.Enum(name='extrastype').drop(op.get_bind(), checkfirst=True)
