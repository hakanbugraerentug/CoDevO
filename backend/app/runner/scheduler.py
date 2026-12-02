"""
Gece zamanlayıcısı: başlangıç saati gelmiş görevleri alıp çalıştırır.

Uygulama açılınca arka planda başlar (main.py → lifespan) ve RUNNER_POLL_SECONDS saniyede bir
bakar: durumu "queued" ve start_at'i geçmiş görevler, en erken başlayan önce.
- Aynı anda en fazla AGENT_PARALLEL_RUNS görev çalışır (bütün projelerde toplam).
- Bir projede aynı anda tek görev çalışır: görevler projenin aynı klonunda dal açıp commit atıyor.
- Görev claim_process ile atomik olarak "running" yapılır; aynı görev iki kez başlamaz.

Otonom gece modu (projects.night_mode) burada kullanılmıyor: kuyruğa eklenen görev, mod kapalı da
olsa saati gelince çalışır.

Kurallar: backend/docs/db-design.md → "processes" → "Gece nasıl çalışır"
"""

import asyncio
import logging
from datetime import datetime, timezone

from pymongo.asynchronous.database import AsyncDatabase

from app.config import settings
from app.runner.process import claim_process, mark_interrupted, run_process

logger = logging.getLogger(__name__)


async def recover_interrupted_runs(db: AsyncDatabase) -> None:
    """
    Sunucu görev sürerken kapandıysa "running"te kalan görevleri failed yapar. Uygulama açılırken
    bir kez, zamanlayıcıdan önce çağrılır.

    GEÇİCİ: Tek sunucu süreci varsayılıyor. Birden çok süreç (worker) olursa biri açılırken
    diğerinin süren görevini de yarıda kalmış sayar.
    """
    async for process in db.processes.find({"status": "running"}):
        await mark_interrupted(db, process)


async def run_scheduler(db: AsyncDatabase) -> None:
    """Sonsuz döngü; uygulama kapanırken iptal edilir. Sürmekte olan görevler de iptal edilir."""
    slots = asyncio.Semaphore(settings.agent_parallel_runs)
    busy_projects: set[str] = set()
    tasks: set[asyncio.Task] = set()

    try:
        while True:
            try:
                await _start_due_processes(db, slots, busy_projects, tasks)
            except Exception:
                # Bir turun hatası (ör. DB'ye ulaşılamadı) zamanlayıcıyı durdurmasın.
                logger.exception("Zamanlayıcı turu hata verdi.")
            await asyncio.sleep(settings.runner_poll_seconds)
    finally:
        for task in tasks:
            task.cancel()
        await asyncio.gather(*tasks, return_exceptions=True)


async def _start_due_processes(
    db: AsyncDatabase, slots: asyncio.Semaphore, busy_projects: set[str], tasks: set[asyncio.Task]
) -> None:
    """Saati gelmiş görevlerden boş yer ve boş proje oldukça başlatır."""
    cursor = db.processes.find(
        {"status": "queued", "start_at": {"$lte": datetime.now(timezone.utc)}},
        {"_id": 1, "project_id": 1},
    ).sort("start_at", 1)

    for candidate in await cursor.to_list():
        if slots.locked():
            return
        project_id = str(candidate["project_id"])
        if project_id in busy_projects:
            continue

        process = await claim_process(db, candidate["_id"])
        if process is None:
            # Bu arada iptal edildi.
            continue

        await slots.acquire()
        busy_projects.add(project_id)
        task = asyncio.create_task(_run(db, process, slots, busy_projects))
        tasks.add(task)
        task.add_done_callback(tasks.discard)


async def _run(db: AsyncDatabase, process: dict, slots: asyncio.Semaphore, busy_projects: set[str]) -> None:
    try:
        logger.info("Görev %s başladı.", process["_id"])
        await run_process(db, process)
        logger.info("Görev %s bitti.", process["_id"])
    finally:
        slots.release()
        busy_projects.discard(str(process["project_id"]))
