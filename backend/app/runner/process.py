"""
Bir görevi (process) baştan sona yürütür: gerekirse böler, projenin klonunda yeni bir dal açar ve
adımları sırayla claude -p ile uygular. Kod değiştiren her adım, codevo adına bir commit olur.
Push yapılmaz; kullanıcı Bitmiş Görevler'de inceleyip kendisi gönderir.

    claim_process()  queued → running (zamanlayıcı çağırır, app/runner/scheduler.py)
    run_process()    running → done | failed

Akış ve DB alanları: backend/docs/db-design.md → "processes" → "Gece nasıl çalışır"
"""

import logging
import re
from datetime import datetime, timezone
from pathlib import Path

from bson import ObjectId
from pymongo import ReturnDocument
from pymongo.asynchronous.database import AsyncDatabase

from app.config import settings
from app.notifications.service import create_notification
from app.processes.night import TIMEZONE
from app.processes.splitter import SplitError, run_claude_split
from app.runner.step import StepError, run_step
from app.workspace import git
from app.workspace.graphify import build_graph
from app.workspace.paths import repo_dir

logger = logging.getLogger(__name__)

# Dal adındaki açıklama parçasının en fazla uzunluğu.
BRANCH_SLUG_MAX = 40

# Türkçe harflerin dal adındaki karşılıkları (dal adında yalnızca a-z, 0-9 ve "-" kullanılır).
TURKISH_TO_ASCII = str.maketrans("çğıöşüÇĞİÖŞÜ", "cgiosuCGIOSU")


def _now() -> datetime:
    return datetime.now(timezone.utc)


def slugify(text: str) -> str:
    """'Oturum zaman aşımı #4821' → 'oturum-zaman-asimi-4821'. En fazla BRANCH_SLUG_MAX karakter."""
    slug = re.sub(r"[^a-z0-9]+", "-", text.translate(TURKISH_TO_ASCII).lower()).strip("-")
    if len(slug) > BRANCH_SLUG_MAX:
        # Kelimenin ortasından kesmemek için son "-"'ye kadar kısaltılır.
        slug = slug[:BRANCH_SLUG_MAX].rsplit("-", 1)[0]
    return slug or "gorev"


def branch_base_name(process: dict, started_at: datetime) -> str:
    """
    Görevin dal adı: codevo/<YYYYMMDD-HHMM>-<açıklama>. Saat TIMEZONE'a göre (ör. gece 01:00).
    Açıklama, görev bir öneriden geldiyse kaynağından (tfs-4821), yoksa görev metninin ilk
    kelimelerinden üretilir.
    """
    source = process.get("source")
    text = f"{source['type']} {source['ref']}" if source else process["description"]
    stamp = started_at.astimezone(TIMEZONE).strftime("%Y%m%d-%H%M")
    return f"codevo/{stamp}-{slugify(text)}"


async def pick_branch_name(repo: Path, process: dict, started_at: datetime) -> str:
    """Yerelde ya da uzakta aynı adlı dal varsa sonuna -2, -3... eklenir."""
    base = branch_base_name(process, started_at)
    name, n = base, 1
    while await git.branch_exists(repo, name):
        n += 1
        name = f"{base}-{n}"
    return name


async def claim_process(db: AsyncDatabase, process_id: ObjectId) -> dict | None:
    """
    Görevi "queued"dan "running"e çeker ve güncel halini döner. Görev bu arada iptal edildiyse ya
    da başka biri aldıysa None. Koşulda durum olduğu için aynı görev iki kez çalışmaz.
    """
    now = _now()
    return await db.processes.find_one_and_update(
        {"_id": process_id, "status": "queued"},
        {"$set": {"status": "running", "started_at": now, "updated_at": now, "error": None}},
        return_document=ReturnDocument.AFTER,
    )


async def _save(db: AsyncDatabase, process_id: ObjectId, changes: dict) -> None:
    changes["updated_at"] = _now()
    await db.processes.update_one({"_id": process_id}, {"$set": changes})


async def _finish(db: AsyncDatabase, process: dict, error: str | None) -> None:
    """Görevi done (error yoksa) ya da failed yapar ve Bitmiş Görevler'e bildirim bırakır."""
    status = "failed" if error else "done"
    await _save(db, process["_id"], {"status": status, "finished_at": _now(), "error": error})

    # Bildirim açıklaması: görev metninin ilk satırı (uzunsa kısaltılır) ve dal.
    first_line = process["description"].strip().splitlines()[0]
    if len(first_line) > 120:
        first_line = first_line[:117] + "..."
    branch = process.get("branch")
    description = f"{first_line} ({branch})" if branch else first_line
    title = "Görev tamamlandı" if status == "done" else "Görev başarısız oldu"
    try:
        await create_notification(db, process["project_id"], "finished_tasks", title, description)
    except Exception:
        # Bildirim yazılamadı diye görevin sonucu kaybolmasın.
        logger.exception("Görev %s için bildirim yazılamadı.", process["_id"])


