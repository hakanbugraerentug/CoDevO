"""
Görevi alt görevlere bölme: `claude -p` görev metnini okur, sırayla yürütülecek adımları başlık
ve tahmini süreyle döner.

"Hemen alt görevlere ayır" açıkken görev eklenir eklenmez arka planda çalışır
(split_in_background). Kapalıyken görev gece, çalışmadan önce bölünür (app/runner/process.py).

Kurallar: backend/docs/db-design.md → "processes" → "Hemen bölme"
"""

import json
import tempfile
from datetime import datetime, timezone
from pathlib import Path

from bson import ObjectId
from pydantic import BaseModel, Field, ValidationError
from pymongo.asynchronous.database import AsyncDatabase

from app.common_types import NonEmptyStr
from app.config import settings
from app.workspace.claude_cli import (
    ClaudeRunError,
    project_args,
    read_only_mcp_permissions,
    run_claude,
)
from app.workspace.paths import repo_dir

# Bir görev en fazla bu kadar adıma bölünür.
MAX_SUB_TASKS = 12

# Claude'un cevabı bu JSON şemasına uymak zorunda (--json-schema). Cevap aşağıdaki
# SplitResult modeliyle ayrıca denetlenir.
OUTPUT_SCHEMA = {
    "type": "object",
    "properties": {
        "sub_tasks": {
            "type": "array",
            "minItems": 1,
            "maxItems": MAX_SUB_TASKS,
            "items": {
                "type": "object",
                "properties": {
                    "title": {"type": "string"},
                    "minutes": {"type": "integer", "minimum": 1},
                },
                "required": ["title", "minutes"],
                "additionalProperties": False,
            },
        }
    },
    "required": ["sub_tasks"],
    "additionalProperties": False,
}

PROMPT = """Aşağıdaki yazılım görevini, sırayla uygulanacak alt görevlere böl.

- Her alt görev tek başına tamamlanıp commit'lenebilecek kadar küçük olsun.
- En fazla {max_sub_tasks} alt görev.
- Başlıklar Türkçe, kısa (en fazla 60 karakter) ve emir kipinde olsun, ör. "Oturum kontrolünü düzelt".
- minutes: alt görevin tahmini süresi (dakika).
{repo_note}
Görev:
{description}"""

# Proje klasörü (klon) varsa Claude orada çalışır ve dosyalara bakabilir.
REPO_NOTE = "- Projenin deposu bu klasörde. Görevi anlamak için dosyalara bakabilirsin; hiçbir dosyayı değiştirme.\n"

# Klonda yalnızca okuma araçları: dosya okuma, arama ve skill'ler. Yazma, komut çalıştırma, web
# yok. MCP'lerden de yalnızca okuyan araçlar (claude_cli.read_only_mcp_permissions).
READ_ONLY_TOOLS = "Read,Grep,Glob,Skill"


class SplitError(Exception):
    """Bölme başarısız oldu; mesajı görevin split_error alanına yazılır."""


class SplitStep(BaseModel):
    title: NonEmptyStr
    minutes: int = Field(ge=1)


class SplitResult(BaseModel):
    sub_tasks: list[SplitStep] = Field(min_length=1, max_length=MAX_SUB_TASKS)


