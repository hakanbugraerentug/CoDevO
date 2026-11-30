"""
Uygulama ayarları. Değerler backend/.env dosyasından okunur.

Yeni bir ayar eklemek için: aşağıya bir alan ekle, .env.example'a da yaz.
"""

from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

# backend/.env — uvicorn hangi klasörden başlatılırsa başlatılsın aynı dosya okunsun diye
# yolu bu dosyanın konumuna göre hesaplıyoruz (app/config.py → backend/).
ENV_FILE = Path(__file__).resolve().parent.parent / ".env"


class Settings(BaseSettings):
    """
    Her alan .env'de büyük harfli adıyla aranır (mongo_host → MONGO_HOST).
    Varsayılan değer vermedik: .env'de eksik bir alan varsa ya da tipi
    yanlışsa (ör. MONGO_PORT=abc) uygulama açılmadan hata verir.
    """

    model_config = SettingsConfigDict(env_file=ENV_FILE)

    mongo_host: str
    mongo_port: int
    mongo_db_name: str


settings = Settings()
