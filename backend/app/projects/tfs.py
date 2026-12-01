"""
TFS / Azure DevOps yardımcıları.

Proje adresi iki biçimde gelir; ikisinde de son parça proje adıdır:
    https://dev.azure.com/<kurum>/<proje>                    (Azure DevOps)
    https://tfs02.aselsan.com.tr/tfs/<koleksiyon>/<proje>    (şirket içi TFS)

Proje adından önceki kısım "kurum adresi"dir: Azure DevOps'ta organization, TFS'te
collection. REST API çağrıları bu adrese yapılır; proje adı da
AZURE_DEVOPS_DEFAULT_PROJECT olarak kullanılır (projects.tfs.title).
"""

import re
import ssl
from dataclasses import dataclass
from html import unescape
from typing import Literal
from urllib.parse import quote, unquote, urlsplit

import httpx

# REST API sürümü. _apis/projects TFS 2015'ten beri var; düşük bir sürüm seçildi ki
# şirket içindeki eski bir TFS de, Azure DevOps (bulut) de desteklesin.
API_VERSION = "1.0"

# Bağlantı testi en fazla bu kadar bekler; ulaşılamayan bir sunucu isteği asılı bırakmasın.
TIMEOUT_SECONDS = 10


class InvalidProjectUrl(ValueError):
    """Adres bir TFS / Azure DevOps proje adresi olarak ayrıştırılamadı."""


def parse_project_url(url: str) -> tuple[str, str]:
    """
    Proje adresini (kurum adresi, proje adı) olarak ikiye ayırır. Ağa çıkmaz.

        "https://dev.azure.com/herentug0208/MyChess"
            → ("https://dev.azure.com/herentug0208", "MyChess")

    Adres ayrıştırılamazsa InvalidProjectUrl fırlatır. Yalnızca adresin biçimine bakar:
    biçimi doğru ama var olmayan bir proje burada yakalanmaz, bağlantı testinde yakalanır.
    """
    parts = urlsplit(url.strip())
    if parts.scheme not in ("http", "https") or not parts.netloc:
        raise InvalidProjectUrl("Adres http:// ya da https:// ile başlamalı.")

    # Boş parçalar atılır; böylece sondaki ya da çift "/" sorun çıkarmaz.
    segments = [s for s in parts.path.split("/") if s]

    # En az iki parça gerekir: kurum (ya da tfs/koleksiyon) ve proje.
    if len(segments) < 2:
        raise InvalidProjectUrl(
            "Adreste kurum ve proje adı olmalı. Örn. https://dev.azure.com/kurum/proje"
        )

    # "_git", "_boards", "_apis" gibi parçalar Azure DevOps'un alt sayfalarıdır. Kabul
    # edilselerdi son parça (ör. repo adı) yanlışlıkla proje adı sanılırdı.
    if any(s.startswith("_") for s in segments):
        raise InvalidProjectUrl(
            "Bu bir alt sayfa adresi (_git, _boards...). Projenin ana adresini girin."
        )

    # Adreste kodlanmış karakterler çözülür: "My%20Chess" → "My Chess".
    project = unquote(segments[-1])
    org_url = f"{parts.scheme}://{parts.netloc}/" + "/".join(segments[:-1])
    return org_url, project


