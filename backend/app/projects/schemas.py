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

from pydantic import BaseModel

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
    """POST /api/projects isteğinin gövdesi."""

    title: NonEmptyStr
    git_repo_name: NonEmptyStr
    git_url: NonEmptyStr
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
    created_at: datetime
    created_by: str
    updated_at: datetime


class ProjectListItem(ProjectOut):
    """
    GET /api/projects'teki bir proje: ProjectOut + çağıranın okunmamış bildirim sayıları.
    Sayılar yalnızca listede döner; projeyi döndüren diğer endpoint'ler ProjectOut kullanır.
    """

    unread_notifications: NotificationCounts
