"""
Bildirim endpoint'leri. Bildirimler projeye bağlı olduğu için adresleri projenin altındadır.

Modüller bildirimi backend'in içinden create_notification() ile oluşturur; buradaki POST
aynı fonksiyonu HTTP'ye açar (şimdilik test ve elle oluşturma için).

DB'deki dokümanın yapısı: backend/docs/db-design.md → "notifications"
"""

from fastapi import APIRouter, Depends, status
from pymongo.asynchronous.database import AsyncDatabase

from app.db import get_db
from app.fake_auth.dependencies import get_current_username
from app.notifications.schemas import NotificationCreate, NotificationOut
from app.notifications.service import create_notification
from app.projects.router import find_project_for_user

router = APIRouter(prefix="/api/projects/{project_id}/notifications", tags=["notifications"])


@router.post("", status_code=status.HTTP_201_CREATED)
async def create_project_notification(
    project_id: str,
    body: NotificationCreate,
    username: str = Depends(get_current_username),
    db: AsyncDatabase = Depends(get_db),
) -> NotificationOut:
    """Projeye yeni bir bildirim ekler. Proje yoksa ya da çağıran üye değilse 404."""
    # Erişim kontrolü: id bozuk, proje yok ya da çağıran üye değil → 404.
    project = await find_project_for_user(db, project_id, username)

    # project["_id"] DB'deki ObjectId; bildirim projeye bununla bağlanır.
    return await create_notification(
        db, project["_id"], body.module_id, body.title, body.description
    )