async def run_process(db: AsyncDatabase, process: dict) -> None:
    """
    claim_process ile "running" yapılmış görevi yürütür. Hata fırlatmaz: her sonuç DB'ye yazılır.

    1. Adımlar yoksa görev bölünür.
    2. Klondaki yarım değişiklikler atılır, uzak depo projenin PAT'iyle indirilir (fetch), varsayılan
       daldan codevo/... dalı açılır, kod grafiği güncellenir.
    3. Her adım claude -p ile yürütülür. Değişiklik varsa codevo adına commit atılır.
       Bir adım başarısız olursa değişiklikleri atılır, kalan adımlar çalışmaz, görev failed olur.
    """
    process_id = process["_id"]
    project_id = str(process["project_id"])
    repo = repo_dir(project_id)
    sub_tasks = process["sub_tasks"]

    try:
        project = await db.projects.find_one({"_id": process["project_id"]})
        if project is None:
            await _finish(db, process, "Proje bulunamadı (silinmiş olabilir).")
            return
        if not repo.is_dir():
            await _finish(db, process, "Projenin klonu yok; proje bu özellikten önce oluşturulmuş olabilir.")
            return
        pat = project["tfs"].get("pat")
        if not pat:
            await _finish(db, process, "Projenin PAT'i yok; uzak depo indirilemez.")
            return

        # 1. Bölme: "Hemen alt görevlere ayır" kapalıysa ya da hemen bölme başarısız olduysa.
        if not sub_tasks:
            sub_tasks = await run_claude_split(process["description"], project_id)
            await _save(db, process_id, {"sub_tasks": sub_tasks, "split_error": None})

        # 2. Dal: uzak deponun son halinden.
        await git.discard_changes(repo)
        await git.fetch_origin(repo, pat)
        base_branch = await git.default_branch(repo, pat)
        branch = await pick_branch_name(repo, process, process["started_at"])
        base_commit = await git.start_branch(repo, branch, f"origin/{base_branch}")
        process["branch"] = branch
        await _save(db, process_id, {"branch": branch, "base_branch": base_branch, "base_commit": base_commit})
        # Grafik klonlandığı andaki koddan; Claude güncel kodun grafiğine baksın. Hata fırlatmaz.
        await build_graph(repo)

        # 3. Adımlar, sırayla.
        for step in sub_tasks:
            step.update(status="running", started_at=_now())
            await _save(db, process_id, {"sub_tasks": sub_tasks})

            try:
                result = await run_step(project_id, process["description"], sub_tasks, step)
            except StepError as e:
                await git.discard_changes(repo)
                step.update(status="failed", finished_at=_now(), error=str(e))
                await _save(db, process_id, {"sub_tasks": sub_tasks})
                await _finish(db, process, f"{step['number']}. adım başarısız oldu: {e}")
                return

            commit, additions, deletions = None, 0, 0
            if await git.has_changes(repo):
                commit = await git.commit_all(
                    repo, result.commit_message, settings.agent_git_name, settings.agent_git_email
                )
                additions, deletions = await git.commit_stats(repo, commit)

            step.update(
                status="done",
                finished_at=_now(),
                commit=commit,
                commit_message=result.commit_message,
                summary=result.summary,
                additions=additions,
                deletions=deletions,
            )
            await _save(db, process_id, {"sub_tasks": sub_tasks})

        await _finish(db, process, None)

    except (SplitError, git.GitError) as e:
        await _fail_running_step(db, process_id, sub_tasks, str(e))
        await _finish(db, process, str(e))
    except Exception as e:
        # Beklenmeyen bir hata görevi "running"te bırakmasın.
        logger.exception("Görev %s beklenmeyen bir hatayla durdu.", process_id)
        error = f"Beklenmeyen hata: {e.__class__.__name__}: {e}"
        await _fail_running_step(db, process_id, sub_tasks, error)
        await _finish(db, process, error)


async def mark_interrupted(db: AsyncDatabase, process: dict) -> None:
    """
    Sunucu görev sürerken kapandıysa "running"te kalan görevi failed yapar. Klondaki yarım
    değişiklikler bir sonraki görev başlarken atılır (run_process → discard_changes).
    """
    error = "Sunucu görev sürerken yeniden başladı; görev yarıda kaldı."
    await _fail_running_step(db, process["_id"], process["sub_tasks"], error)
    await _finish(db, process, error)


async def _fail_running_step(db: AsyncDatabase, process_id: ObjectId, sub_tasks: list[dict], error: str) -> None:
    """Adım sürerken (ör. commit'te) git hatası çıktıysa o adım "running"te kalmasın."""
    for step in sub_tasks:
        if step["status"] == "running":
            step.update(status="failed", finished_at=_now(), error=error)
            await _save(db, process_id, {"sub_tasks": sub_tasks})
