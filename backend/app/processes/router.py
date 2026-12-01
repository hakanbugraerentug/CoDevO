"""
Görev (process) endpoint'leri. Görevler projeye bağlı olduğu için adresleri projenin altındadır.

Bütün endpoint'ler önce find_project_for_user() çağırır: id bozuksa, proje yoksa ya da çağıran
üye değilse 404.

DB'deki dokümanın yapısı: backend/docs/db-design.md → "processes"
"""

from datetime import datetime, timezone

from bson import ObjectId
from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query, status
from pymongo import ReturnDocument
from pymongo.asynchronous.database import AsyncDatabase

from app.db import get_db
from app.fake_auth.dependencies import get_current_username
from app.processes.night import start_at_for_hour
from app.processes.schemas import PENDING_STATUSES, ProcessCreate, ProcessOut, ProcessStatus
from app.processes.service import to_process_out
from app.processes.splitter import split_in_background
from app.projects.router import find_project_for_user

router = APIRouter(prefix="/api/projects/{project_id}/processes", tags=["processes"])


async def find_process(db: AsyncDatabase, project: dict, process_id: str) -> dict:
    """
    Projenin görevini döner; yoksa 404. Önce find_project_for_user() ile proje alınmış olmalı.
    Sorguda project_id de var: başka bir projenin görevi bu adresten okunamaz.
    """
    if not ObjectId.is_valid(process_id):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Görev bulunamadı.")

    doc = await db.processes.find_one({"_id": ObjectId(process_id), "project_id": project["_id"]})
    if doc is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Görev bulunamadı.")
    return doc


@router.get("")
async def list_processes(
    project_id: str,
    # Query(): liste tipindeki bir parametrenin adresten okunması için gerekli.
    # ?status=done&status=failed → ["done", "failed"]. Verilmezse bütün görevler.
    status_filter: list[ProcessStatus] | None = Query(None, alias="status"),
    username: str = Depends(get_current_username),
    db: AsyncDatabase = Depends(get_db),
) -> list[ProcessOut]:
    """Projenin görevlerini döner; en son eklenen en üstte. ?status=... ile duruma göre süzülür."""
    project = await find_project_for_user(db, project_id, username)

    query = {"project_id": project["_id"]}
    if status_filter:
        query["status"] = {"$in": status_filter}

    # GEÇİCİ: Sayfalama yok; projenin bütün görevleri tek seferde döner.
    cursor = db.processes.find(query).sort("created_at", -1)
    docs = await cursor.to_list()
    return [to_process_out(doc) for doc in docs]


@router.get("/{process_id}")
async def get_process(
    project_id: str,
    process_id: str,
    username: str = Depends(get_current_username),
    db: AsyncDatabase = Depends(get_db),
) -> ProcessOut:
    """Tek bir görevi döner. Görevlendir, bölme bitti mi diye bunu sorar."""
    project = await find_project_for_user(db, project_id, username)
    return to_process_out(await find_process(db, project, process_id))


@router.post("", status_code=status.HTTP_201_CREATED)
async def create_process(
    project_id: str,
    body: ProcessCreate,
    background_tasks: BackgroundTasks,
    username: str = Depends(get_current_username),
    db: AsyncDatabase = Depends(get_db),
) -> ProcessOut:
    """
    Görevi kuyruğa ekler (Görevlendir'deki "Kuyruğa ekle"). Projedeki herkes yapabilir.

    split_now açıksa görev "splitting" olarak kaydedilir ve cevap hemen döner; claude -p görevi
    arka planda böler, bitince görev "queued" olur. Görevlendir bunu GET .../{pid} ile sorar.
    """
    project = await find_project_for_user(db, project_id, username)
    now = datetime.now(timezone.utc)

    process = {
        "project_id": project["_id"],
        "description": body.description,
        "split_now": body.split_now,
        "status": "splitting" if body.split_now else "queued",
        # "01:00" → bu gecenin (dilimi bittiyse ertesi gecenin) 01:00'i, UTC.
        "start_at": start_at_for_hour(body.start_hour, now),
        # Alt görevler bölününce dolar.
        "sub_tasks": [],
        "source": body.source.model_dump() if body.source else None,
        "split_error": None,
        "created_by": username,
        "created_at": now,
        "updated_at": now,
    }
    # insert_one, DB'nin verdiği _id'yi process sözlüğüne de ekler.
    await db.processes.insert_one(process)

    if body.split_now:
        # BackgroundTasks: verilen fonksiyon cevap gönderildikten sonra çalışır; istek Claude'u
        # beklemez. Projenin id'si (metin) projenin klasörünü bulmak için.
        background_tasks.add_task(
            split_in_background, db, process["_id"], str(project["_id"]), body.description
        )

    return to_process_out(process)


@router.post("/{process_id}/cancel")
async def cancel_process(
    project_id: str,
    process_id: str,
    username: str = Depends(get_current_username),
    db: AsyncDatabase = Depends(get_db),
) -> ProcessOut:
    """
    Bekleyen (splitting ya da queued) görevi iptal eder; kayıt silinmez, durumu "cancelled" olur.
    Projedeki herkes yapabilir. Çalışan, bitmiş ya da zaten iptal edilmiş görev 409.
    """
    project = await find_project_for_user(db, project_id, username)
    doc = await find_process(db, project, process_id)

    # Koşulda durum da var: okumayla yazma arasında görev çalışmaya başlamışsa iptal edilmez.
    # Bölme sürerken iptal edilirse bölmenin sonucu yazılmaz (split_in_background da durumu sorar).
    updated = await db.processes.find_one_and_update(
        {"_id": doc["_id"], "status": {"$in": list(PENDING_STATUSES)}},
        {"$set": {"status": "cancelled", "updated_at": datetime.now(timezone.utc)}},
        return_document=ReturnDocument.AFTER,
    )
    if updated is None:
        raise HTTPException(
            status.HTTP_409_CONFLICT,
            f"Yalnızca bekleyen görev iptal edilebilir; görevin durumu: {doc['status']}.",
        )
    return to_process_out(updated)
