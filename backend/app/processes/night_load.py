"""
Gece yoğunluğu: bu gecenin 9 saatinde ajan kapasitesinin ne kadar dolu olduğu.
Görevlendir'deki yoğunluk grafiği ve "Başlangıç" butonundaki mini grafik bunu gösterir.

Kurallar: backend/docs/db-design.md → "processes" → "Gece yoğunluğu nasıl hesaplanır"

GEÇİCİ: Bu basit bir tahmin. Her bekleyen görev başlangıç saatinden itibaren adımlarının toplam
süresi kadar yer kaplar; görevler birbirini beklemez. Gerçek zamanlamayı görev çalıştırıcısı
yapacak; o gelince hesap ona göre değişecek.
"""

from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends
from pymongo.asynchronous.database import AsyncDatabase

from app.config import settings
from app.db import get_db
from app.fake_auth.dependencies import get_current_username
from app.processes.night import NIGHT_HOURS, SLOT, night_start, slot_start
from app.processes.schemas import PENDING_STATUSES, NightHourLoad, NightLoadOut

# Ajanlar bütün projelerde ortak olduğu için yoğunluk projeye değil, sunucuya aittir; adres de
# proje altında değil.
router = APIRouter(prefix="/api/night-load", tags=["processes"])

SLOT_MINUTES = SLOT // timedelta(minutes=1)


def task_minutes(doc: dict) -> int:
    """Görevin tahmini süresi: adımların toplamı; adımlar belli değilse varsayılan süre."""
    return sum(sub_task["minutes"] for sub_task in doc["sub_tasks"]) or settings.default_task_minutes


def busy_minutes_per_slot(night: datetime, docs: list[dict]) -> list[float]:
    """
    Her saatin içine düşen iş, dakika. Görev [başlangıç, başlangıç + süre) aralığını kaplar;
    bu aralığın her saatle kesişen kısmı o saate yazılır. Gece bittikten sonrası sayılmaz.
    """
    busy = [0.0] * len(NIGHT_HOURS)
    for doc in docs:
        # Görevin gecenin başından (20:00) kaçıncı dakikada başladığı ve bittiği.
        start = (doc["start_at"] - night) / timedelta(minutes=1)
        end = start + task_minutes(doc)
        for index in range(len(NIGHT_HOURS)):
            slot_begin = index * SLOT_MINUTES
            slot_end = slot_begin + SLOT_MINUTES
            overlap = min(end, slot_end) - max(start, slot_begin)
            if overlap > 0:
                busy[index] += overlap
    return busy


@router.get("")
async def get_night_load(
    # Veri herkese aynı ama yine de yalnızca giriş yapmış kullanıcılar görebilir.
    username: str = Depends(get_current_username),
    db: AsyncDatabase = Depends(get_db),
) -> NightLoadOut:
    """Bu gecenin saat saat doluluğu, bekleyen görev sayısı ve en sakin saat. Bütün projeler için ortak."""
    now = datetime.now(timezone.utc)
    night = night_start(now)
    night_end = night + len(NIGHT_HOURS) * SLOT
    capacity = SLOT_MINUTES * settings.agent_parallel_runs

    # Bu gece başlayacak bekleyen görevler, bütün projelerden. (status, start_at) indeksini kullanır.
    # Yalnızca gereken alanlar okunur; görev metni gibi başka projenin bilgisi cevaba giremez.
    cursor = db.processes.find(
        {"status": {"$in": list(PENDING_STATUSES)}, "start_at": {"$gte": night, "$lt": night_end}},
        {"start_at": 1, "sub_tasks.minutes": 1},
    )
    docs = await cursor.to_list()
    busy = busy_minutes_per_slot(night, docs)

    hours = []
    for index, hour in enumerate(NIGHT_HOURS):
        start = slot_start(night, hour)
        hours.append(
            NightHourLoad(
                hour=hour,
                start=start.astimezone(timezone.utc),
                # Kapasiteyi aşan iş %100 gösterilir.
                load=min(100, round(100 * busy[index] / capacity)),
                passed=start + SLOT <= now,
            )
        )

    # En sakin saat: dilimi bitmemiş saatlerden en az dolu olanı; min() eşitlikte ilkini (erken
    # saati) verir. Gece 04:00'ten sonra bile 04:00'ün dilimi sürdüğü için liste boş kalmaz.
    open_hours = [hour for hour in hours if not hour.passed]
    calmest = min(open_hours, key=lambda hour: hour.load)

    return NightLoadOut(
        night_start=night.astimezone(timezone.utc),
        capacity_minutes=capacity,
        default_task_minutes=settings.default_task_minutes,
        queued_count=len(docs),
        calmest_hour=calmest.hour,
        hours=hours,
    )
