"""
Proje klasörlerinin yolları. Klasör yapısı yalnızca burada tanımlı; diğer kod yolları buradan alır.

    <WORKSPACES_DIR>/<proje_id>/
        repo/      git klonu; projenin Claude'u (claude -p) burada çalışır
        claude/    repo DIŞINDA kalan Claude ayarları: mcp.json, plugin/ (skill'ler)
    <WORKSPACES_DIR>/_shared/plugins/   bütün projelerin ortak plugin'leri

claude/ bilerek repo dışında: içindeki kimlik bilgileri (PAT, şifre) ve skill'ler commit'e
giremez, git status'u da kirletmez.

Ayrıntılar: backend/docs/workspace.md
"""

from pathlib import Path

from app.config import settings


def project_dir(project_id: str) -> Path:
    """Projenin kök klasörü. project_id, MongoDB _id'sinin metin hali (24 haneli hex)."""
    return settings.workspaces_dir / project_id


def repo_dir(project_id: str) -> Path:
    """Repo klonunun klasörü."""
    return project_dir(project_id) / "repo"


def claude_dir(project_id: str) -> Path:
    """Projenin Claude ayarlarının klasörü (repo dışında)."""
    return project_dir(project_id) / "claude"


def shared_plugins_dir() -> Path:
    """
    Bütün projelerin ortak plugin'leri (caveman, ponytail, superpowers). Her alt klasör bir plugin.
    backend/scripts/fetch_plugins.sh ile doldurulur.
    """
    return settings.workspaces_dir / "_shared" / "plugins"
