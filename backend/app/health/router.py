"""
Sağlık kontrolü: API'nin ve MongoDB'nin ayakta olup olmadığını söyler.
"""

from fastapi import APIRouter, Depends
from fastapi.responses import JSONResponse
from pymongo.asynchronous.database import AsyncDatabase
from pymongo.errors import PyMongoError

from app.db import get_db

router = APIRouter(prefix="/api", tags=["health"])


@router.get("/health")
async def health(db: AsyncDatabase = Depends(get_db)):
    try:
        await db.command("ping")
    except PyMongoError:
        # 503 = "servis şu an kullanılamıyor". API ayakta ama DB'ye ulaşılamıyor.
        return JSONResponse(status_code=503, content={"status": "error", "db": "down"})
    return {"status": "ok", "db": "up"}
