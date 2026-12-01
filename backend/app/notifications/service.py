"""
Bildirim işlemleri. Modüller backend'in içinden, endpoint'ler HTTP isteğiyle bildirimlere
buradaki fonksiyonlarla dokunur.

DB'deki dokümanın yapısı: backend/docs/db-design.md → "notifications"
"""

from datetime import datetime, timezone

from bson import ObjectId
from pymongo.asynchronous.database import AsyncDatabase

from app.notifications.schemas import (
    NotificationCounts,
    NotificationCreate,
    NotificationModuleId,
    NotificationOut,
)


async def create_notification(
    db: AsyncDatabase,
    project_id: ObjectId,
    module_id: NotificationModuleId,
    title: str,
    description: str,
) -> NotificationOut:
    """
    Projeye yeni bir bildirim ekler ve kaydedilen bildirimi döner.

    Erişim kontrolü yapmaz: modüller bunu backend'in içinden çağırır. HTTP'den gelen
    isteklerde kontrolü endpoint yapar (find_project_for_user).
    """
    # Modüller bu fonksiyonu doğrudan çağırdığı için değerleri POST isteğiyle aynı kurallarla
    # burada da denetliyoruz: geçersiz module_id ya da boş başlık → pydantic.ValidationError.
    # Başlık ve açıklamanın baştaki/sondaki boşlukları da burada silinir.
    data = NotificationCreate(module_id=module_id, title=title, description=description)

    notification = {
        "project_id": project_id,
        "module_id": data.module_id,
        "title": data.title,
        "description": data.description,
        "read_by": [],  # Henüz kimse okumadı.
        "created_at": datetime.now(timezone.utc),
    }
    # insert_one, DB'nin verdiği _id'yi notification sözlüğüne de ekler.
    await db.notifications.insert_one(notification)
    return to_notification_out(notification)


def to_notification_out(doc: dict) -> NotificationOut:
    """DB'deki bildirim dokümanını API'nin döndürdüğü biçime çevirir: ObjectId'ler string olur."""
    return NotificationOut(
        id=str(doc["_id"]),
        project_id=str(doc["project_id"]),
        module_id=doc["module_id"],
        title=doc["title"],
        description=doc["description"],
        read_by=doc["read_by"],
        created_at=doc["created_at"],
    )


async def count_unread_by_module(
    db: AsyncDatabase, project_ids: list[ObjectId], username: str
) -> dict[ObjectId, NotificationCounts]:
    """
    Verilen projelerin her biri için, kullanıcının okumadığı bildirimleri module_id'ye göre
    sayar. Bütün projeler tek sorguda sayılır. Bildirimi olmayan proje de sonuçta yer alır
    (sayılarının hepsi 0).
    """
    pipeline = [
        # Bu projelerin bildirimleri (project_id indeksi), kullanıcının okumadıkları:
        # read_by bir dizi; {"$ne": username} "dizide username yok" demek.
        {"$match": {"project_id": {"$in": project_ids}, "read_by": {"$ne": username}}},
        # Her (proje, modül) ikilisi için tek satır: o ikilideki bildirim sayısı.
        {
            "$group": {
                "_id": {"project_id": "$project_id", "module_id": "$module_id"},
                "count": {"$sum": 1},
            }
        },
    ]
    cursor = await db.notifications.aggregate(pipeline)
    rows = await cursor.to_list()

    # Satırları projeye göre topla: {project_id: {"tester": 2, "tasks": 1}}
    by_project = {project_id: {} for project_id in project_ids}
    for row in rows:
        by_project[row["_id"]["project_id"]][row["_id"]["module_id"]] = row["count"]

    # Satırı gelmeyen modüller NotificationCounts'un varsayılanıyla 0 olur.
    return {project_id: NotificationCounts(**modules) for project_id, modules in by_project.items()}
