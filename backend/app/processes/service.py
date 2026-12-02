"""
Görev (process) yardımcıları.

DB'deki dokümanın yapısı: backend/docs/db-design.md → "processes"
"""

from app.processes.schemas import ProcessOut


def to_process_out(doc: dict) -> ProcessOut:
    """
    DB'deki görev dokümanını API'nin döndürdüğü biçime çevirir: _id → id, ObjectId'ler string olur.
    Diğer alanlar dokümandaki adlarıyla aynı; ProcessOut tanımadığı alanları (_id) yok sayar.
    """
    # doc | {...}: dokümanın bir kopyası, id ve project_id string haliyle değiştirilmiş.
    return ProcessOut(**(doc | {"id": str(doc["_id"]), "project_id": str(doc["project_id"])}))


def push_line_tone(line: str, ok: bool) -> str:
    """
    git push çıktısındaki bir satırın rengi (PushLineTone). Hata / reddetme satırları kırmızı;
    push başarılıysa dalın gönderildiğini söyleyen "a -> b" satırı yeşil; gerisi düz.
    """
    lower = line.lower()
    if line.lstrip().startswith("!") or any(word in lower for word in ("error", "fatal", "rejected", "kabul etmedi")):
        return "error"
    if ok and "->" in line:
        return "success"
    return "plain"
