"""Module 16 — versionning GED."""
from __future__ import annotations

import io

from fastapi import UploadFile

from app.services import document_service
from tests._helpers import admin_headers, mission_cycle


def _upload(nom, contenu):
    return UploadFile(filename=nom, file=io.BytesIO(contenu))


def test_versionning(client, db_session):
    h = admin_headers(client); mid, _ = mission_cycle(db_session)
    doc = document_service.enregistrer(db_session, mid, _upload("piece.txt", b"version un"), "", 1)
    assert doc.version == 1
    r = client.post(f"/missions/{mid}/documents/{doc.id}/versions", headers=h,
                    files={"fichier": ("piece.txt", io.BytesIO(b"version deux plus longue"), "text/plain")})
    assert r.status_code == 201, r.text
    v2 = r.json()
    assert v2["version"] == 2 and v2["nb_versions"] == 2
    lst = client.get(f"/missions/{mid}/documents", headers=h).json()
    assert len(lst) == 1 and lst[0]["id"] == v2["id"] and lst[0]["version"] == 2 and lst[0]["nb_versions"] == 2
    hist = client.get(f"/missions/{mid}/documents/{doc.id}/versions", headers=h).json()
    assert [x["version"] for x in hist] == [1, 2]
    # Historique accessible aussi depuis la v2
    hist2 = client.get(f"/missions/{mid}/documents/{v2['id']}/versions", headers=h).json()
    assert [x["version"] for x in hist2] == [1, 2]


def test_document_introuvable(client, db_session):
    h = admin_headers(client); mid, _ = mission_cycle(db_session)
    assert client.get(f"/missions/{mid}/documents/99999/versions", headers=h).status_code == 404
    assert client.get("/missions/999999/documents", headers=h).status_code == 404
