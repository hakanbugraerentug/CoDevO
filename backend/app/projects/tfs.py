"""
TFS / Azure DevOps yardımcıları.

Proje adresi iki biçimde gelir; ikisinde de son parça proje adıdır:
    https://dev.azure.com/<kurum>/<proje>                    (Azure DevOps)
    https://tfs02.aselsan.com.tr/tfs/<koleksiyon>/<proje>    (şirket içi TFS)

Proje adından önceki kısım "kurum adresi"dir: Azure DevOps'ta organization, TFS'te
collection. REST API çağrıları bu adrese yapılır; proje adı da
AZURE_DEVOPS_DEFAULT_PROJECT olarak kullanılır (projects.tfs.title).
"""

import ssl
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
