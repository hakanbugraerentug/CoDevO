"""
graphify: reponun kod bilgi grafiği.

graphify (PyPI paketi `graphifyy`) kodu tree-sitter ile ayrıştırıp bir grafik çıkarır:
hangi dosya/fonksiyon neyi çağırıyor, hangi modüller birbirine bağlı. Claude dosyaları tek tek
okumak yerine `graphify query "<soru>"` ile bu grafiğe sorar; daha az token harcanır.

Burada yalnızca grafiği üretiyoruz:
    cd <repo> && graphify update .     →  <repo>/graphify-out/
`update` hiçbir LLM'e / API'ye istek atmaz (yalnızca AST). GRAPHIFY_BACKEND=none yine de
verilir: graphify ortamda bir API anahtarı bulsa bile dosya içeriği dışarı gönderilmez.

Claude'un grafiği kullanmasını sağlayan kural ve hook'lar ayrı bir plugin'de:
backend/claude_plugins/graphify/ (bkz. backend/docs/workspace.md).

Grafik yalnızca bir hızlandırıcı: graphify kurulu değilse ya da hata verirse proje yine
oluşturulur, yalnızca uyarı loglanır.
"""

import asyncio
import logging
import os
import shutil
from pathlib import Path

from app.workspace.git import add_to_git_exclude

logger = logging.getLogger(__name__)

# Büyük bir repoda ilk grafik uzun sürebilir; bundan uzun sürerse yarıda kesilir.
GRAPHIFY_TIMEOUT_SECONDS = 300


async def build_graph(repo: Path) -> None:
    """repo/graphify-out/ altında kod grafiğini üretir ya da günceller. Hata fırlatmaz."""
    # graphify-out/ müşterinin reposuna commit'lenmesin.
    add_to_git_exclude(repo, "graphify-out/")

    graphify = shutil.which("graphify")
    if graphify is None:
        logger.warning("graphify kurulu değil; %s için kod grafiği üretilmedi.", repo)
        return

    env = dict(os.environ)
    env["GRAPHIFY_BACKEND"] = "none"  # LLM kullanma
    env["GRAPHIFY_NO_TIPS"] = "1"  # "şu API anahtarını ekleyin" gibi ipuçlarını basma

    process = await asyncio.create_subprocess_exec(
        graphify, "update", ".",
        cwd=repo,
        env=env,
        stdin=asyncio.subprocess.DEVNULL,
        stdout=asyncio.subprocess.DEVNULL,
        stderr=asyncio.subprocess.PIPE,
    )
    try:
        _, stderr = await asyncio.wait_for(process.communicate(), GRAPHIFY_TIMEOUT_SECONDS)
    except asyncio.TimeoutError:
        process.kill()
        await process.wait()
        logger.warning("graphify %s saniyede bitmedi: %s", GRAPHIFY_TIMEOUT_SECONDS, repo)
        return

    if process.returncode != 0:
        lines = stderr.decode(errors="replace").strip().splitlines()
        logger.warning("graphify hata verdi (%s): %s", repo, lines[-1] if lines else process.returncode)
