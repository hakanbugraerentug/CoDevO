"""
CoDevO backend uygulamasının giriş noktası.

Çalıştırmak için backend/ klasöründe:
    .venv/bin/uvicorn app.main:app --reload --port 8000

Swagger arayüzü: http://localhost:8000/docs

Ayarlar backend/.env'den okunur (şablon: backend/.env.example).
"""

from contextlib import asynccontextmanager

from fastapi import FastAPI

from app import db
from app.config import settings
from app.fake_auth.router import router as fake_auth_router
from app.health.router import router as health_router
from app.notifications.router import router as notifications_router
from app.processes.night_load import router as night_load_router
from app.processes.router import router as processes_router
from app.processes.splitter import recover_interrupted_splits
from app.projects.router import router as projects_router
from app.suggestions.router import router as suggestions_router


@asynccontextmanager
async def lifespan(app: FastAPI):
    # yield'den önceki kısım uygulama açılırken, sonraki kısım kapanırken bir kez çalışır.
    app.state.mongo_client = await db.create_client()
    await db.create_indexes(app.state.mongo_client)
    # Sunucu kapanırken yarıda kalan bölmeler ("splitting") kuyruğa alınır; gece bölünürler.
    await recover_interrupted_splits(app.state.mongo_client[settings.mongo_db_name])
    yield
    await app.state.mongo_client.close()


app = FastAPI(title="CoDevO API", lifespan=lifespan)

app.include_router(health_router)
app.include_router(projects_router)
app.include_router(notifications_router)
app.include_router(processes_router)
app.include_router(night_load_router)
app.include_router(suggestions_router)

# GEÇİCİ: Keycloak'a geçilince bu satırı ve yukarıdaki import'u sil.
app.include_router(fake_auth_router)
