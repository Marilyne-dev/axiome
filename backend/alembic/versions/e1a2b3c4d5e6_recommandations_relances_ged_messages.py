"""Recommandations enrichies, relances confirmations, versionning GED, messages portail

Revision ID: e1a2b3c4d5e6
Revises: d4a9f2c61b73
Create Date: 2026-12-02

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = 'e1a2b3c4d5e6'
down_revision: Union[str, Sequence[str], None] = 'd4a9f2c61b73'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    with op.batch_alter_table('recommendations', schema=None) as batch_op:
        batch_op.add_column(sa.Column('priorite', sa.String(length=20), nullable=False, server_default='normale'))
        batch_op.add_column(sa.Column('responsable', sa.String(length=120), nullable=False, server_default=''))
        batch_op.add_column(sa.Column('echeance', sa.Date(), nullable=True))
        batch_op.add_column(sa.Column('plan_action', sa.Text(), nullable=False, server_default=''))
    with op.batch_alter_table('confirmations', schema=None) as batch_op:
        batch_op.add_column(sa.Column('nb_relances', sa.Integer(), nullable=False, server_default='0'))
        batch_op.add_column(sa.Column('derniere_relance_at', sa.DateTime(), nullable=True))
    with op.batch_alter_table('documents', schema=None) as batch_op:
        batch_op.add_column(sa.Column('version', sa.Integer(), nullable=False, server_default='1'))
        batch_op.add_column(sa.Column('racine_id', sa.Integer(), nullable=True))
        batch_op.create_index('ix_documents_racine_id', ['racine_id'], unique=False)
    op.create_table(
        'messages_portail',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('mission_id', sa.Integer(), nullable=False),
        sa.Column('auteur_id', sa.Integer(), nullable=False),
        sa.Column('auteur_role', sa.String(length=20), nullable=False, server_default='cabinet'),
        sa.Column('corps', sa.Text(), nullable=False, server_default=''),
        sa.Column('lu', sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(['mission_id'], ['missions.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index('ix_messages_portail_mission_id', 'messages_portail', ['mission_id'], unique=False)


def downgrade() -> None:
    op.drop_index('ix_messages_portail_mission_id', table_name='messages_portail')
    op.drop_table('messages_portail')
    with op.batch_alter_table('documents', schema=None) as batch_op:
        batch_op.drop_index('ix_documents_racine_id')
        batch_op.drop_column('racine_id')
        batch_op.drop_column('version')
    with op.batch_alter_table('confirmations', schema=None) as batch_op:
        batch_op.drop_column('derniere_relance_at')
        batch_op.drop_column('nb_relances')
    with op.batch_alter_table('recommendations', schema=None) as batch_op:
        batch_op.drop_column('plan_action')
        batch_op.drop_column('echeance')
        batch_op.drop_column('responsable')
        batch_op.drop_column('priorite')
