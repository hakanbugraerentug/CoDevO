"""
CoDevO backend uygulamasının giriş noktası.

Çalıştırmak için backend/ klasöründe:
    .venv/bin/uvicorn app.main:app --reload --port 8000

Swagger arayüzü: http://localhost:8000/docs
"""

from fastapi import FastAPI

from app.fake_auth.router import router as fake_auth_router

app = FastAPI(title="CoDevO API")

# GEÇİCİ: Keycloak'a geçilince bu satırı ve yukarıdaki import'u sil.
app.include_router(fake_auth_router)
