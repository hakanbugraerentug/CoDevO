"""
Projenin Claude'u için MCP ayar dosyası: <proje>/claude/mcp.json.

claude -p bu dosyayı `--strict-mcp-config --mcp-config <dosya>` ile alır. Böylece Claude yalnızca
bu projenin MCP sunucularını ve kimlik bilgilerini görür; kullanıcının global MCP'leri ya da
başka bir projenin bilgileri karışmaz.

Hangi sunucu ne zaman eklenir:
- azure-devops: projede TFS proje adresi ve PAT varsa (tfs.url, tfs.pat).
- codebeamer:   projede Codebeamer kullanıcı adı ve şifresi varsa (adres .env'deki CODEBEAMER_URL).
Bağlantı testi başarısız olsa da (status "err") sunucu eklenir: hata geçici olabilir; MCP
bağlanamazsa Claude bunu aracın hatasından zaten görür.
"""

import json
import os
from pathlib import Path

from app.config import settings
from app.projects.tfs import parse_project_url

# MCP paketleri npx ile çalışır. Sürümler sabit: her çalıştırma aynı sürümü kullanır, paket
# kendiliğinden güncellenip davranış değiştirmez. Yükseltmek için buradaki sürümü değiştirin.
# Azure DevOps MCP'si Node 24+ ister.
AZURE_DEVOPS_MCP_PACKAGE = "@tiberriver256/mcp-server-azure-devops@0.2.0"
CODEBEAMER_MCP_PACKAGE = "codebeamer-mcp@0.5.2"


def build_mcp_config(project: dict) -> dict:
    """Proje dokümanından mcp.json'un içeriğini üretir. Dosyaya yazmaz, ağa çıkmaz."""
    servers = {}

    tfs = project["tfs"]
    if tfs.get("url") and tfs.get("pat"):
        # tfs.url proje adresi; MCP kurum adresini (TFS'te koleksiyon adresini) ve proje adını
        # ayrı ister. Şirket içi TFS yalnızca PAT ile çalışır (AUTH_METHOD=pat).
        org_url, tfs_project = parse_project_url(tfs["url"])
        servers["azure-devops"] = {
            "type": "stdio",
            "command": "npx",
            "args": ["-y", AZURE_DEVOPS_MCP_PACKAGE],
            "env": {
                "AZURE_DEVOPS_ORG_URL": org_url,
                "AZURE_DEVOPS_AUTH_METHOD": "pat",
                "AZURE_DEVOPS_PAT": tfs["pat"],
                "AZURE_DEVOPS_DEFAULT_PROJECT": tfs_project,
            },
        }

    codebeamer = project["codebeamer"]
    if codebeamer.get("username") and codebeamer.get("password"):
        servers["codebeamer"] = {
            "type": "stdio",
            "command": "npx",
            "args": ["-y", CODEBEAMER_MCP_PACKAGE],
            "env": {
                "CB_URL": settings.codebeamer_url,
                "CB_USERNAME": codebeamer["username"],
                "CB_PASSWORD": codebeamer["password"],
            },
        }

    return {"mcpServers": servers}


def write_mcp_config(path: Path, project: dict) -> None:
    """
    mcp.json'u yazar (varsa üzerine). Hiç sunucu yoksa da yazılır ({"mcpServers": {}}), böylece
    claude -p'ye verilen dosya her zaman vardır.

    Dosyada PAT ve şifre olduğu için izni 600: yalnızca backend'i çalıştıran kullanıcı okuyabilir.
    GEÇİCİ: PAT ve şifre dosyada düz metin (DB'deki gibi). Şifreleme gelince burası da ele alınacak.
    """
    path.parent.mkdir(parents=True, exist_ok=True)
    content = json.dumps(build_mcp_config(project), indent=2, ensure_ascii=False)

    # os.open ile dosya baştan 600 izniyle oluşur (önce herkese açık oluşup sonra kısılmaz).
    # fchmod: dosya zaten varsa ve izni farklıysa onu da 600'e çeker.
    fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    os.fchmod(fd, 0o600)
    with os.fdopen(fd, "w", encoding="utf-8") as f:
        f.write(content + "\n")
