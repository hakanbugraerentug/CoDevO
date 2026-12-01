"""
Bildirim endpoint'leri. Bildirimler projeye bağlı olduğu için adresleri projenin altındadır.

Modüller bildirimi backend'in içinden create_notification() ile oluşturur; buradaki POST
aynı fonksiyonu HTTP'ye açar (şimdilik test ve elle oluşturma için).

Bütün endpoint'ler önce find_project_for_user() çağırır: id bozuksa, proje yoksa ya da çağıran
üye değilse 404.

DB'deki dokümanın yapısı: backend/docs/db-design.md → "notifications"
"""

from bson import ObjectId
from fastapi import APIRouter, Depends, HTTPException, status
from pymongo.asynchronous.database import AsyncDatabase

from app.db import get_db
from app.fake_auth.dependencies import get_current_username
from app.notifications.schemas import NotificationCreate, NotificationModuleId, NotificationOut
from app.notifications.service import create_notification, to_notification_out
from app.projects.router import find_project_for_user

router = APIRouter(prefix="/api/projects/{project_id}/notifications", tags=["notifications"])


@router.get("")
async def list_project_notifications(
    project_id: str,
    module_id: NotificationModuleId | None = None,
    username: str = Depends(get_current_username),
    db: AsyncDatabase = Depends(get_db),
) -> list[NotificationOut]:
    """
    Projenin bildirimlerini döner; en yeni en üstte. ?module_id=... verilirse yalnızca o
    modülünkiler. Okunmuşlar da döner; çağıranın okuyup okumadığı read_by'dan anlaşılır.
    """
    project = await find_project_for_user(db, project_id, username)

    query = {"project_id": project["_id"]}
    if module_id is not None:
        query["module_id"] = module_id

    # GEÇİCİ: Sayfalama yok; projenin bütün bildirimleri tek seferde döner.
    cursor = db.notifications.find(query).sort("created_at", -1)
    docs = await cursor.to_list()
    return [to_notification_out(doc) for doc in docs]


@router.post("", status_code=status.HTTP_201_CREATED)
async def create_project_notification(
    project_id: str,
    body: NotificationCreate,
    username: str = Depends(get_current_username),
    db: AsyncDatabase = Depends(get_db),
) -> NotificationOut:
    """Projeye yeni bir bildirim ekler."""
    project = await find_project_for_user(db, project_id, username)

    # project["_id"] DB'deki ObjectId; bildirim projeye bununla bağlanır.
    return await create_notification(
        db, project["_id"], body.module_id, body.title, body.description
    )


@router.post("/read", status_code=status.HTTP_204_NO_CONTENT)
async def mark_notifications_read(
    project_id: str,
    module_id: NotificationModuleId | None = None,
    username: str = Depends(get_current_username),
    db: AsyncDatabase = Depends(get_db),
) -> None:
    """
    Projenin bütün bildirimlerini çağıran için okundu yapar. ?module_id=... verilirse
    yalnızca o modülünkileri. Diğer üyelerin okundu durumu değişmez.
    """
    project = await find_project_for_user(db, project_id, username)

    query = {"project_id": project["_id"]}
    if module_id is not None:
        query["module_id"] = module_id

    # $addToSet: ad read_by'da zaten varsa tekrar eklemez. Aynı istek iki kez gelse de
    # liste çoğalmaz.
    await db.notifications.update_many(query, {"$addToSet": {"read_by": username}})


@router.post("/{notification_id}/read", status_code=status.HTTP_204_NO_CONTENT)
async def mark_notification_read(
    project_id: str,
    notification_id: str,
    username: str = Depends(get_current_username),
    db: AsyncDatabase = Depends(get_db),
) -> None:
    """Tek bir bildirimi çağıran için okundu yapar. Bildirim bu projede değilse 404."""
    project = await find_project_for_user(db, project_id, username)

    if not ObjectId.is_valid(notification_id):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Bildirim bulunamadı.")

    # project_id de sorguda: başka bir projenin bildirimi bu adresten işaretlenemez.
    result = await db.notifications.update_one(
        {"_id": ObjectId(notification_id), "project_id": project["_id"]},
        {"$addToSet": {"read_by": username}},
    )
    if result.matched_count == 0:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Bildirim bulunamadı.")
