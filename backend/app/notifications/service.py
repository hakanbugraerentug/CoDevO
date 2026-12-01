"""
Bildirim işlemleri. Modüller backend'in içinden, endpoint'ler HTTP isteğiyle bildirimlere
buradaki fonksiyonlarla dokunur.

DB'deki dokümanın yapısı: backend/docs/db-design.md → "notifications"
"""

from datetime import datetime, timezone

from bson import ObjectId
from pymongo.asynchronous.database import AsyncDatabase

from app.notifications.schemas import NotificationCreate, NotificationModuleId, NotificationOut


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
    result = await db.notifications.insert_one(notification)

    return NotificationOut(
        id=str(result.inserted_id),
        project_id=str(project_id),
        module_id=data.module_id,
        title=data.title,
        description=data.description,
        read_by=[],
        created_at=notification["created_at"],
    )
