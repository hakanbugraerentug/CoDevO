"""
Projenin yerel Claude'unu (claude -p) çalıştırmanın ortak parçaları.

Bütün AI aşamaları (görevi bölme: app/processes/splitter.py, gece adımları: app/runner/step.py)
Claude'u aynı kurulumla başlatır:

    cd <WORKSPACES_DIR>/<id>/repo
    claude -p "<prompt>"  + project_args(id)  + aşamanın kendi araç izinleri
    ortam: claude_env()

Neyin neden verildiği: backend/docs/workspace.md → "Claude'u bu klasörde çalıştırmak".
"""

import asyncio
import json
import os
from pathlib import Path

from app.workspace.paths import claude_dir, shared_plugins_dir

# CoDevO'nun kendi graphify plugin'i (kural + hook'lar). Bu dosyaya göre: app/workspace → backend/.
GRAPHIFY_PLUGIN_DIR = Path(__file__).resolve().parents[2] / "claude_plugins" / "graphify"

# Her çalıştırmada sistem prompt'una eklenir. superpowers'ın oturum başında verdiği metin skill'leri
# zorunlu kılıyor ve "önce brainstorming" diyor; aynı metin kullanıcı talimatlarının skill'lerden
# önce geldiğini de söylüyor. Bu not o talimat.
AUTOMATION_NOTE = """Bu, CoDevO'nun otomatik (gözetimsiz) bir çalıştırması. Karşında cevap verecek bir insan yok.
- Soru sorma, onay ya da seçim bekleme. Belirsiz bir nokta varsa en makul varsayımı yap ve sonucunda belirt.
- Tasarım, plan ya da not dosyası yazma (ör. docs/superpowers/...). Repoya yalnızca görevin gerektirdiği değişiklikleri yap.
- Commit atma, dal değiştirme, push yapma. Git işlemlerini CoDevO yapar.
- Bir skill kullanıcıyla konuşmayı ya da onay almayı istiyorsa o kısmı atla, gerisini uygula."""

# MCP araçlarından yalnızca okuyanlara izin verilir. Yazanlar (iş kalemi oluşturma/güncelleme,
# yorum, commit, PR, pipeline başlatma) gece kimse bakmadan TFS'i ya da Codebeamer'ı değiştirirdi.
# Adlar: @tiberriver256/mcp-server-azure-devops@0.2.0 ve codebeamer-mcp@0.5.2 (mcp_config.py).
# Paket sürümü değişirse bu liste yeniden kontrol edilmeli.
READ_ONLY_MCP_TOOLS = {
    "azure-devops": [
        "get_work_item",
        "get_work_item_comments",
        "get_work_item_revisions",
        "list_work_items",
        "search_work_items",
        "get_iteration_work_items",
        "get_project",
        "get_project_details",
        "get_wikis",
        "get_wiki_page",
        "list_wiki_pages",
        "search_wiki",
        "search_code",
        "list_repositories",
        "get_repository",
        "get_repository_tree",
        "get_file_content",
        "list_branches",
        "list_commits",
    ],
    "codebeamer": [
        "get_item",
        "get_item_details",
        "get_item_comments",
        "get_item_references",
        "get_item_relations",
        "get_item_reviews",
        "get_project",
        "get_tracker",
        "get_user",
        "list_projects",
        "list_trackers",
        "list_tracker_items",
        "search_items",
    ],
}


