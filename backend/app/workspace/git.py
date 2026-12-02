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
        raise GitError(_error_reason(stderr, process.returncode))


def _error_reason(stderr: bytes, returncode: int) -> str:
    """git'in hata çıktısından kullanıcıya gösterilecek tek satırlık sebep."""
    # git'in son satırı genelde asıl sebebi söyler,
    # ör. "fatal: Authentication failed for 'https://...'".
    lines = stderr.decode(errors="replace").strip().splitlines()
    reason = lines[-1] if lines else f"git {returncode} koduyla çıktı."

    # Sunucu PAT'i kabul etmeyince (401) git kullanıcı adı sormaya çalışır; soru kapalı
    # olduğu için "terminal prompts disabled" der. Kullanıcıya asıl sebebi söyleyelim.
    if "terminal prompts disabled" in reason:
        reason = "Sunucu PAT'i kabul etmedi (PAT yanlış, süresi dolmuş ya da bu repoya yetkisi yok)."
    return reason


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


# ---------------------------------------------------------------------------------------------
# Gece çalıştırıcısının kullandığı işlemler (app/runner/process.py). Hepsi projenin klonunda
# (repo) çalışır. Uzak sunucuya gidenler (fetch_origin, default_branch) PAT'i _git_env ile alır;
# diğerleri yereldir, PAT görmez.
# ---------------------------------------------------------------------------------------------

# Yerel bir git komutu en fazla bu kadar sürebilir. fetch klon kadar sürebilir.
LOCAL_GIT_TIMEOUT_SECONDS = 60


def _local_git_env() -> dict[str, str]:
    """Yerel komutların ortamı: şifre sorma yok (bkz. _git_env), PAT yok."""
    env = dict(os.environ)
    env.pop("GIT_ASKPASS", None)
    env.pop("SSH_ASKPASS", None)
    env["GIT_TERMINAL_PROMPT"] = "0"
    return env


async def _run_git(
    repo: Path,
    *args: str,
    env: dict[str, str] | None = None,
    timeout: int = LOCAL_GIT_TIMEOUT_SECONDS,
) -> str:
    """`git -C <repo> <args>` çalıştırır, stdout'u döner (sondaki satır sonu atılır). Hata → GitError."""
    process = await asyncio.create_subprocess_exec(
        "git", "-C", str(repo), *args,
        env=env if env is not None else _local_git_env(),
        stdin=asyncio.subprocess.DEVNULL,
        stdout=asyncio.subprocess.PIPE,
        stderr=asyncio.subprocess.PIPE,
    )
    try:
        stdout, stderr = await asyncio.wait_for(process.communicate(), timeout)
    except asyncio.TimeoutError:
        process.kill()
        await process.wait()
        raise GitError(f"git {args[0]} {timeout} saniyede bitmedi.")

    if process.returncode != 0:
        raise GitError(_error_reason(stderr, process.returncode))
    # Yalnızca satır sonu atılır: diff'in son satırı " " (boş bağlam satırı) olabilir.
    return stdout.decode(errors="replace").rstrip("\n")


async def fetch_origin(repo: Path, pat: str) -> None:
    """Uzak depodaki (origin) son hali indirir. Yerel dallara dokunmaz; origin/<dal>'lar güncellenir."""
    await _run_git(repo, "fetch", "--quiet", "--prune", "origin", env=_git_env(pat), timeout=CLONE_TIMEOUT_SECONDS)


async def default_branch(repo: Path, pat: str) -> str:
    """
    Uzak deponun varsayılan dalı, ör. "main". Klon bunu refs/remotes/origin/HEAD'e yazar. Yoksa
    (ör. klondan sonra silinmiş) sunucuya sorulup yeniden yazılır.
    """
    try:
        ref = await _run_git(repo, "symbolic-ref", "--short", "refs/remotes/origin/HEAD")
    except GitError:
        await _run_git(repo, "remote", "set-head", "origin", "--auto", env=_git_env(pat), timeout=CLONE_TIMEOUT_SECONDS)
        ref = await _run_git(repo, "symbolic-ref", "--short", "refs/remotes/origin/HEAD")
    # "origin/main" → "main"
    return ref.removeprefix("origin/")


async def branch_exists(repo: Path, branch: str) -> bool:
    """Bu adla yerel ya da uzak (origin) bir dal var mı?"""
    for ref in (f"refs/heads/{branch}", f"refs/remotes/origin/{branch}"):
        try:
            await _run_git(repo, "rev-parse", "--verify", "--quiet", ref)
            return True
        except GitError:
            pass
    return False


async def discard_changes(repo: Path) -> None:
    """
    Commit'lenmemiş bütün değişiklikleri atar: değişen dosyalar geri alınır, yeni dosyalar silinir.
    .gitignore ve .git/info/exclude'daki dosyalara (ör. graphify-out/) dokunulmaz (clean -x yok).
    """
    await _run_git(repo, "reset", "--quiet", "--hard")
    await _run_git(repo, "clean", "-fdq")


