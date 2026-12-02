"""Module 19 — Messagerie du portail client (échanges cabinet <-> client par mission)."""
from __future__ import annotations

from sqlalchemy import Boolean, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, TimestampMixin


class MessagePortail(Base, TimestampMixin):
    __tablename__ = "messages_portail"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    mission_id: Mapped[int] = mapped_column(ForeignKey("missions.id", ondelete="CASCADE"), nullable=False, index=True)
    auteur_id: Mapped[int] = mapped_column(Integer, nullable=False)
    auteur_role: Mapped[str] = mapped_column(String(20), default="cabinet")  # cabinet | client
    corps: Mapped[str] = mapped_column(Text, default="")
    lu: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
