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

    # Proje klasörlerinin kökü. Her proje <workspaces_dir>/<proje_id>/ altında kendi
    # klasörünü alır (repo klonu, MCP ayarı, skill'ler). Mutlak yol yazılmalı; göreli bir yol
    # uvicorn'un başlatıldığı klasöre göre çözülür.
    workspaces_dir: Path

    # Şirketin Codebeamer API adresi, ör. https://codebeamer.sirket.com/cb/api.
    # Bütün projeler aynı sunucuyu kullanır; projede yalnızca kullanıcı adı ve şifre tutulur.
    # Codebeamer MCP'sine CB_URL olarak verilir.
    codebeamer_url: str

    # Görevlendir'deki gece saatlerinin saat dilimi (IANA adı, ör. Europe/Istanbul). Kullanıcının
    # seçtiği "01:00" bu saat dilimine göre gerçek bir zamana çevrilir (app/processes/night.py).
    timezone: str

    # Görevi alt görevlere bölen Claude Code'un yolu (app/processes/splitter.py). Mutlak yol
    # yazılmalı; uvicorn'un PATH'i ~/.local/bin'i içermeyebilir.
    claude_bin: str

    # Bölme bu kadar saniyede bitmezse claude -p durdurulur; görev adımsız kuyruğa girer.
    claude_split_timeout_seconds: int

    # Gece yoğunluğu (app/processes/night_load.py): aynı anda kaç görev çalışabilir. Bir saatin
    # kapasitesi 60 × bu sayı dakikadır.
    agent_parallel_runs: int

    # Adımları henüz belli olmayan (bölünmemiş) bir görevin tahmini süresi, dakika.
    default_task_minutes: int

    # Gece çalıştırıcısının commit'lerinin yazarı (app/runner/process.py), ör. codevo /
    # codevo@aselsan.com.tr. git'e yalnızca o commit komutu için verilir (-c user.name/user.email);
    # global ya da reponun git ayarına yazılmaz.
    agent_git_name: str
    agent_git_email: str

    # Gece bir adımın claude -p çalıştırması bu kadar saniyede bitmezse durdurulur; adım ve görev
    # başarısız olur (app/runner/step.py).
    claude_step_timeout_seconds: int

    # Zamanlayıcı başlangıç saati gelmiş görevlere kaç saniyede bir bakar (app/runner/scheduler.py).
    runner_poll_seconds: int


settings = Settings()