async def run_claude_split(description: str, project_id: str) -> list[dict]:
    """
    Görevi claude -p ile böler; DB'ye yazılacak sub_tasks listesini döner. Başarısızsa SplitError.

    Claude, projenin klonu varsa orada projenin yerel kurulumuyla (MCP'leri, plugin'leri:
    claude_cli.project_args) ve yalnızca okuma araçlarıyla çalışır. Klon yoksa (eski projeler) boş
    bir geçici klasörde hiç araç ve plugin olmadan çalışır. Her iki durumda da kullanıcının kendi
    Claude ayarları yüklenmez; başka bir projenin bilgisi bu çalışmaya giremez.
    """
    repo = repo_dir(project_id)

    with tempfile.TemporaryDirectory(prefix="codevo-split-") as empty_dir:
        if repo.is_dir():
            cwd, repo_note = repo, REPO_NOTE
            setup_args = [
                "--tools",
                READ_ONLY_TOOLS,
                *project_args(project_id),
                # Değişken sayıda değer alır; bu yüzden en sonda.
                "--allowedTools",
                *read_only_mcp_permissions(),
            ]
        else:
            cwd, repo_note = Path(empty_dir), ""
            setup_args = [
                # Hiç araç yok ("" = hiçbiri), MCP yok (--mcp-config verilmedi), ayar dosyası yok.
                "--tools",
                "",
                "--strict-mcp-config",
                "--setting-sources",
                "",
                "--no-session-persistence",
            ]

        prompt = PROMPT.format(max_sub_tasks=MAX_SUB_TASKS, repo_note=repo_note, description=description)
        args = [
            settings.claude_bin,
            "-p",
            prompt,
            # Tek bir JSON cevabı; şemaya uyan sonuç "structured_output" alanında gelir.
            "--output-format",
            "json",
            "--json-schema",
            json.dumps(OUTPUT_SCHEMA),
            *setup_args,
        ]

        # Geçici klasör claude bitene kadar durmalı; çağrı bu yüzden with bloğunun içinde.
        try:
            output = await run_claude(args, cwd, settings.claude_split_timeout_seconds)
        except ClaudeRunError as e:
            raise SplitError(str(e))

    try:
        result = SplitResult.model_validate(output["structured_output"])
    except (KeyError, TypeError, ValidationError) as e:
        raise SplitError(f"claude -p'nin cevabı okunamadı: {e}")

    return [
        {"number": number, "title": step.title, "minutes": step.minutes, "status": "pending"}
        for number, step in enumerate(result.sub_tasks, start=1)
    ]


async def split_in_background(
    db: AsyncDatabase, process_id: ObjectId, project_id: str, description: str
) -> None:
    """
    "splitting" durumundaki görevi böler ve "queued" yapar. POST cevabı gönderildikten sonra
    arka planda çalışır (router'daki BackgroundTasks).

    Bölme başarısız olursa görev adımsız kuyruğa girer, nedeni split_error'a yazılır; gece,
    çalışmadan önce tekrar bölünür. Görev bu arada iptal edildiyse hiçbir şey yazılmaz.
    """
    try:
        sub_tasks = await run_claude_split(description, project_id)
        changes = {"sub_tasks": sub_tasks, "split_error": None}
    except Exception as e:
        # SplitError dışında beklenmeyen bir hata da görevi "splitting"te bırakmasın:
        # arka planda çalıştığı için hatayı görecek bir istek yok.
        changes = {"split_error": str(e) or e.__class__.__name__}

    changes["status"] = "queued"
    changes["updated_at"] = datetime.now(timezone.utc)

    # Koşulda status da var: görev bu arada iptal edildiyse ("cancelled") eşleşmez, dokunulmaz.
    await db.processes.update_one({"_id": process_id, "status": "splitting"}, {"$set": changes})


async def recover_interrupted_splits(db: AsyncDatabase) -> None:
    """
    Sunucu bölme sürerken kapandıysa "splitting"te kalan görevleri adımsız kuyruğa alır; gece
    bölünürler. Uygulama açılırken bir kez çağrılır (main.py → lifespan).

    GEÇİCİ: Tek sunucu süreci varsayılıyor. Birden çok süreç (worker) olursa biri açılırken
    diğerinin süren bölmesini de "yarıda kaldı" sayar.
    """
    await db.processes.update_many(
        {"status": "splitting"},
        {
            "$set": {
                "status": "queued",
                "split_error": "Bölme yarıda kaldı (sunucu yeniden başladı); gece bölünecek.",
                "updated_at": datetime.now(timezone.utc),
            }
        },
    )
