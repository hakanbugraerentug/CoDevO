"""
Codebeamer yardımcıları.

Bütün projeler aynı Codebeamer sunucusunu kullanır; adresi .env'deki CODEBEAMER_URL'dir
(ör. https://codebeamer.sirket.com/cb/api). Projede yalnızca kullanıcı adı ve şifre tutulur.
Codebeamer MCP'si de aynı adresi CB_URL olarak alır ve REST API'nin /v3 sürümünü kullanır.
"""

import ssl
from typing import Literal

import httpx

# Bağlantı testi en fazla bu kadar bekler; ulaşılamayan bir sunucu isteği asılı bırakmasın.
TIMEOUT_SECONDS = 10


async def check_connection(base_url: str, username: str, password: str) -> Literal["ok", "err"]:
    """
    Kullanıcı adı ve şifreyle Codebeamer'a erişilebiliyor mu? Erişilebiliyorsa "ok", değilse "err".

    GET {base_url}/v3/projects isteği, kullanıcının görebildiği projeleri listeler. Cevap
    gelebiliyorsa hem adres hem kullanıcı adı/şifre doğrudur. (MCP'nin list_projects aracı da
    aynı isteği atar.)
    """
    url = f"{base_url.rstrip('/')}/v3/projects"

    # TFS testindeki gibi: sertifikalar sistemin güvendiği listeyle doğrulanır, böylece kurum içi
    # sertifikalar da kabul edilir (bkz. app/projects/tfs.py).
    ssl_context = ssl.create_default_context()
    try:
        async with httpx.AsyncClient(timeout=TIMEOUT_SECONDS, verify=ssl_context) as client:
            response = await client.get(
                url,
                params={"page": 1, "pageSize": 1},
                auth=(username, password),
                headers={"Accept": "application/json"},
            )
    except httpx.HTTPError:
        # Zaman aşımı, adres çözülemedi, bağlantı reddedildi... hepsi "bağlanamadı" demek.
        return "err"

    # Yalnızca "200 ve JSON" başarı sayılır; yanlış şifrede gelen 401 ya da bir giriş sayfası
    # (HTML) "err" olur. httpx yönlendirmeleri izlemez; şifre başka bir adrese gönderilmez.
    is_json = response.headers.get("content-type", "").startswith("application/json")
    if response.status_code == 200 and is_json:
        return "ok"
    return "err"
