"""
Bildirimlerin veri modelleri (Pydantic şemaları).

- NotificationCreate: Yeni bildirimin girdisi. Hem POST isteğinin gövdesi hem de
  create_notification()'ın değerleri denetlemek için kullandığı model.
- NotificationOut: API'nin döndürdüğü bildirim. DB'deki ObjectId'ler string olarak verilir.

DB'deki dokümanın yapısı: backend/docs/db-design.md → "notifications"
"""

from datetime import datetime
from typing import Literal

from pydantic import BaseModel

from app.projects.schemas import NonEmptyStr

# Bildirimin ait olabileceği 9 değer: 7 modül + Görevlendir (tasks) ve Bitmiş Görevler
# (finished_tasks). Bu ikisi modül değildir; yalnızca bildirimlerde geçerlidir.
NotificationModuleId = Literal[
    "designer",
    "documenter",
    "structurer",
    "tester",
    "deployer",
    "security_reviewer",
    "analyzer",
    "tasks",
    "finished_tasks",
]


class NotificationCreate(BaseModel):
    """Yeni bildirim. read_by ve created_at'i sunucu doldurur; burada tanımlı değiller."""

    module_id: NotificationModuleId
    title: NonEmptyStr
    description: NonEmptyStr


class NotificationOut(BaseModel):
    """API'nin döndürdüğü bildirim. _id → id, project_id ObjectId → string."""

    id: str
    project_id: str
    module_id: NotificationModuleId
    title: str
    description: str
    read_by: list[str]
    created_at: datetime
