"""
codeBeamer'dan okuma: Görevlendir'deki codeBeamer önerileri ve önerilerin okunacağı tracker'ların
doğrulanması.

Sunucu adresi .env'deki CODEBEAMER_URL'dir (bütün projeler aynı sunucuyu kullanır); REST API'nin
/v3 sürümü kullanılır (Codebeamer MCP'si gibi). Kullanıcı adı ve şifre projede kayıtlıdır
(PUT /api/projects/{id}/codebeamer). Bağlantı testi: app/projects/codebeamer.py.
"""

import re
import ssl
from dataclasses import dataclass

import httpx

# Bir istek en fazla bu kadar bekler; ulaşılamayan bir sunucu isteği asılı bırakmasın.
TIMEOUT_SECONDS = 10

# Önerilerde en fazla bu kadar madde gösterilir.
ITEM_LIMIT = 20

# Kapalı sayılan durumlar (küçük harfle); bunlar öneri olmaz. GEÇİCİ: Durum adları tracker
# ayarına göre değişir; gerçek sunucudaki adlar görülünce bu liste güncellenmeli.
CLOSED_STATUSES = {"closed", "done", "resolved", "rejected", "obsolete", "kapalı"}

# Açıklama metninden en fazla bu kadar karakter alınır.
DESCRIPTION_LIMIT = 500


class CodebeamerError(Exception):
    """codeBeamer'a ulaşılamadı ya da beklenen cevap gelmedi."""


class CodebeamerNotFound(CodebeamerError):
    """İstenen proje ya da tracker codeBeamer'da yok (ya da kullanıcı göremiyor)."""


@dataclass
class CodebeamerItem:
    id: int
    title: str
    # Tracker'ın kısa adı, ör. "YGÖ" ("YGÖ - Yazılım Gereksinim Özellikleri"nin baş kısmı).
    tracker: str
    status: str
    # Açıklama düz metin olarak, en fazla DESCRIPTION_LIMIT karakter.
    description: str


def _client(username: str, password: str) -> httpx.AsyncClient:
    """
    Kimlikli HTTP istemcisi. TFS'teki gibi sertifikalar sistemin listesiyle doğrulanır
    (kurum içi sertifikalar da kabul edilir; bkz. app/projects/tfs.py).
    """
    return httpx.AsyncClient(
        timeout=TIMEOUT_SECONDS,
        verify=ssl.create_default_context(),
        auth=(username, password),
        headers={"Accept": "application/json"},
    )


def _v3(base_url: str, path: str) -> str:
    return f"{base_url.rstrip('/')}/v3{path}"


def _json_or_error(response: httpx.Response):
    """Cevap "200 ve JSON" değilse hata. 404 → CodebeamerNotFound."""
    if response.status_code == 404:
        raise CodebeamerNotFound("bulunamadı")
    is_json = response.headers.get("content-type", "").startswith("application/json")
    if response.status_code != 200 or not is_json:
        raise CodebeamerError(f"codeBeamer beklenmeyen cevap verdi: HTTP {response.status_code}")
    return response.json()


def _as_list(data) -> list:
    """
    Liste cevabını açar. codeBeamer sürümüne göre liste doğrudan ya da bir nesnenin içinde
    ("items", "itemRefs") gelebilir (Codebeamer MCP'si de aynı yolu izler).
    """
    if isinstance(data, list):
        return data
    for key in ("items", "itemRefs", "trackers", "references"):
        if isinstance(data.get(key), list):
            return data[key]
    return []


async def check_trackers(
    base_url: str, username: str, password: str, project_id: int, tracker_ids: list[int]
) -> None:
    """
    codeBeamer projesi var mı ve tracker'ların hepsi o projede mi? Değilse CodebeamerNotFound
    (mesajı kullanıcıya gösterilir); ulaşılamazsa CodebeamerError.
    """
    try:
        async with _client(username, password) as client:
            try:
                _json_or_error(await client.get(_v3(base_url, f"/projects/{project_id}")))
            except CodebeamerNotFound:
                raise CodebeamerNotFound(f"codeBeamer'da {project_id} numaralı proje yok ya da görülemiyor.")

            response = await client.get(
                _v3(base_url, f"/projects/{project_id}/trackers"), params={"page": 1, "pageSize": 500}
            )
            project_tracker_ids = {tracker["id"] for tracker in _as_list(_json_or_error(response))}
    except httpx.HTTPError as e:
        raise CodebeamerError(f"codeBeamer'a ulaşılamadı: {e}")
    except (KeyError, TypeError, AttributeError) as e:
        raise CodebeamerError(f"codeBeamer'ın cevabı okunamadı: {e}")

    missing = [str(tracker_id) for tracker_id in tracker_ids if tracker_id not in project_tracker_ids]
    if missing:
        raise CodebeamerNotFound(f"Bu tracker'lar {project_id} numaralı projede yok: {', '.join(missing)}.")


def _short_tracker_name(name: str) -> str:
    """ "YGÖ - Yazılım Gereksinim Özellikleri" → "YGÖ". Tire yoksa adın kendisi. """
    return name.split(" - ", 1)[0].strip()


def _description_text(description) -> str:
    """
    Açıklamayı düz metne çevirir. Sürüme göre metin ya da { markup, value } nesnesi gelir.
    Wiki işaretleri (!, *, [, ] gibi) atılır, boşluklar sadeleşir.
    """
    if isinstance(description, dict):
        description = description.get("value", "")
    text = re.sub(r"[!*_\[\]{}|]+", " ", str(description or ""))
    return " ".join(text.split())[:DESCRIPTION_LIMIT]


async def list_open_items(
    base_url: str, username: str, password: str, tracker_ids: list[int]
) -> list[CodebeamerItem]:
    """
    Tracker'lardaki açık maddeler (kapalı durumdakiler hariç), en fazla ITEM_LIMIT tane.
    Ulaşılamazsa ya da cevap beklenmedikse CodebeamerError.
    """
    # cbQL sorgusu: verilen tracker'lardaki maddeler.
    query = f"tracker.id IN ({', '.join(str(tracker_id) for tracker_id in tracker_ids)})"
    try:
        async with _client(username, password) as client:
            response = await client.get(
                _v3(base_url, "/items/query"),
                # Kapalılar Python'da elendiği için gerekenden fazlası istenir.
                params={"queryString": query, "page": 1, "pageSize": ITEM_LIMIT * 3},
            )
            raw_items = _as_list(_json_or_error(response))

        items = []
        for raw in raw_items:
            status = (raw.get("status") or {}).get("name", "")
            if status.lower() in CLOSED_STATUSES:
                continue
            items.append(
                CodebeamerItem(
                    id=raw["id"],
                    title=raw.get("name", ""),
                    tracker=_short_tracker_name((raw.get("tracker") or {}).get("name", "")),
                    status=status,
                    description=_description_text(raw.get("description")),
                )
            )
    except httpx.HTTPError as e:
        raise CodebeamerError(f"codeBeamer'a ulaşılamadı: {e}")
    except (KeyError, TypeError, AttributeError) as e:
        raise CodebeamerError(f"codeBeamer'ın cevabı okunamadı: {e}")

    return items[:ITEM_LIMIT]
