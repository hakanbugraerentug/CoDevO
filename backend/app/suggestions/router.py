"""
Görev önerisi endpoint'leri (Görevlendir'deki "Benim yerime görev öner" penceresi).
Öneriler projeye bağlı olduğu için adresleri projenin altındadır; her kaynağın kendi adresi
vardır, böylece biri yavaşsa ya da hata verirse diğerleri yine gelir.

Bütün endpoint'ler önce find_project_for_user() çağırır: id bozuksa, proje yoksa ya da çağıran
üye değilse 404.

Ayrıntılar: backend/docs/db-design.md → "suggestions"
"""

from fastapi import APIRouter, Depends, status
from pymongo.asynchronous.database import AsyncDatabase

from app.config import settings
from app.db import get_db
from app.fake_auth.dependencies import get_current_username
from app.projects.router import find_project_for_user
from app.projects.tfs import InvalidProjectUrl, TfsError, WorkItem, list_open_work_items, parse_project_url
from app.suggestions.codebeamer import CodebeamerError, CodebeamerItem, list_open_items
from app.suggestions.schemas import AgentSuggestionCreate, SuggestionItem, SuggestionList
from app.suggestions.service import create_suggestion, to_suggestion_item

router = APIRouter(prefix="/api/projects/{project_id}/suggestions", tags=["suggestions"])

# Bir kaynaktan en fazla bu kadar öneri döner; pencere kayan sütunlarda gösteriyor.
MAX_SUGGESTIONS = 20


@router.get("/agents")
async def list_agent_suggestions(
    project_id: str,
    username: str = Depends(get_current_username),
    db: AsyncDatabase = Depends(get_db),
) -> SuggestionList:
    """Ajanların bu proje için önerileri; en yeni en üstte, en fazla MAX_SUGGESTIONS."""
    project = await find_project_for_user(db, project_id, username)

    cursor = db.suggestions.find({"project_id": project["_id"]}).sort("created_at", -1).limit(MAX_SUGGESTIONS)
    docs = await cursor.to_list()
    # Ajan önerileri DB'den okunduğu için kaynak hep "ok"; öneri yoksa liste boştur.
    return SuggestionList(status="ok", items=[to_suggestion_item(doc) for doc in docs])


@router.post("/agents", status_code=status.HTTP_201_CREATED)
async def create_agent_suggestion(
    project_id: str,
    body: AgentSuggestionCreate,
    username: str = Depends(get_current_username),
    db: AsyncDatabase = Depends(get_db),
) -> SuggestionItem:
    """
    Projeye bir ajan önerisi ekler. Ajanlar önerilerini backend'in içinden create_suggestion() ile
    ekleyecek; bu endpoint aynı fonksiyonu test ve elle ekleme için HTTP'ye açar.
    """
    project = await find_project_for_user(db, project_id, username)
    return await create_suggestion(
        db, project["_id"], body.agent, body.reference, body.title, body.meta, body.description
    )


def work_item_suggestion(item: WorkItem) -> SuggestionItem:
    """TFS work item'ını öneri kartına çevirir. Görev metni: numara, başlık ve açıklama."""
    description = f"TFS #{item.id}: {item.title}."
    if item.description:
        description += f" {item.description}"
    return SuggestionItem(
        id=str(item.id),
        tag=item.type,
        reference=f"#{item.id}",
        title=item.title,
        meta=f"Öncelik {item.priority}" if item.priority is not None else item.state,
        description=description,
    )


@router.get("/tfs")
async def list_tfs_suggestions(
    project_id: str,
    username: str = Depends(get_current_username),
    db: AsyncDatabase = Depends(get_db),
) -> SuggestionList:
    """
    Projenin TFS'teki açık work item'ları (canlı okunur, saklanmaz). TFS ayarlı değilse
    status "off"; ulaşılamazsa "err".
    """
    project = await find_project_for_user(db, project_id, username)

    # Adres ve PAT projede kayıtlı (PUT .../tfs ya da proje oluşturulurken repo adresinden).
    tfs = project["tfs"]
    if not tfs.get("url") or not tfs.get("pat"):
        return SuggestionList(status="off", items=[])

    try:
        org_url, tfs_project = parse_project_url(tfs["url"])
        work_items = await list_open_work_items(org_url, tfs_project, tfs["pat"])
    except (InvalidProjectUrl, TfsError):
        return SuggestionList(status="err", items=[])

    return SuggestionList(status="ok", items=[work_item_suggestion(item) for item in work_items])


def codebeamer_item_suggestion(item: CodebeamerItem) -> SuggestionItem:
    """codeBeamer maddesini öneri kartına çevirir. Etiket tracker'ın kısa adı (ör. "YGÖ")."""
    tag = item.tracker or "codeBeamer"
    description = f"codeBeamer {tag} #{item.id}: {item.title}."
    if item.description:
        description += f" {item.description}"
    return SuggestionItem(
        id=str(item.id),
        tag=tag,
        reference=f"#{item.id}",
        title=item.title,
        meta=item.status,
        description=description,
    )


@router.get("/codebeamer")
async def list_codebeamer_suggestions(
    project_id: str,
    username: str = Depends(get_current_username),
    db: AsyncDatabase = Depends(get_db),
) -> SuggestionList:
    """
    Projenin seçili codeBeamer tracker'larındaki açık maddeler (canlı okunur, saklanmaz).
    Kullanıcı adı / şifre ya da tracker seçimi yoksa status "off"; ulaşılamazsa "err".
    """
    project = await find_project_for_user(db, project_id, username)

    # Kullanıcı adı ve şifre PUT .../codebeamer, tracker'lar PUT .../codebeamer/trackers ile girilir.
    codebeamer = project["codebeamer"]
    tracker_ids = codebeamer.get("tracker_ids") or []
    if not codebeamer.get("username") or not codebeamer.get("password") or not tracker_ids:
        return SuggestionList(status="off", items=[])

    try:
        items = await list_open_items(
            settings.codebeamer_url, codebeamer["username"], codebeamer["password"], tracker_ids
        )
    except CodebeamerError:
        return SuggestionList(status="err", items=[])

    return SuggestionList(status="ok", items=[codebeamer_item_suggestion(item) for item in items])
