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
