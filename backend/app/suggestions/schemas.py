"""
Görev önerilerinin veri modelleri (Pydantic şemaları).

Görevlendir'deki "Benim yerime görev öner" penceresinin üç sütunu üç kaynaktan gelir: TFS,
codeBeamer ve ajanlar. Üçü de aynı biçimde döner (SuggestionList); sütun kaynağın durumunu
(bağlı değil / hata) da gösterebilsin diye listenin yanında bir durum vardır.

- AgentSuggestionCreate: ajan önerisinin girdisi (DB'de saklanan tek kaynak).
- SuggestionItem: bir öneri kartı.
- SuggestionList: bir kaynağın cevabı.

DB'deki dokümanın yapısı: backend/docs/db-design.md → "suggestions"
"""

from typing import Literal

from pydantic import BaseModel

from app.common_types import NonEmptyStr
from app.projects.schemas import ModuleId

# Kaynağın durumu: ok = öneriler okundu, off = entegrasyon ayarlı değil, err = okunamadı.
# Projelerdeki entegrasyon durumuyla (IntegrationStatus) aynı değerler.
SourceStatus = Literal["ok", "off", "err"]

# Öneriyi yapan ajanın kartta görünen etiketi. Ajanlar 7 modülün ajanlarıdır.
AGENT_TAGS: dict[str, str] = {
    "designer": "Designer",
    "documenter": "Documenter",
    "structurer": "Architecture",
    "tester": "Test",
    "deployer": "Deployment",
    "security_reviewer": "Security",
    "analyzer": "Analysis",
}


class AgentSuggestionCreate(BaseModel):
    """
    Yeni ajan önerisi. Hem POST isteğinin gövdesi hem de create_suggestion()'ın değerleri
    denetlemek için kullandığı model.
    """

    # Öneriyi yapan ajan (modül id'si, ör. "security_reviewer").
    agent: ModuleId
    # Kısa bağlam, ör. "kapsam %58", "3 bağımlılık".
    reference: NonEmptyStr
    title: NonEmptyStr
    # Kartın altındaki küçük bilgi, ör. önem derecesi "Yüksek".
    meta: NonEmptyStr
    # "Görev yap"a basılınca editöre yazılacak görev açıklaması.
    description: NonEmptyStr


class SuggestionItem(BaseModel):
    """Bir öneri kartı. Üç kaynakta da aynı biçim."""

    # Kaynaktaki kimliği (TFS work item no, codeBeamer madde no, ajan önerisinin _id'si).
    id: str
    # Kısa tür etiketi, ör. "Bug", "YGÖ", "Security".
    tag: str
    # Kaynaktaki numarası ya da kısa bağlamı, ör. "#4821", "YGÖ-112", "kapsam %58".
    reference: str
    title: str
    # Kartın altındaki küçük bilgi, ör. "Öncelik 1".
    meta: str
    # "Görev yap"a basılınca editöre yazılacak görev açıklaması.
    description: str


class SuggestionList(BaseModel):
    """Bir kaynağın önerileri ve kaynağın durumu."""

    status: SourceStatus
    items: list[SuggestionItem]
