"""
Proje endpoint'leri.

DB'deki dokümanın yapısı: backend/docs/db-design.md
"""

from datetime import datetime, timezone

from bson import ObjectId
from fastapi import APIRouter, Depends, HTTPException, status
from pymongo import ReturnDocument
from pymongo.asynchronous.database import AsyncDatabase

from app.db import get_db
from app.fake_auth.dependencies import get_current_username
from app.notifications.service import count_unread_by_module
from app.projects.schemas import (
    AllowedUsersUpdate,
    ModuleId,
    ModuleToggle,
    ProjectCreate,
    ProjectListItem,
    ProjectOut,
    ProjectUpdate,
    TfsSettings,
)
from app.projects.tfs import InvalidProjectUrl, check_connection, parse_project_url

router = APIRouter(prefix="/api/projects", tags=["projects"])


async def find_project_for_user(db: AsyncDatabase, project_id: str, username: str) -> dict:
    """
    Projeyi döner; çağıran projenin üyesi değilse 404 fırlatır.

    Projeye dokunan bütün endpoint'ler önce bunu çağırır. Üç durumda da aynı 404 döner:
    id biçimi bozuk, böyle bir proje yok, çağıran üye değil. Böylece üye olmayan biri
    bir projenin var olup olmadığını öğrenemez.
    """
    # MongoDB id'si 24 haneli bir hex metin olmalı; değilse sorguya hiç gitmeden 404.
    if not ObjectId.is_valid(project_id):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Proje bulunamadı.")

    # Erişim kontrolü sorgunun içinde: _id eşleşse bile çağıran allowed_users'ta yoksa
    # doküman gelmez.
    doc = await db.projects.find_one({"_id": ObjectId(project_id), "allowed_users": username})
    if doc is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Proje bulunamadı.")
    return doc


@router.get("")
async def list_projects(
    username: str = Depends(get_current_username),
    db: AsyncDatabase = Depends(get_db),
) -> list[ProjectListItem]:
    """
    Çağıranın erişebildiği projeleri, okunmamış bildirim sayılarıyla birlikte döner.
    En son güncellenen en üstte.
    """
    # allowed_users bir dizi; {"allowed_users": username} dizinin içinde username geçen
    # dokümanları bulur. Bu sorgu allowed_users indeksini kullanır (bkz. db.create_indexes).
    cursor = db.projects.find({"allowed_users": username}).sort("updated_at", -1)
    docs = await cursor.to_list()

    # Bütün projelerin okunmamış bildirim sayıları tek sorguda; proje başına sorgu atılmaz.
    counts = await count_unread_by_module(db, [doc["_id"] for doc in docs], username)

    # _id dışarıya string "id" olarak verilir; ProjectListItem gizli alanları yok sayar.
    return [
        ProjectListItem(id=str(doc["_id"]), unread_notifications=counts[doc["_id"]], **doc)
        for doc in docs
    ]


@router.get("/{project_id}")
async def get_project(
    project_id: str,
    username: str = Depends(get_current_username),
    db: AsyncDatabase = Depends(get_db),
) -> ProjectOut:
    """Tek bir projeyi döner. Proje yoksa ya da çağıran üye değilse 404."""
    doc = await find_project_for_user(db, project_id, username)
    return ProjectOut(id=str(doc["_id"]), **doc)


@router.patch("/{project_id}")
async def update_project(
    project_id: str,
    body: ProjectUpdate,
    username: str = Depends(get_current_username),
    db: AsyncDatabase = Depends(get_db),
) -> ProjectOut:
    """Projenin adını ve repo bilgisini günceller. Projedeki herkes yapabilir."""
    # Yalnızca gönderilen alanlar. null gönderilen alan da "gönderilmedi" sayılır;
    # yoksa zorunlu bir alan (ör. title) DB'de null'a dönerdi.
    changes = body.model_dump(exclude_none=True)
    if not changes:
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_CONTENT,
            "Değiştirilecek en az bir alan gönderilmeli.",
        )

    doc = await find_project_for_user(db, project_id, username)

    changes["updated_at"] = datetime.now(timezone.utc)
    # find_one_and_update dokümanı günceller ve (AFTER ile) güncellenmiş halini döner.
    # Cevap DB'den geldiği için tarihler GET'tekiyle birebir aynı olur.
    updated = await db.projects.find_one_and_update(
        {"_id": doc["_id"]},
        {"$set": changes},
        return_document=ReturnDocument.AFTER,
    )
    return ProjectOut(id=str(updated["_id"]), **updated)


