"""
Gece saatleri: Görevlendir'de seçilen başlangıç saatinin ("01:00") gerçek bir zamana çevrilmesi.

Kurallar: backend/docs/db-design.md → "processes" → "Gece ve başlangıç saati"

Saatler .env'deki TIMEZONE'a göredir. Fonksiyonlar "şimdi"yi parametre olarak alır; böylece
farklı saatlerde nasıl davrandıkları elle denenebilir.
"""

from datetime import datetime, time, timedelta, timezone
from typing import Literal, get_args
from zoneinfo import ZoneInfo

from app.config import settings

# Seçilebilen başlangıç saatleri, gecedeki sırasıyla. Frontend'deki NIGHT_HOURS ile aynı
# (frontend/src/pages/assign/nightLoad.ts).
NightHour = Literal["20:00", "21:00", "22:00", "23:00", "00:00", "01:00", "02:00", "03:00", "04:00"]
NIGHT_HOURS: tuple[str, ...] = get_args(NightHour)

# Gece 20:00'de başlar, 05:00'te biter.
NIGHT_START_HOUR = 20
NIGHT_END_HOUR = 5

# Her saat bir saatlik dilimdir: "01:00" → 01:00–02:00.
SLOT = timedelta(hours=1)

# Saat dilimi .env'den. Adı geçersizse uygulama açılırken ZoneInfoNotFoundError verir.
TIMEZONE = ZoneInfo(settings.timezone)


def night_start(now: datetime) -> datetime:
    """
    "Bu gece"nin başladığı an: TIMEZONE'da saat 20:00.

    Şu an 05:00'ten önceyse dün 20:00'de başlamış gece (hâlâ içindeyiz), değilse bugün 20:00'de
    başlayacak gece. now: UTC işaretli şimdiki zaman.
    """
    local_now = now.astimezone(TIMEZONE)
    day = local_now.date()
    if local_now.hour < NIGHT_END_HOUR:
        day -= timedelta(days=1)
    return datetime.combine(day, time(NIGHT_START_HOUR), tzinfo=TIMEZONE)


def slot_start(night: datetime, hour: NightHour) -> datetime:
    """Gecenin (night: o gecenin 20:00'i) verilen saatinin başladığı an. 20:00 → +0, 01:00 → +5 saat."""
    return night + NIGHT_HOURS.index(hour) * SLOT


def start_at_for_hour(hour: NightHour, now: datetime) -> datetime:
    """
    Seçilen saati görevin başlangıç zamanına çevirir (UTC).

    Bu gecenin o saati. Saatin dilimi bitmişse (02:30'da "01:00") bir sonraki gecenin aynı saati.
    Dilim sürüyorsa (02:30'da "02:00") bu gecenin saati kalır; görev ilk fırsatta başlar.
    """
    start = slot_start(night_start(now), hour)
    if start + SLOT <= now:
        start += timedelta(days=1)
    return start.astimezone(timezone.utc)