def project_args(project_id: str) -> list[str]:
    """
    Her claude -p çalıştırmasına eklenen argümanlar: projenin MCP'leri ve plugin'leri, başka hiçbir
    ayar yok. Prompt, çıktı biçimi ve araç izinleri çağıranın işi.
    """
    claude = claude_dir(project_id)
    args = [
        # Hiçbir ayar dosyası yüklenmez: ne kullanıcının ~/.claude/settings.json'u ne de müşteri
        # reposundaki .claude/settings.json. Repodaki bir "allow" kuralı (ör. her Bash'e izin)
        # buradaki araç kısıtlamalarını delemesin. --plugin-dir ile verilen plugin'ler ve hook'ları
        # yine yüklenir.
        "--setting-sources",
        "",
        # Yalnızca bu projenin MCP sunucuları; global MCP'ler ya da başka bir projeninkiler yok.
        "--strict-mcp-config",
        # İzin isteyecek her şey (izin verilmemiş bir komut, klasör dışına okuma/yazma) sormadan
        # reddedilir; karşıda cevap verecek kimse yok.
        "--permission-prompts",
        "none",
        # Oturum diske kaydedilmez; her çalıştırma bağımsız.
        "--no-session-persistence",
        "--append-system-prompt",
        AUTOMATION_NOTE,
    ]

    # Proje klasörü kurulurken yazılır (sync_workspace). Yoksa (eski projeler) atlanır.
    mcp_config = claude / "mcp.json"
    if mcp_config.is_file():
        args += ["--mcp-config", str(mcp_config)]

    for plugin_dir in (claude / "plugin", shared_plugins_dir(), GRAPHIFY_PLUGIN_DIR):
        if plugin_dir.is_dir():
            args += ["--plugin-dir", str(plugin_dir)]

    return args


def read_only_mcp_permissions() -> list[str]:
    """--allowedTools'a verilecek MCP izinleri, ör. "mcp__codebeamer__get_item"."""
    return [
        f"mcp__{server}__{tool}"
        for server, tools in READ_ONLY_MCP_TOOLS.items()
        for tool in tools
    ]


def claude_env() -> dict[str, str]:
    """claude -p'nin ortam değişkenleri: backend'inkiler + plugin ayarları."""
    env = dict(os.environ)
    # graphify ortamda bir API anahtarı bulsa bile LLM kullanmaz.
    env["GRAPHIFY_BACKEND"] = "none"
    # caveman kapalı: Claude'un yazdığı özetler ve commit mesajları kullanıcıya gösteriliyor.
    env["CAVEMAN_DEFAULT_MODE"] = "off"
    return env


class ClaudeRunError(Exception):
    """claude -p çalışmadı, zamanında bitmedi ya da hata döndü. Mesaj kullanıcıya gösterilebilir."""


async def run_claude(args: list[str], cwd: Path, timeout_seconds: int) -> dict:
    """
    claude -p'yi çalıştırır ve `--output-format json` cevabını sözlük olarak döner.

    args: claude'un yolu dahil bütün komut (ör. [settings.claude_bin, "-p", prompt, ...]).
    Başarısızsa ClaudeRunError. API hatalarında claude çıkış kodu 1 ile biter ve asıl mesajı
    stderr'e değil, JSON cevabın "result" alanına yazar; mesaj oradan alınır.
    """
    try:
        process = await asyncio.create_subprocess_exec(
            *args,
            cwd=cwd,
            env=claude_env(),
            stdin=asyncio.subprocess.DEVNULL,
            stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.PIPE,
        )
    except OSError as e:
        # Ör. CLAUDE_BIN yanlış: dosya yok ya da çalıştırılamıyor.
        raise ClaudeRunError(f"claude çalıştırılamadı: {e}")

    try:
        stdout, stderr = await asyncio.wait_for(process.communicate(), timeout=timeout_seconds)
    except TimeoutError:
        process.kill()
        await process.wait()
        raise ClaudeRunError(f"claude -p {timeout_seconds} saniyede bitmedi.")
    except asyncio.CancelledError:
        # Sunucu kapanıyor ya da yeniden başlıyor: claude arkada çalışıp klonu değiştirmeye devam
        # etmesin.
        process.kill()
        raise

    try:
        output = json.loads(stdout)
    except json.JSONDecodeError:
        output = None

    if isinstance(output, dict) and output.get("is_error"):
        raise ClaudeRunError(f"claude -p hata döndü: {str(output.get('result'))[:300]}")
    if process.returncode != 0 or not isinstance(output, dict):
        detail = (stderr or stdout).decode(errors="replace").strip()[:300]
        raise ClaudeRunError(f"claude -p hata ile bitti (çıkış kodu {process.returncode}): {detail}")
    return output