def project_url_from_git_url(git_url: str) -> str:
    """
    Repo adresinden TFS / Azure DevOps proje adresini çıkarır. Ağa çıkmaz.

        "https://tfs02.aselsan.com.tr/tfs/Koleksiyon/Proje/_git/proje-alfa"
            → "https://tfs02.aselsan.com.tr/tfs/Koleksiyon/Proje"
        "https://kurum@dev.azure.com/kurum/Proje/_git/proje-alfa"
            → "https://dev.azure.com/kurum/Proje"

    Repo adresi ".../<proje>/_git/<repo>" biçimindedir: "_git"ten önceki kısım proje adresidir.
    Adres bu biçimde değilse (ör. TFS dışı bir git sunucusu) InvalidProjectUrl fırlatır.
    """
    parts = urlsplit(git_url.strip())
    if parts.scheme not in ("http", "https") or not parts.hostname:
        raise InvalidProjectUrl("Repo adresi http:// ya da https:// ile başlamalı.")

    segments = [s for s in parts.path.split("/") if s]
    if "_git" not in segments:
        raise InvalidProjectUrl("Repo adresinde /_git/ yok; TFS / Azure DevOps repo adresi değil.")

    # Azure DevOps'un verdiği adreslerde başta bir kullanıcı adı olabilir ("kurum@dev.azure.com").
    # Proje adresine girmesin diye netloc yerine yalnızca sunucu adı (ve varsa port) alınır.
    host = parts.hostname
    if parts.port:
        host = f"{host}:{parts.port}"

    before_git = segments[: segments.index("_git")]
    project_url = f"{parts.scheme}://{host}/" + "/".join(before_git)

    # Biçim kontrolü parse_project_url'de: en az kurum + proje olmalı. "_git"ten önce tek
    # parça varsa (ör. https://dev.azure.com/kurum/_git/repo) burada reddedilir.
    parse_project_url(project_url)
    return project_url


async def check_connection(org_url: str, project: str, pat: str) -> Literal["ok", "err"]:
    """
    PAT ile projeye erişilebiliyor mu? Erişilebiliyorsa "ok", değilse "err".

    GET {org_url}/_apis/projects/{project} isteği iki şeyi birlikte kontrol eder:
    PAT geçerli mi ve böyle bir proje var mı.
    """
    url = f"{org_url}/_apis/projects/{quote(project, safe='')}"

    # Sertifikalar sistemin güvendiği listeyle doğrulanır (curl'ün kullandığı liste).
    # httpx varsayılan olarak kendi listesini (certifi) kullanır; o listede kurum içi
    # sertifikalar yok ve şirket ağında her istek CERTIFICATE_VERIFY_FAILED ile düşüyor.
    # Doğrulama kapatılmıyor, yalnızca hangi listeye güvenileceği değişiyor.
    ssl_context = ssl.create_default_context()
    try:
        async with httpx.AsyncClient(timeout=TIMEOUT_SECONDS, verify=ssl_context) as client:
            response = await client.get(
                url,
                params={"api-version": API_VERSION},
                # PAT, Basic auth'ta şifre olarak gönderilir; kullanıcı adı boş kalır.
                auth=("", pat),
            )
    except httpx.HTTPError:
        # Zaman aşımı, adres çözülemedi, bağlantı reddedildi... hepsi "bağlanamadı" demek.
        return "err"

    # Yanlış PAT'te Azure DevOps bazen 401 yerine 203 ile bir giriş sayfası (HTML) döner.
    # Bu yüzden yalnızca "200 ve JSON" başarı sayılır. httpx yönlendirmeleri izlemez;
    # bir 302 de "err" olur ve PAT başka bir adrese gönderilmez.
    is_json = response.headers.get("content-type", "").startswith("application/json")
    if response.status_code == 200 and is_json:
        return "ok"
    return "err"


# ---------- Work item'lar (Görevlendir'deki TFS önerileri) ----------

# Önerilerde en fazla bu kadar work item gösterilir.
WORK_ITEM_LIMIT = 20

# Kapalı sayılan durumlar; bunlar öneri olmaz. Adları süreç şablonuna göre değişir
# (Agile: Closed / Resolved / Removed, Scrum ve Basic: Done / Removed).
CLOSED_STATES = ("Closed", "Done", "Removed", "Resolved")

# Projedeki açık work item'lar, son değişen en üstte. @project: adresteki proje.
# Öncelik alanı her süreç şablonunda olmayabileceği için sorguda değil, aşağıda Python'da sıralanır.
OPEN_WORK_ITEMS_WIQL = (
    "SELECT [System.Id] FROM WorkItems "
    "WHERE [System.TeamProject] = @project "
    "AND [System.State] NOT IN (" + ", ".join(f"'{state}'" for state in CLOSED_STATES) + ") "
    "ORDER BY [System.ChangedDate] DESC"
)

