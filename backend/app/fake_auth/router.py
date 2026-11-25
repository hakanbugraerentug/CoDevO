"""
GEÇİCİ sahte giriş. Keycloak'a geçilince bu klasör tamamen silinecek
ve app/main.py'deki iki satır kaldırılacak.

Kullanıcı adı ve şifre kontrol edilmez, her istek başarılı sayılır.
"""

from fastapi import APIRouter
from pydantic import BaseModel

router = APIRouter(prefix="/api/auth", tags=["fake-auth"])


class LoginRequest(BaseModel):
    """İstek gövdesi. Bu iki alan zorunlu, fazladan gelen alanlar yok sayılır."""

    username: str
    password: str


@router.post("/login")
def login(body: LoginRequest):
    # Hiçbir kontrol yok: kullanıcı adı aynen geri döner, şifre hiç kullanılmaz.
    return {"username": body.username}
