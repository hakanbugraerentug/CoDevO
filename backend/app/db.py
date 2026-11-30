"""
MongoDB bağlantısı.

- create_client(): İstemciyi oluşturur ve DB'ye ulaşılabildiğini doğrular.
  Sadece main.py'deki lifespan çağırır; uygulama boyunca tek istemci kullanılır.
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
    client = AsyncMongoClient(host=settings.mongo_host, port=settings.mongo_port)

    # İstemciyi oluşturmak bağlantıyı test etmez. ping ile DB'ye gerçekten
    # ulaşılabildiğini açılışta kontrol ediyoruz; ulaşılamazsa uygulama açılmaz.
    await client.admin.command("ping")
    return client


def get_db(request: Request) -> AsyncDatabase:
    # İstemciyi lifespan app.state'e koydu; buradan veritabanını seçip veriyoruz.
    return request.app.state.mongo_client[settings.mongo_db_name]