# Açıklama metninden en fazla bu kadar karakter alınır (öneriye eklenir).
DESCRIPTION_LIMIT = 500


class TfsError(Exception):
    """TFS'e ulaşılamadı ya da beklenen cevap gelmedi."""


@dataclass
class WorkItem:
    id: int
    # "Bug", "Task", "User Story"...
    type: str
    title: str
    state: str
    # 1 en yüksek. Alan yoksa None.
    priority: int | None
    # Açıklama düz metin olarak (HTML etiketleri atılmış), en fazla DESCRIPTION_LIMIT karakter.
    description: str


def html_to_text(html: str) -> str:
    """TFS'in HTML açıklamasını düz metne çevirir: etiketler atılır, &amp; gibi kodlar çözülür."""
    text = re.sub(r"<[^>]+>", " ", html)
    text = unescape(text)
    # Satır sonları ve art arda boşluklar tek boşluk olur.
    return " ".join(text.split())


def _json_or_error(response: httpx.Response) -> dict:
    """Cevap "200 ve JSON" değilse TfsError (yanlış PAT'te giriş sayfası da gelebilir; bkz. check_connection)."""
    is_json = response.headers.get("content-type", "").startswith("application/json")
    if response.status_code != 200 or not is_json:
        raise TfsError(f"TFS beklenmeyen cevap verdi: HTTP {response.status_code}")
    return response.json()


async def list_open_work_items(org_url: str, project: str, pat: str) -> list[WorkItem]:
    """
    Projenin açık work item'larını döner: son değişen WORK_ITEM_LIMIT tanesi, önceliğe göre
    sıralı (öncelik yoksa sona). Ulaşılamazsa ya da cevap beklenmedikse TfsError.

    İki istek: önce WIQL sorgusuyla id'ler, sonra o id'lerin alanları.
    """
    ssl_context = ssl.create_default_context()
    try:
        async with httpx.AsyncClient(
            timeout=TIMEOUT_SECONDS, verify=ssl_context, auth=("", pat)
        ) as client:
            response = await client.post(
                f"{org_url}/{quote(project, safe='')}/_apis/wit/wiql",
                params={"api-version": API_VERSION},
                json={"query": OPEN_WORK_ITEMS_WIQL},
            )
            ids = [ref["id"] for ref in _json_or_error(response)["workItems"]][:WORK_ITEM_LIMIT]
            if not ids:
                return []

            # fields verilmedi: her work item bütün alanlarıyla gelir. Belirli alanlar istenseydi,
            # projenin şablonunda olmayan bir alan (ör. Priority) bütün isteği hataya düşürürdü.
            response = await client.get(
                f"{org_url}/_apis/wit/workitems",
                params={"ids": ",".join(str(i) for i in ids), "api-version": API_VERSION},
            )
            raw_items = _json_or_error(response)["value"]
        items = [_to_work_item(raw) for raw in raw_items]
    except httpx.HTTPError as e:
        raise TfsError(f"TFS'e ulaşılamadı: {e}")
    except (KeyError, TypeError, ValueError) as e:
        raise TfsError(f"TFS'in cevabı okunamadı: {e}")

    # Önceliğe göre; önceliği olmayan sona. sorted() eşitlikte sırayı korur: son değişen önce.
    return sorted(items, key=lambda item: item.priority if item.priority is not None else 99)


def _to_work_item(raw: dict) -> WorkItem:
    """workitems cevabındaki bir kaydı WorkItem'a çevirir. Beklenen alan yoksa KeyError."""
    fields = raw["fields"]
    # Hata (Bug) kayıtlarında açıklama çoğu şablonda "Repro Steps" alanında durur.
    html = fields.get("System.Description") or fields.get("Microsoft.VSTS.TCM.ReproSteps") or ""
    return WorkItem(
        id=raw["id"],
        type=fields.get("System.WorkItemType", ""),
        title=fields.get("System.Title", ""),
        state=fields.get("System.State", ""),
        priority=fields.get("Microsoft.VSTS.Common.Priority"),
        description=html_to_text(html)[:DESCRIPTION_LIMIT],
    )
