"""
Projenin claude/ klasörünü DB ile eşitler.

    sync_workspace(db, project)  →  claude/mcp.json  +  claude/plugin/

Proje oluşunca ve projenin TFS, Codebeamer ya da modül ayarı değişince çağrılır. Her seferinde
iki şey de baştan yazılır; böylece klasör hep DB'deki son hali gösterir ve "neyin güncellenmesi
gerekiyordu" diye düşünmek gerekmez.

Repo klonu (repo/) burada yazılmaz; o yalnızca proje oluşturulurken bir kez yapılır.
"""

from pymongo.asynchronous.database import AsyncDatabase

from app.workspace.mcp_config import write_mcp_config
from app.workspace.paths import claude_dir
from app.workspace.skills import write_plugin


async def sync_workspace(db: AsyncDatabase, project: dict) -> None:
    """project: DB'deki proje dokümanı (en güncel hali)."""
    # Projeye özel modül içerikleri. Bir modülün kaydı yoksa ya da md'si boşsa o modül için
    # varsayılan şablon kullanılır (bkz. skills.write_plugin).
    cursor = db.project_modules.find({"project_id": project["_id"]}, {"module_id": 1, "md": 1})
    module_mds = {doc["module_id"]: doc["md"] for doc in await cursor.to_list() if doc.get("md")}

    target = claude_dir(str(project["_id"]))
    write_mcp_config(target / "mcp.json", project)
    write_plugin(target / "plugin", project, module_mds)