@router.put("/{project_id}/allowed_users")
async def update_allowed_users(
    project_id: str,
    body: AllowedUsersUpdate,
    username: str = Depends(get_current_username),
    db: AsyncDatabase = Depends(get_db),
) -> ProjectOut:
    """Projenin üye listesini baştan yazar. Yalnızca projeyi oluşturan yapabilir."""
    # Üye değilse 404 (find_project_for_user). Üye ama oluşturan değilse 403: projeyi
    # zaten görebildiği için varlığını gizlemenin anlamı yok.
    doc = await find_project_for_user(db, project_id, username)
    if doc["created_by"] != username:
        raise HTTPException(
            status.HTTP_403_FORBIDDEN,
            "Üyeleri yalnızca projeyi oluşturan değiştirebilir.",
        )

    # Aynı ad birden çok kez geldiyse bir kez tutulur; sıra korunur.
    # GEÇİCİ: Adların gerçek bir kullanıcıya ait olduğu kontrol edilmiyor; Keycloak gelince
    # yanlış yazılmış bir ad burada reddedilecek.
    users = []
    for name in body.allowed_users:
        if name not in users:
            users.append(name)

    # Oluşturan listeden çıkarılamaz: çıkarılsa projeye erişimini kaybeder ve projeyi
    # silebilecek ya da üyeleri değiştirebilecek kimse kalmaz.
    if doc["created_by"] not in users:
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_CONTENT,
            "Projeyi oluşturan üye listesinden çıkarılamaz.",
        )

    updated = await db.projects.find_one_and_update(
        {"_id": doc["_id"]},
        {"$set": {"allowed_users": users, "updated_at": datetime.now(timezone.utc)}},
        return_document=ReturnDocument.AFTER,
    )
    return ProjectOut(id=str(updated["_id"]), **updated)


@router.delete("/{project_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_project(
    project_id: str,
    username: str = Depends(get_current_username),
    db: AsyncDatabase = Depends(get_db),
) -> None:
    """Projeyi kalıcı olarak siler. Yalnızca projeyi oluşturan yapabilir."""
    # Üye değilse 404 (find_project_for_user). Üye ama oluşturan değilse 403.
    doc = await find_project_for_user(db, project_id, username)
    if doc["created_by"] != username:
        raise HTTPException(
            status.HTTP_403_FORBIDDEN,
            "Projeyi yalnızca oluşturan silebilir.",
        )

    await db.projects.delete_one({"_id": doc["_id"]})

    # Projeye bağlı bildirimler de silinir. Önce proje silindiği için bu adım yarıda kalsa bile
    # geride kalan bildirimlere kimse ulaşamaz (erişim proje üzerinden).
    await db.notifications.delete_many({"project_id": doc["_id"]})

    # GEÇİCİ: Projeye bağlı diğer kayıtlar (processes, project_modules) ve klonlanan proje
    # klasörü oluştukça burada onlar da silinecek.


@router.patch("/{project_id}/modules/{module_id}")
async def set_module_enabled(
    project_id: str,
    module_id: ModuleId,
    body: ModuleToggle,
    username: str = Depends(get_current_username),
    db: AsyncDatabase = Depends(get_db),
) -> ProjectOut:
    """Bir modülü açar ya da kapatır. Projedeki herkes yapabilir."""
    # module_id 7 modülden biri değilse FastAPI buraya gelmeden 422 döner (ModuleId bir Literal).
    doc = await find_project_for_user(db, project_id, username)

    # Nokta gösterimi ("modules.designer.enabled") yalnızca o alanı değiştirir; modules'taki
    # diğer modüller olduğu gibi kalır. module_id yukarıda doğrulandığı için alan adına
    # kullanıcıdan rastgele bir metin giremez.
    updated = await db.projects.find_one_and_update(
        {"_id": doc["_id"]},
        {
            "$set": {
                f"modules.{module_id}.enabled": body.enabled,
                "updated_at": datetime.now(timezone.utc),
            }
        },
        return_document=ReturnDocument.AFTER,
    )
    return ProjectOut(id=str(updated["_id"]), **updated)


