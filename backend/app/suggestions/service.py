"""
Ajan önerisi işlemleri. Ajanlar önerilerini backend'in içinden create_suggestion() ile ekler;
endpoint'ler HTTP isteğiyle aynı fonksiyonları kullanır.

DB'deki dokümanın yapısı: backend/docs/db-design.md → "suggestions"
"""

from datetime import datetime, timezone

from bson import ObjectId
from pymongo.asynchronous.database import AsyncDatabase

from app.projects.schemas import ModuleId
from app.suggestions.schemas import AGENT_TAGS, AgentSuggestionCreate, SuggestionItem


async def create_suggestion(
    db: AsyncDatabase,
    project_id: ObjectId,
    agent: ModuleId,
    reference: str,
    title: str,
    meta: str,
    description: str,
) -> SuggestionItem:
    """
    Projeye yeni bir ajan önerisi ekler ve kartını döner.

    Erişim kontrolü yapmaz: ajanlar bunu backend'in içinden çağırır. HTTP'den gelen isteklerde
    kontrolü endpoint yapar (find_project_for_user).
    """
    # Ajanlar bu fonksiyonu doğrudan çağırdığı için değerler POST isteğiyle aynı kurallarla
    # burada da denetlenir: geçersiz agent ya da boş metin → pydantic.ValidationError.
    data = AgentSuggestionCreate(
        agent=agent, reference=reference, title=title, meta=meta, description=description
    )

    suggestion = {"project_id": project_id, **data.model_dump(), "created_at": datetime.now(timezone.utc)}
    # insert_one, DB'nin verdiği _id'yi suggestion sözlüğüne de ekler.
    await db.suggestions.insert_one(suggestion)
    return to_suggestion_item(suggestion)


def to_suggestion_item(doc: dict) -> SuggestionItem:
    """DB'deki ajan önerisini kart biçimine çevirir: etiket ajandan türetilir."""
    return SuggestionItem(
        id=str(doc["_id"]),
        tag=AGENT_TAGS[doc["agent"]],
        reference=doc["reference"],
        title=doc["title"],
        meta=doc["meta"],
        description=doc["description"],
    )
