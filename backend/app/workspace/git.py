"""
Projenin reposu üzerindeki git işlemleri.

PAT hiçbir zaman komut satırına, repo adresine ya da bir git ayar dosyasına yazılmaz; yalnızca
o tek git komutunun ortam değişkenleriyle verilir (bkz. _git_env). Böylece:
- PAT `ps` çıktısında görünmez,
- klonlanan reponun .git/config'inde kalmaz,
- kullanıcının global git ayarları ve kayıtlı şifreleri kullanılmaz; her proje yalnızca
  kendi PAT'iyle çalışır.
"""

import asyncio
import base64
import os
from pathlib import Path

# Klon en fazla bu kadar sürebilir. POST /api/projects klonu beklediği için istek de en fazla
# bu kadar asılı kalır.
CLONE_TIMEOUT_SECONDS = 300


class GitError(Exception):
    """Git komutu başarısız oldu. Mesaj PAT içermez; kullanıcıya gösterilebilir."""


def _git_env(pat: str) -> dict[str, str]:
    """
    git'in bu çalıştırmada kullanacağı ortam değişkenleri.

    GIT_CONFIG_COUNT / GIT_CONFIG_KEY_n / GIT_CONFIG_VALUE_n, `git -c anahtar=değer` ile aynı
    işi yapar (git 2.31+), ama değer komut satırında görünmez:
    - http.extraHeader: PAT, Basic auth başlığı olarak her isteğe eklenir (kullanıcı adı boş).
    - credential.helper = "": kayıtlı kimlik bilgisi yardımcılarını kapatır; git başka bir
      projenin ya da kullanıcının kayıtlı şifresine düşemez.

    Diğerleri:
    - GIT_TERMINAL_PROMPT=0: PAT yanlışsa git şifre sorup asılı kalmaz, hata verir.
    - GIT_ASKPASS / SSH_ASKPASS silinir: VS Code gibi ortamlar bunları ayarlar; kalırlarsa
      git şifreyi o programa sorar.
    - GIT_ALLOW_PROTOCOL=http:https: Adres kullanıcıdan geliyor. file:// gibi yerel adresler
      kapalı; yoksa biri sunucudaki başka bir projenin klasörünü klonlayabilirdi.
    """
    token = base64.b64encode(f":{pat}".encode()).decode()

    env = dict(os.environ)
    env.pop("GIT_ASKPASS", None)
    env.pop("SSH_ASKPASS", None)
    env.update(
        {
            "GIT_TERMINAL_PROMPT": "0",
            "GIT_ALLOW_PROTOCOL": "http:https",
            "GIT_CONFIG_COUNT": "2",
            "GIT_CONFIG_KEY_0": "http.extraHeader",
            "GIT_CONFIG_VALUE_0": f"Authorization: Basic {token}",
            "GIT_CONFIG_KEY_1": "credential.helper",
            "GIT_CONFIG_VALUE_1": "",
        }
    )
    return env


async def clone_repo(git_url: str, pat: str, target_dir: Path) -> None:
    """
    git_url'deki repoyu target_dir'e klonlar.

    target_dir henüz olmamalı (git kendisi oluşturur); üst klasörleri burada oluşturulur.
    Başarısızsa GitError fırlatır. Yarım kalan klasörü temizlemek çağıranın işidir.
    """
    target_dir.parent.mkdir(parents=True, exist_ok=True)

    # "--": adres "-" ile başlasa bile git onu bir seçenek sanmaz.
    process = await asyncio.create_subprocess_exec(
        "git", "clone", "--quiet", "--", git_url, str(target_dir),
        env=_git_env(pat),
        stdin=asyncio.subprocess.DEVNULL,
        stdout=asyncio.subprocess.DEVNULL,
        stderr=asyncio.subprocess.PIPE,
    )

    try:
        _, stderr = await asyncio.wait_for(process.communicate(), CLONE_TIMEOUT_SECONDS)
    except asyncio.TimeoutError:
        process.kill()
        await process.wait()
        raise GitError(f"Klon {CLONE_TIMEOUT_SECONDS} saniyede bitmedi.")

    if process.returncode != 0:
        # git'in son satırı genelde asıl sebebi söyler,
        # ör. "fatal: Authentication failed for 'https://...'".
        lines = stderr.decode(errors="replace").strip().splitlines()
        reason = lines[-1] if lines else f"git {process.returncode} koduyla çıktı."

        # Sunucu PAT'i kabul etmeyince (401) git kullanıcı adı sormaya çalışır; soru kapalı
        # olduğu için "terminal prompts disabled" der. Kullanıcıya asıl sebebi söyleyelim.
        if "terminal prompts disabled" in reason:
            reason = "Sunucu PAT'i kabul etmedi (PAT yanlış, süresi dolmuş ya da bu repoya yetkisi yok)."
        raise GitError(reason)


def add_to_git_exclude(repo: Path, pattern: str) -> None:
    """
    pattern'i reponun .git/info/exclude dosyasına ekler (zaten varsa eklemez).

    .git/info/exclude, .gitignore gibi çalışır ama yalnızca bu yerel klonda geçerlidir ve
    commit'lenmez. CoDevO'nun repoya bıraktığı dosyalar (ör. graphify-out/) böylece git
    status'ta görünmez ve müşterinin .gitignore'una dokunmak gerekmez.
    """
    exclude = repo / ".git" / "info" / "exclude"
    exclude.parent.mkdir(parents=True, exist_ok=True)

    text = exclude.read_text(encoding="utf-8") if exclude.exists() else ""
    if pattern in text.splitlines():
        return
    # Dosya satır sonuyla bitmiyorsa yeni satır son satıra yapışmasın.
    if text and not text.endswith("\n"):
        text += "\n"
    exclude.write_text(text + pattern + "\n", encoding="utf-8")
