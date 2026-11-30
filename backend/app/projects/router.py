"""
Proje endpoint'leri.

DB'deki dokümanın yapısı: backend/docs/db-design.md
"""

from datetime import datetime, timezone

from fastapi import APIRouter, Depends, status
from pymongo.asynchronous.database import AsyncDatabase

from app.db import get_db
from app.fake_auth.dependencies import get_current_username
from app.projects.schemas import ProjectCreate, ProjectOut

router = APIRouter(prefix="/api/projects", tags=["projects"])


@router.post("", status_code=status.HTTP_201_CREATED)
async def create_project(
    body: ProjectCreate,
    username: str = Depends(get_current_username),
    db: AsyncDatabase = Depends(get_db),
) -> ProjectOut:
    """Anket sonucuyla yeni bir proje oluşturur. İsteği gönderen kullanıcı projeye eklenir."""
    now = datetime.now(timezone.utc)

    # Anket seçimi → modülün açık/kapalı durumu.
    # GEÇİCİ: "ai" şimdilik "yes" sayılıyor. AI backend'i gelince "ai" seçilen
    # modüller için kararı burada AI verecek.
    modules = {
        name: {"enabled": choice != "no"}
        for name, choice in body.modules.model_dump().items()
    }

    project = {
        "title": body.title,
        "git_repo_name": body.git_repo_name,
        "git_url": body.git_url,
        "allowed_users": [username],
        "modules": modules,
        # Entegrasyonlar proje oluşturulurken alınmaz; ayarları sonra ayrı bir endpoint girecek.
        # GEÇİCİ: pat ve password şifrelenmeden saklanıyor, şifrelenecek.
        "tfs": {
            "status": "off",
            "url": None,
            "title": None,
            "pat": None,
            "checked_at": None,
        },
        "codebeamer": {
            "status": "off",
            "username": None,
            "password": None,
            "project_id": None,
            "tracker_id": None,
            "checked_at": None,
        },
        "created_at": now,
        "created_by": username,
        "updated_at": now,
    }

    result = await db.projects.insert_one(project)

    # _id dışarıya string "id" olarak verilir. ProjectOut tanımadığı alanları
    # (_id, pat, password...) yok sayar; gizli alanlar cevaba giremez.
    return ProjectOut(id=str(result.inserted_id), **project)
