"""
GEÇİCİ sahte kimlik: isteği kimin gönderdiğini Authorization başlığından okur.

Frontend her isteğe şu başlığı ekler:
    Authorization: Bearer <kullanıcı_adı>

Keycloak'a geçince aynı başlıkta kullanıcı adı yerine bir JWT gelecek. O zaman sadece
get_current_username'in içi değişecek (token doğrulanıp içinden kullanıcı adı alınacak);
endpoint'ler bu fonksiyonu aynı şekilde kullanmaya devam edecek.

Kullanım: async def endpoint(username: str = Depends(get_current_username)): ...
"""

from fastapi import Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

# Başlık yoksa, "Bearer" değilse ya da token boşsa HTTPBearer kendisi 401 döner.
# Ayrıca Swagger'a (/docs) "Authorize" düğmesini ekler.
bearer_scheme = HTTPBearer()


def get_current_username(
    credentials: HTTPAuthorizationCredentials = Depends(bearer_scheme),
) -> str:
    # GEÇİCİ: Token doğrulanmıyor; "Bearer"dan sonraki metin doğrudan kullanıcı adı sayılıyor.
    return credentials.credentials
