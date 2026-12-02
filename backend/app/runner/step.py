"""
Gece bir adımı (alt görevi) yürüten claude -p.

Claude yalnızca dosyaları değiştirir ve sonunda bu adımın commit mesajını ve kısa bir özetini
döner. Commit'i Claude değil, çalıştırıcı (app/runner/process.py) atar.

Kurulum ve izinler: backend/docs/workspace.md → "Aşamaların araç izinleri"
"""

import json
from dataclasses import dataclass

from pydantic import BaseModel, ValidationError

from app.common_types import NonEmptyStr
from app.config import settings
from app.workspace.claude_cli import (
    ClaudeRunError,
    project_args,
    read_only_mcp_permissions,
    run_claude,
)
from app.workspace.paths import repo_dir

# Kullanılabilen araçlar. Edit / Write yalnızca repo içinde (--permission-mode acceptEdits;
# klasör dışına yazma izin ister, izin soruları kapalı olduğu için reddedilir). Bash var ama
# yalnızca ALLOWED_COMMANDS'taki komutlar çalışır, gerisi reddedilir.
STEP_TOOLS = "Read,Edit,Write,Grep,Glob,Bash,Skill,TodoWrite"

# Claude'un sormadan çalıştırabileceği komutlar: yalnızca okuyan git komutları ve kod grafiği.
# Test ve derleme komutları bilerek yok (karar: 2026-12-01).
ALLOWED_COMMANDS = [
    "Bash(git status:*)",
    "Bash(git diff:*)",
    "Bash(git log:*)",
    "Bash(git show:*)",
    "Bash(graphify query:*)",
]

# Claude'un cevabı bu JSON şemasına uymak zorunda (--json-schema).
OUTPUT_SCHEMA = {
    "type": "object",
    "properties": {
        "commit_message": {"type": "string"},
        "summary": {"type": "string"},
    },
    "required": ["commit_message", "summary"],
    "additionalProperties": False,
}

PROMPT = """Bir yazılım görevini adım adım uyguluyorsun. Bu çalıştırmada yalnızca {number}. adımı yap.

Görev:
{description}

Bütün adımlar:
{steps}

Önceki adımlarda yapılanlar:
{previous}

Şimdi yapılacak adım: {number}. {title}

Kurallar:
- Yalnızca bu adımın gerektirdiği değişiklikleri yap; sonraki adımlara geçme.
- Değişiklikleri doğrudan dosyalara yaz. Commit atma, dal değiştirme: CoDevO adım bitince commit'i kendisi atar.
- Çalıştırabileceğin komutlar yalnızca şunlar: git status, git diff, git log, git show, graphify query. Test, derleme ya da başka bir komut çalıştıramazsın.
- Bu adımda kod değişikliği gerekmiyorsa (ör. yalnızca inceleme) dosyalara dokunma.

Cevap:
- commit_message: bu adımın commit mesajı, Türkçe. İlk satır en fazla 72 karakter ve emir kipinde (ör. "Oturum süresi kontrolünü düzelt"). Gerekirse boş bir satırdan sonra kısa açıklama.
- summary: bu adımda ne yaptığının 1-3 cümlelik özeti; sonraki adımlar bunu okuyacak. Doğrulayamadığın bir şey varsa belirt."""


class StepError(Exception):
    """Adım başarısız oldu; mesajı adımın error alanına yazılır."""


class StepOutput(BaseModel):
    commit_message: NonEmptyStr
    summary: str


@dataclass
class StepResult:
    commit_message: str
    summary: str


def build_prompt(description: str, sub_tasks: list[dict], step: dict) -> str:
    """Adımın prompt'u: görevin tamamı, bütün adımlar, önceki adımların özetleri, şimdiki adım."""
    steps = "\n".join(f"{s['number']}. {s['title']}" for s in sub_tasks)
    previous = "\n".join(
        f"{s['number']}. {s['title']}: {s.get('summary') or '(özet yok)'}"
        for s in sub_tasks
        if s["number"] < step["number"]
    )
    return PROMPT.format(
        number=step["number"],
        title=step["title"],
        description=description,
        steps=steps,
        previous=previous or "(Bu ilk adım.)",
    )


async def run_step(project_id: str, description: str, sub_tasks: list[dict], step: dict) -> StepResult:
    """
    Adımı projenin klonunda claude -p ile yürütür. Değişiklikler dosyalarda kalır; commit atılmaz.
    Başarısızsa (claude çalışmadı, hata döndü, CLAUDE_STEP_TIMEOUT_SECONDS içinde bitmedi, cevap
    şemaya uymadı) StepError.
    """
    args = [
        settings.claude_bin,
        "-p",
        build_prompt(description, sub_tasks, step),
        # Tek bir JSON cevabı; şemaya uyan sonuç "structured_output" alanında gelir.
        "--output-format",
        "json",
        "--json-schema",
        json.dumps(OUTPUT_SCHEMA),
        "--tools",
        STEP_TOOLS,
        # Dosya düzenlemeleri (yalnızca çalışma klasöründe) sormadan kabul edilir.
        "--permission-mode",
        "acceptEdits",
        *project_args(project_id),
        # Değişken sayıda değer alır; bu yüzden en sonda.
        "--allowedTools",
        *ALLOWED_COMMANDS,
        *read_only_mcp_permissions(),
    ]

    try:
        output = await run_claude(args, repo_dir(project_id), settings.claude_step_timeout_seconds)
    except ClaudeRunError as e:
        raise StepError(str(e))

    try:
        result = StepOutput.model_validate(output["structured_output"])
    except (KeyError, TypeError, ValidationError) as e:
        raise StepError(f"claude -p'nin cevabı okunamadı: {e}")

    return StepResult(commit_message=result.commit_message.strip(), summary=result.summary.strip())