@router.put("/{project_id}/tfs")
async def set_tfs(
    project_id: str,
    body: TfsSettings,
    username: str = Depends(get_current_username),
    db: AsyncDatabase = Depends(get_db),
) -> ProjectOut:
    """TFS ayarlarını kaydeder ve bağlantıyı test eder. Projedeki herkes yapabilir."""
    # Önce erişim kontrolü: üye olmayan biri sunucuya TFS isteği attıramasın.
    doc = await find_project_for_user(db, project_id, username)

    try:
        org_url, tfs_project = parse_project_url(body.url)
    except InvalidProjectUrl as e:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, str(e))

    # En fazla TIMEOUT_SECONDS (tfs.py) kadar sürer. Test başarısız olsa da ayarlar kaydedilir:
    # status "err" zaten "yapılandırılmış ama bağlantı hatalı" demek.
    tfs_status = await check_connection(org_url, tfs_project, body.pat)
    now = datetime.now(timezone.utc)

    updated = await db.projects.find_one_and_update(
        {"_id": doc["_id"]},
        {
            "$set": {
                "tfs": {
                    "status": tfs_status,
                    "url": body.url,
                    # Adresten çıkan proje adı; MCP'de AZURE_DEVOPS_DEFAULT_PROJECT olarak kullanılacak.
                    "title": tfs_project,
                    # GEÇİCİ: pat şifrelenmeden saklanıyor, şifrelenecek.
                    "pat": body.pat,
                    "checked_at": now,
                },
                "updated_at": now,
            }
        },
        return_document=ReturnDocument.AFTER,
    )
    # ProjectOut'ta tfs için yalnızca status var; pat cevaba giremez.
    return ProjectOut(id=str(updated["_id"]), **updated)


@router.post("", status_code=status.HTTP_201_CREATED)
async def create_project(
    body: ProjectCreate,
    username: str = Depends(get_current_username),
    db: AsyncDatabase = Depends(get_db),
) -> ProjectOut:
    """Anket sonucuyla yeni bir proje oluşturur. İsteği gönderen kullanıcı projeye eklenir."""
    now = datetime.now(timezone.utc)

    # Anket seçimi → modülün açık/kapalı durumu.
    # GEÇİCİ: "ai" şimdilik "yes" sayılıyor. AI backend'i gelince "ai" seçilen
    # modüller için kararı burada AI verecek.
    modules = {
        name: {"enabled": choice != "no"}
        for name, choice in body.modules.model_dump().items()
    }

    project = {
        "title": body.title,
        "git_repo_name": body.git_repo_name,
        "git_url": body.git_url,
        "allowed_users": [username],
        "modules": modules,
        # Entegrasyonlar proje oluşturulurken alınmaz; ayarları sonra ayrı bir endpoint girecek.
        # GEÇİCİ: pat ve password şifrelenmeden saklanıyor, şifrelenecek.
        "tfs": {
            "status": "off",
            "url": None,
            "title": None,
            "pat": None,
            "checked_at": None,
        },
        "codebeamer": {
            "status": "off",
            "username": None,
            "password": None,
            "project_id": None,
            "tracker_id": None,
            "checked_at": None,
        },
        "created_at": now,
        "created_by": username,
        "updated_at": now,
    }

    result = await db.projects.insert_one(project)

    # _id dışarıya string "id" olarak verilir. ProjectOut tanımadığı alanları
    # (_id, pat, password...) yok sayar; gizli alanlar cevaba giremez.
    return ProjectOut(id=str(result.inserted_id), **project)
