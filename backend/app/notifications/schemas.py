"""
Bildirimlerin veri modelleri (Pydantic şemaları).

- NotificationCreate: Yeni bildirimin girdisi. Hem POST isteğinin gövdesi hem de
  create_notification()'ın değerleri denetlemek için kullandığı model.
- NotificationOut: API'nin döndürdüğü bildirim. DB'deki ObjectId'ler string olarak verilir.
- NotificationCounts: Her module_id için okunmamış bildirim sayısı (proje listesinde).

DB'deki dokümanın yapısı: backend/docs/db-design.md → "notifications"
"""

from datetime import datetime
from typing import Literal

from pydantic import BaseModel

from app.common_types import NonEmptyStr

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


class NotificationCounts(BaseModel):
    """
    Her module_id için okunmamış bildirim sayısı. Alanlar NotificationModuleId'deki 9 değerle
    aynı. Hepsi her zaman bulunur; bildirimi olmayanlar varsayılan değerle 0'dır.
    """

    designer: int = 0
    documenter: int = 0
    structurer: int = 0
    tester: int = 0
    deployer: int = 0
    security_reviewer: int = 0
    analyzer: int = 0
    tasks: int = 0
    finished_tasks: int = 0
