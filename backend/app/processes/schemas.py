"""
Görevlerin (processes) veri modelleri (Pydantic şemaları).

- ProcessCreate: POST isteğinin gövdesi (Görevlendir'deki "Kuyruğa ekle").
- ProcessOut: API'nin döndürdüğü görev. DB'deki ObjectId'ler string olarak verilir.

DB'deki dokümanın yapısı: backend/docs/db-design.md → "processes"
"""

from datetime import datetime
from typing import Literal

from pydantic import BaseModel

from app.common_types import NonEmptyStr
from app.processes.night import NightHour

# Görevin durumu. Akış: db-design.md → "processes" → "Durumlar".
ProcessStatus = Literal["splitting", "queued", "running", "done", "failed", "cancelled"]

# Bekleyen görevler: henüz çalışmamış ve iptal edilmemiş olanlar. Gece yoğunluğu bunlardan
# hesaplanır; yalnızca bunlar iptal edilebilir.
PENDING_STATUSES: tuple[ProcessStatus, ...] = ("splitting", "queued")

# Bir alt görevin durumu. Bölününce hepsi "pending"; diğerlerini çalıştırıcı yazacak.
SubTaskStatus = Literal["pending", "running", "done", "failed"]

# Görev bir öneriden geldiyse önerinin kaynağı (Görevlendir'deki öneri penceresinin üç sütunu).
SourceType = Literal["tfs", "codebeamer", "agents"]


class ProcessSource(BaseModel):
    """Görevin geldiği öneri, ör. { type: "tfs", ref: "#4821" }."""

    type: SourceType
    # Kaynaktaki numarası ya da kısa bağlamı: "#4821", "YGÖ-112", "kapsam %58".
    ref: NonEmptyStr


class ProcessCreate(BaseModel):
    """POST /api/projects/{id}/processes isteğinin gövdesi."""

    description: NonEmptyStr
    # "Hemen alt görevlere ayır": true ise görev eklenir eklenmez bölünür, false ise gece.
    split_now: bool
    # Seçilen başlangıç saati; 9 gece saatinden biri değilse 422.
    start_hour: NightHour
    source: ProcessSource | None = None


class SubTask(BaseModel):
    """Bir alt görev (adım)."""

    number: int
    title: str
    # Tahmini süre (dakika).
    minutes: int
    status: SubTaskStatus


class ProcessOut(BaseModel):
    """API'nin döndürdüğü görev. _id → id, project_id ObjectId → string."""

    id: str
    project_id: str
    description: str
    split_now: bool
    status: ProcessStatus
    start_at: datetime
    sub_tasks: list[SubTask]
    source: ProcessSource | None
    split_error: str | None
    created_by: str
    created_at: datetime
    updated_at: datetime


class NightHourLoad(BaseModel):
    """Gecenin bir saatinin doluluğu."""

    hour: NightHour
    # O saatin başladığı an (UTC).
    start: datetime
    # Kapasitenin yüzde kaçı dolu (0–100).
    load: int
    # Saatin dilimi bitti mi? Bu saati seçen görev bir sonraki geceye yazılır.
    passed: bool


class NightLoadOut(BaseModel):
    """GET /api/night-load cevabı: bu gecenin saat saat doluluğu ve kuyruk."""

    # Bu gecenin başladığı an (20:00, UTC).
    night_start: datetime
    # Bir saatte sığan iş, dakika: 60 × aynı anda çalışabilen görev sayısı.
    capacity_minutes: int
    # Adımları belli olmayan görevin tahmini süresi, dakika. Frontend yeni görevin ekleyeceği
    # doluluğu bununla hesaplar.
    default_task_minutes: int
    # Bu gece bekleyen (splitting / queued) görev sayısı, bütün projelerde.
    queued_count: int
    # Dilimi bitmemiş saatlerin en az dolu olanı; eşitlikte erken olan. Varsayılan başlangıç saati.
    calmest_hour: NightHour
    hours: list[NightHourLoad]
