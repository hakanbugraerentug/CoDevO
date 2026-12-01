"""
MongoDB bağlantısı.

- create_client(): İstemciyi oluşturur ve DB'ye ulaşılabildiğini doğrular.
  Sadece main.py'deki lifespan çağırır; uygulama boyunca tek istemci kullanılır.
- create_indexes(): Gereken indeksleri oluşturur. Açılışta lifespan çağırır.
- get_db(): Endpoint'lerin veritabanına ulaştığı FastAPI dependency'si.
  Kullanım: async def endpoint(db: AsyncDatabase = Depends(get_db)): ...
"""

from fastapi import Request
from pymongo import AsyncMongoClient
from pymongo.asynchronous.database import AsyncDatabase

from app.config import settings


async def create_client() -> AsyncMongoClient:
    # Bağlantı havuzu ayarları bilinçli olarak sürücü varsayılanlarında
    # bırakıldı; gerçek trafik görülünce ihtiyaca göre ayarlanacak.
    client = AsyncMongoClient(
        host=settings.mongo_host,
        port=settings.mongo_port,
        # DB'den okunan tarihler UTC işaretli gelsin. Yoksa cevaptaki tarihlerin sonunda
        # "Z" olmaz ve tarayıcı onları yerel saat sanar (Türkiye'de 3 saat kayar).
        tz_aware=True,
    )

    # İstemciyi oluşturmak bağlantıyı test etmez. ping ile DB'ye gerçekten
    # ulaşılabildiğini açılışta kontrol ediyoruz; ulaşılamazsa uygulama açılmaz.
    await client.admin.command("ping")
    return client


async def create_indexes(client: AsyncMongoClient) -> None:
    """
    Uygulamanın ihtiyaç duyduğu bütün indeksler burada. Açılışta lifespan çağırır.
    create_index, indeks zaten varsa hiçbir şey yapmaz; her açılışta güvenle çalışır.
    """
    db = client[settings.mongo_db_name]

    # "Bu kullanıcının projeleri" sorgusu için (GET /api/projects).
    await db.projects.create_index("allowed_users")

    # Okunmamış bildirim sayıları için (project_id: {$in: [...]}, GET /api/projects).
    await db.notifications.create_index("project_id")


def get_db(request: Request) -> AsyncDatabase:
    # İstemciyi lifespan app.state'e koydu; buradan veritabanını seçip veriyoruz.
    return request.app.state.mongo_client[settings.mongo_db_name]
