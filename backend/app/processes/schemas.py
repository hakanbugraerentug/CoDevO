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
    """
    Bir alt görev (adım). Bölününce yalnızca ilk dört alan dolar; diğerlerini gece çalıştırıcısı
    (app/runner/process.py) yazar. Varsayılanlar, henüz çalışmamış adımlar içindir.
    """

    number: int
    title: str
    # Tahmini süre (dakika).
    minutes: int
    status: SubTaskStatus
    # Adımın commit'inin tam hash'i. Adım kod değiştirmediyse ya da başarısız olduysa null.
    commit: str | None = None
    # Claude'un yazdığı commit mesajı (commit atılmasa da saklanır).
    commit_message: str | None = None
    # Claude'un adımda yaptıklarının kısa özeti; sonraki adımların prompt'una da girer.
    summary: str | None = None
    # Commit'te eklenen / silinen satır sayısı. Bitmiş Görevler'in sekmelerindeki +/- sayıları.
    additions: int = 0
    deletions: int = 0
    started_at: datetime | None = None
    finished_at: datetime | None = None
    # Adım başarısız olduysa nedeni (claude -p'nin hatası).
    error: str | None = None


# Push log satırının rengi (frontend'deki PushLogTone): command = çalıştırılan komut,
# plain = normal çıktı, success = yeşil, error = kırmızı.
PushLineTone = Literal["command", "plain", "success", "error"]


class PushLine(BaseModel):
    text: str
    tone: PushLineTone


class PushResult(BaseModel):
    """Görevin dalının son push'u (POST .../push). ok = uzak depo kabul etti, err = reddetti / hata."""

    status: Literal["ok", "err"]
    lines: list[PushLine]
    at: datetime


class DiffFile(BaseModel):
    """Bir commit'te değişen tek dosya. Biçim: app/runner/diff.py."""

    path: str
    is_new: bool
    lines: list[str]


class StepCommit(BaseModel):
    """GET .../commits cevabındaki bir adım: commit'i ve diff'i."""

    number: int
    commit: str
    # Commit'in yazarı (gece çalıştırıcısı: AGENT_GIT_EMAIL). Okunamadıysa null.
    author_email: str | None = None
    files: list[DiffFile]
    # Commit klonda okunamadıysa (klon silinmiş, yeniden klonlanmış) nedeni; files boş olur.
    error: str | None = None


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
    # Aşağıdakileri gece çalıştırıcısı yazar; görev çalışmaya başlamadan null.
    # Görevin dalı, ör. "codevo/20261202-0100-tfs-4821".
    branch: str | None = None
    # Dalın açıldığı uzak dal (ör. "master") ve o anki commit'i.
    base_branch: str | None = None
    base_commit: str | None = None
    started_at: datetime | None = None
    finished_at: datetime | None = None
    # Görev başarısız olduysa nedeni (adım hatası, git hatası, bölme hatası...).
    error: str | None = None
    # Dalın son push'u; hiç push edilmediyse null.
    push: PushResult | None = None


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