async def start_branch(repo: Path, branch: str, base: str) -> str:
    """base'ten (ör. "origin/main") yeni bir dal açar ve ona geçer. Başlangıç commit'inin hash'ini döner."""
    # --no-track: dal origin/main'i "takip etmesin"; push'ta kendi adıyla gönderilecek.
    await _run_git(repo, "checkout", "--quiet", "--no-track", "-b", branch, base)
    return await _run_git(repo, "rev-parse", "HEAD")


async def has_changes(repo: Path) -> bool:
    """Commit'lenmemiş bir değişiklik (değişen, silinen ya da yeni dosya) var mı?"""
    return bool(await _run_git(repo, "status", "--porcelain"))


async def commit_all(repo: Path, message: str, author_name: str, author_email: str) -> str:
    """
    Bütün değişiklikleri tek commit yapar, commit'in tam hash'ini döner.

    Yazar yalnızca bu komuta verilir (-c), global ya da reponun git ayarına yazılmaz.
    - commit.gpgsign=false: kullanıcının global ayarında imzalama açıksa commit anahtar beklemesin.
    - --no-verify: repodaki git hook'ları (pre-commit, commit-msg) çalışmasın; sunucuda müşterinin
      betiklerini çalıştırmayız.
    """
    await _run_git(repo, "add", "--all")
    await _run_git(
        repo,
        "-c", f"user.name={author_name}",
        "-c", f"user.email={author_email}",
        "-c", "commit.gpgsign=false",
        "commit", "--quiet", "--no-verify", "-m", message,
    )
    return await _run_git(repo, "rev-parse", "HEAD")


async def commit_stats(repo: Path, commit: str) -> tuple[int, int]:
    """Commit'te eklenen ve silinen satır sayısı. İkili (binary) dosyalar sayılmaz."""
    output = await _run_git(repo, "show", "--numstat", "--format=", commit)
    additions = deletions = 0
    for line in output.splitlines():
        # "12\t3\tsrc/a.py"; ikili dosyada "-\t-\tlogo.png".
        added, deleted, _ = line.split("\t", 2)
        if added.isdigit() and deleted.isdigit():
            additions += int(added)
            deletions += int(deleted)
    return additions, deletions


async def show_commit(repo: Path, commit: str) -> str:
    """Commit'in birleşik diff'i (unified diff), commit bilgisi olmadan. Renk ve dış diff aracı kapalı."""
    return await _run_git(repo, "show", "--format=", "--patch", "--no-color", "--no-ext-diff", commit)


async def push_branch(repo: Path, pat: str, branch: str) -> tuple[bool, list[str]]:
    """
    Dalı uzak depoya (origin) aynı adla gönderir. (başarılı mı, git'in çıktı satırları) döner;
    reddedilme de bir sonuçtur, hata fırlatılmaz (yalnızca zaman aşımında GitError).

    - Force push yok: uzakta aynı adlı dal başka bir geçmişe sahipse git reddeder.
    - --no-verify: repodaki pre-push hook'u çalışmasın; sunucuda müşterinin betiklerini çalıştırmayız.
    - PAT yalnızca bu komutun ortamında (_git_env); çıktıda görünmez.
    """
    process = await asyncio.create_subprocess_exec(
        "git", "-C", str(repo), "push", "--no-verify", "origin", f"refs/heads/{branch}:refs/heads/{branch}",
        env=_git_env(pat),
        stdin=asyncio.subprocess.DEVNULL,
        stdout=asyncio.subprocess.PIPE,
        # git push bilgilerini stderr'e yazar; ikisi tek akışta, geldiği sırayla.
        stderr=asyncio.subprocess.STDOUT,
    )
    try:
        stdout, _ = await asyncio.wait_for(process.communicate(), CLONE_TIMEOUT_SECONDS)
    except asyncio.TimeoutError:
        process.kill()
        await process.wait()
        raise GitError(f"Push {CLONE_TIMEOUT_SECONDS} saniyede bitmedi.")

    lines = []
    for line in stdout.decode(errors="replace").splitlines():
        # İlerleme satırları "\r" ile kendi üstüne yazılır; yalnızca son hali alınır.
        line = line.split("\r")[-1].rstrip()
        if line:
            lines.append(line)
    if process.returncode != 0 and any("terminal prompts disabled" in line for line in lines):
        lines.append("Sunucu PAT'i kabul etmedi (PAT yanlış, süresi dolmuş ya da bu repoya yetkisi yok).")
    return process.returncode == 0, lines


async def commit_author_email(repo: Path, commit: str) -> str:
    """Commit'in yazarının e-postası (ör. codevo@aselsan.com.tr)."""
    return await _run_git(repo, "show", "-s", "--format=%ae", commit)
