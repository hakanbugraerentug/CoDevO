"""
Proje endpoint'lerinin veri modelleri (Pydantic şemaları).

İstek ve cevap ayrı modellerdir:
- İstek (girdi): ProjectCreate — kullanıcının anketten gönderdiği veri.
- Cevap (çıktı): ProjectOut — API'nin dışarıya verdiği veri. DB'deki pat/password gibi
  gizli alanlar bu modellerde hiç tanımlı değil. Pydantic tanımsız alanları yok saydığı
  için bunlar cevaba yanlışlıkla da giremez.

DB'deki dokümanın tam yapısı: backend/docs/db-design.md
"""

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field

from app.common_types import NonEmptyStr
from app.notifications.schemas import NotificationCounts

# Anketteki üç şık: Evet / Hayır / AI karar versin.
ModuleChoice = Literal["yes", "no", "ai"]

# Entegrasyon durumu: ok = bağlı, off = yapılandırılmamış, err = bağlantı hatalı.
IntegrationStatus = Literal["ok", "off", "err"]

# 7 modülün id'leri; ModuleChoices ve ProjectModules'taki alan adlarıyla aynı.
ModuleId = Literal[
    "designer", "documenter", "structurer", "tester", "deployer", "security_reviewer", "analyzer"
]


# ---------- İstek (girdi) ----------


class ModuleChoices(BaseModel):
    """Anketin cevabı: 7 modülün her biri için bir seçim. Hepsi zorunlu."""

    designer: ModuleChoice
    documenter: ModuleChoice
    structurer: ModuleChoice
    tester: ModuleChoice
    deployer: ModuleChoice
    security_reviewer: ModuleChoice
    analyzer: ModuleChoice


class ProjectCreate(BaseModel):
    """
    POST /api/projects isteğinin gövdesi.

    pat: Repoya erişim anahtarı (TFS / Azure DevOps PAT). Repo bununla klonlanır; repo adresi
         TFS biçimindeyse (.../<proje>/_git/<repo>) TFS entegrasyonu da bununla kurulur.
    """

    title: NonEmptyStr
    git_repo_name: NonEmptyStr
    git_url: NonEmptyStr
    pat: NonEmptyStr
    modules: ModuleChoices


class ProjectUpdate(BaseModel):
    """
    PATCH /api/projects/{id} isteğinin gövdesi. Hepsi isteğe bağlı; yalnızca gönderilen
    alanlar değişir. Diğer alanların (allowed_users, modules...) kendi endpoint'leri var.
    """

    title: NonEmptyStr | None = None
    git_repo_name: NonEmptyStr | None = None
    git_url: NonEmptyStr | None = None


class AllowedUsersUpdate(BaseModel):
    """PUT /api/projects/{id}/allowed_users isteğinin gövdesi: üye listesinin tamamı."""

    allowed_users: list[NonEmptyStr]


class ModuleToggle(BaseModel):
    """PATCH /api/projects/{id}/modules/{module_id} isteğinin gövdesi."""

    enabled: bool


class TfsSettings(BaseModel):
    """
    PUT /api/projects/{id}/tfs isteğinin gövdesi.

    url: TFS / Azure DevOps proje adresi, ör. https://dev.azure.com/kurum/proje
         (repo adresi değil; repo adresi projenin git_url alanında).
    """

    url: NonEmptyStr
    pat: NonEmptyStr


class CodebeamerSettings(BaseModel):
    """
    PUT /api/projects/{id}/codebeamer isteğinin gövdesi.

    Sunucu adresi istenmez: bütün projeler .env'deki CODEBEAMER_URL'yi kullanır.
    """

    username: NonEmptyStr
    password: NonEmptyStr


class CodebeamerTrackers(BaseModel):
    """
    PUT /api/projects/{id}/codebeamer/trackers isteğinin gövdesi: Görevlendir'deki codeBeamer
    önerilerinin okunacağı codeBeamer projesi ve tracker'ları (ör. SGÖ, STT, YGÖ).
    """

    project_id: int
    tracker_ids: list[int] = Field(min_length=1)


class NightModeUpdate(BaseModel):
    """PUT /api/projects/{id}/night_mode isteğinin gövdesi: otonom gece modu açık mı?"""

    enabled: bool


# ---------- Cevap (çıktı) ----------


class ModuleState(BaseModel):
    enabled: bool


class ProjectModules(BaseModel):
    """Projedeki 7 modülün açık/kapalı durumu."""

    designer: ModuleState
    documenter: ModuleState
    structurer: ModuleState
    tester: ModuleState
    deployer: ModuleState
    security_reviewer: ModuleState
    analyzer: ModuleState


class IntegrationOut(BaseModel):
    """Bir entegrasyonun dışarıya gösterilen hali: yalnızca durum, kimlik bilgisi yok."""

    status: IntegrationStatus


class NightModeState(BaseModel):
    """Otonom gece modu: açıkken CoDevO görev verilmese de gece en uygun görevi seçip çalışır."""

    enabled: bool


class ProjectOut(BaseModel):
    """API'nin döndürdüğü proje. DB'deki _id dışarıya string 'id' olarak verilir."""

    id: str
    title: str
    git_repo_name: str
    git_url: str
    allowed_users: list[str]
    modules: ProjectModules
    tfs: IntegrationOut
    codebeamer: IntegrationOut
    # Dokümanda alan yoksa (henüz hiç ayarlanmamışsa) açık sayılır; tasarımda da açık başlar.
    # Bu yüzden proje oluşturulurken yazılmaz, ilk PUT .../night_mode ile oluşur.
    night_mode: NightModeState = NightModeState(enabled=True)
    created_at: datetime
    created_by: str
    updated_at: datetime


class ProjectListItem(ProjectOut):
    """
    GET /api/projects'teki bir proje: ProjectOut + çağıranın okunmamış bildirim sayıları.
    Sayılar yalnızca listede döner; projeyi döndüren diğer endpoint'ler ProjectOut kullanır.
    """

    unread_notifications: NotificationCounts
