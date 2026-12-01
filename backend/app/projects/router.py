"""
Proje endpoint'leri.

DB'deki dokümanın yapısı: backend/docs/db-design.md
"""

import shutil
from datetime import datetime, timezone

from bson import ObjectId
from fastapi import APIRouter, Depends, HTTPException, status
from pymongo import ReturnDocument
from pymongo.asynchronous.database import AsyncDatabase

from app.config import settings
from app.db import get_db
from app.fake_auth.dependencies import get_current_username
from app.notifications.service import count_unread_by_module
from app.projects.codebeamer import check_connection as check_codebeamer_connection
from app.projects.schemas import (
    AllowedUsersUpdate,
    CodebeamerSettings,
    CodebeamerTrackers,
    ModuleId,
    ModuleToggle,
    NightModeUpdate,
    ProjectCreate,
    ProjectListItem,
    ProjectOut,
    ProjectUpdate,
    TfsSettings,
)
from app.projects.tfs import (
    InvalidProjectUrl,
    check_connection,
    parse_project_url,
    project_url_from_git_url,
)
from app.suggestions.codebeamer import CodebeamerError, CodebeamerNotFound, check_trackers
from app.workspace.git import GitError, clone_repo
from app.workspace.graphify import build_graph
from app.workspace.paths import project_dir, repo_dir
from app.workspace.sync import sync_workspace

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

    # Projeye bağlı bildirimler, görevler ve ajan önerileri de silinir. Önce proje silindiği için
    # bu adımlar yarıda kalsa bile geride kalan kayıtlara kimse ulaşamaz (erişim proje üzerinden).
    await db.notifications.delete_many({"project_id": doc["_id"]})
    await db.processes.delete_many({"project_id": doc["_id"]})
    await db.suggestions.delete_many({"project_id": doc["_id"]})

    # GEÇİCİ: Projeye bağlı diğer kayıtlar (project_modules) ve klonlanan proje klasörü
    # oluştukça burada onlar da silinecek.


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
    # Açılan modülün skill'i proje klasörüne eklenir, kapanan modülünki silinir.
    await sync_workspace(db, updated)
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
    # Proje klasöründeki MCP ayarı (azure-devops) yeni adres ve PAT'le yeniden yazılır.
    await sync_workspace(db, updated)
    # ProjectOut'ta tfs için yalnızca status var; pat cevaba giremez.
    return ProjectOut(id=str(updated["_id"]), **updated)


@router.put("/{project_id}/codebeamer")
async def set_codebeamer(
    project_id: str,
    body: CodebeamerSettings,
    username: str = Depends(get_current_username),
    db: AsyncDatabase = Depends(get_db),
) -> ProjectOut:
    """
    Codebeamer kullanıcı adını ve şifresini kaydeder ve bağlantıyı test eder. Projedeki herkes
    yapabilir. Sunucu adresi .env'deki CODEBEAMER_URL'dir; bütün projeler onu kullanır.
    """
    # Önce erişim kontrolü: üye olmayan biri sunucuya Codebeamer isteği attıramasın.
    doc = await find_project_for_user(db, project_id, username)

    # En fazla TIMEOUT_SECONDS (codebeamer.py) kadar sürer. Test başarısız olsa da bilgiler
    # kaydedilir; status "err" "yapılandırılmış ama bağlantı hatalı" demek (TFS'teki gibi).
    cb_status = await check_codebeamer_connection(
        settings.codebeamer_url, body.username, body.password
    )
    now = datetime.now(timezone.utc)

    # Yalnızca bu alanlar değişir. codebeamer nesnesinin diğer alanları (proje ve tracker
    # seçimi) kendi endpoint'inden gelir; nesneyi baştan yazmak onları silerdi.
    updated = await db.projects.find_one_and_update(
        {"_id": doc["_id"]},
        {
            "$set": {
                "codebeamer.status": cb_status,
                "codebeamer.username": body.username,
                # GEÇİCİ: password şifrelenmeden saklanıyor, şifrelenecek.
                "codebeamer.password": body.password,
                "codebeamer.checked_at": now,
                "updated_at": now,
            }
        },
        return_document=ReturnDocument.AFTER,
    )
    # Proje klasöründeki MCP ayarına codebeamer sunucusu eklenir (ya da güncellenir).
    await sync_workspace(db, updated)
    # ProjectOut'ta codebeamer için yalnızca status var; şifre cevaba giremez.
    return ProjectOut(id=str(updated["_id"]), **updated)


async def tfs_from_git_url(git_url: str, pat: str, now: datetime) -> dict:
    """
    Proje oluşturulurken TFS ayarını repo adresinden ve PAT'ten kurar.

    Repo adresi ".../<proje>/_git/<repo>" ise proje adresi ondan türetilir ve bağlantı test edilir
    (PUT .../tfs ile aynı alanlar). Değilse (TFS dışı bir git sunucusu) TFS "off" kalır. PAT her
    iki durumda da saklanır: repoya erişim (klon, ileride fetch) onunla yapılır.
    """
    try:
        project_url = project_url_from_git_url(git_url)
    except InvalidProjectUrl:
        return {"status": "off", "url": None, "title": None, "pat": pat, "checked_at": None}

    org_url, tfs_project = parse_project_url(project_url)
    return {
        "status": await check_connection(org_url, tfs_project, pat),
        "url": project_url,
        "title": tfs_project,
        # GEÇİCİ: pat şifrelenmeden saklanıyor, şifrelenecek.
        "pat": pat,
        "checked_at": now,
    }


@router.post("", status_code=status.HTTP_201_CREATED)
async def create_project(
    body: ProjectCreate,
    username: str = Depends(get_current_username),
    db: AsyncDatabase = Depends(get_db),
) -> ProjectOut:
    """
    Anket sonucuyla yeni bir proje oluşturur. İsteği gönderen kullanıcı projeye eklenir.

    Repo, projenin klasörüne klonlanır ve istek klon bitene kadar bekler. Klon başarısızsa
    proje kaydedilmez ve 422 döner. Klasör yapısı: backend/docs/workspace.md
    """
    now = datetime.now(timezone.utc)

    # Anket seçimi → modülün açık/kapalı durumu.
    # GEÇİCİ: "ai" şimdilik "yes" sayılıyor. AI backend'i gelince "ai" seçilen
    # modüller için kararı burada AI verecek.
    modules = {
        name: {"enabled": choice != "no"}
        for name, choice in body.modules.model_dump().items()
    }

    # Klasör adı projenin _id'si olduğu için _id DB'ye yazmadan önce üretilir.
    project_id = ObjectId()

    project = {
        "_id": project_id,
        "title": body.title,
        "git_repo_name": body.git_repo_name,
        "git_url": body.git_url,
        "allowed_users": [username],
        "modules": modules,
        # TFS repo adresinden ve PAT'ten kurulur (bkz. tfs_from_git_url).
        "tfs": await tfs_from_git_url(body.git_url, body.pat, now),
        # Codebeamer oluşturulurken alınmaz; PUT .../codebeamer ile girilir.
        # GEÇİCİ: password şifrelenmeden saklanıyor, şifrelenecek.
        "codebeamer": {
            "status": "off",
            "username": None,
            "password": None,
            "project_id": None,
            # Önerilerin okunacağı tracker'lar; PUT .../codebeamer/trackers ile girilir.
            "tracker_ids": [],
            "checked_at": None,
        },
        "created_at": now,
        "created_by": username,
        "updated_at": now,
    }

    # Önce klasör, sonra DB: klon başarısızsa ortada kayıt kalmaz. Sonraki adımlardan biri
    # başarısız olursa da klasör silinir; böylece kaydı olmayan bir klasör de kalmaz.
    try:
        await clone_repo(body.git_url, body.pat, repo_dir(str(project_id)))
    except GitError as e:
        shutil.rmtree(project_dir(str(project_id)), ignore_errors=True)
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, f"Repo klonlanamadı: {e}")

    try:
        # Kod grafiği (graphify). Hata fırlatmaz; graphify yoksa yalnızca uyarı loglanır.
        await build_graph(repo_dir(str(project_id)))
        # MCP ayarı ve modül skill'leri (claude/ klasörü).
        await sync_workspace(db, project)
        await db.projects.insert_one(project)
    except Exception:
        shutil.rmtree(project_dir(str(project_id)), ignore_errors=True)
        raise

    # _id dışarıya string "id" olarak verilir. ProjectOut tanımadığı alanları
    # (_id, pat, password...) yok sayar; gizli alanlar cevaba giremez.
    return ProjectOut(id=str(project_id), **project)


@router.put("/{project_id}/night_mode")
async def set_night_mode(
    project_id: str,
    body: NightModeUpdate,
    username: str = Depends(get_current_username),
    db: AsyncDatabase = Depends(get_db),
) -> ProjectOut:
    """Otonom gece modunu açar ya da kapatır (Görevlendir'deki kart). Projedeki herkes yapabilir."""
    doc = await find_project_for_user(db, project_id, username)

    # GEÇİCİ: Ayar yalnızca saklanıyor. Kapalıyken görevlerin ne olacağı (hemen mi çalışır,
    # bekler mi) görev çalıştırıcısı yazılırken kararlaştırılacak.
    updated = await db.projects.find_one_and_update(
        {"_id": doc["_id"]},
        {"$set": {"night_mode": {"enabled": body.enabled}, "updated_at": datetime.now(timezone.utc)}},
        return_document=ReturnDocument.AFTER,
    )
    return ProjectOut(id=str(updated["_id"]), **updated)


@router.put("/{project_id}/codebeamer/trackers")
async def set_codebeamer_trackers(
    project_id: str,
    body: CodebeamerTrackers,
    username: str = Depends(get_current_username),
    db: AsyncDatabase = Depends(get_db),
) -> ProjectOut:
    """
    Görevlendir'deki codeBeamer önerilerinin okunacağı codeBeamer projesini ve tracker'larını
    kaydeder. Projedeki herkes yapabilir. Önce kullanıcı adı ve şifre girilmiş olmalı
    (PUT .../codebeamer); proje ve tracker'ların varlığı o bilgilerle codeBeamer'da kontrol edilir.
    """
    doc = await find_project_for_user(db, project_id, username)

    codebeamer = doc["codebeamer"]
    if not codebeamer.get("username") or not codebeamer.get("password"):
        raise HTTPException(
            status.HTTP_409_CONFLICT,
            "Önce codeBeamer kullanıcı adı ve şifresi girilmeli (PUT .../codebeamer).",
        )

    try:
        await check_trackers(
            settings.codebeamer_url,
            codebeamer["username"],
            codebeamer["password"],
            body.project_id,
            body.tracker_ids,
        )
    except CodebeamerNotFound as e:
        # Yanlış proje ya da tracker numarası: isteğin hatası.
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, str(e))
    except CodebeamerError as e:
        # codeBeamer'a ulaşılamadı: isteğin değil, karşı sunucunun sorunu (502 Bad Gateway).
        raise HTTPException(status.HTTP_502_BAD_GATEWAY, str(e))

    # Yalnızca bu iki alan değişir; kullanıcı adı, şifre ve bağlantı durumu PUT .../codebeamer'ındır.
    # tracker_id: eski tek tracker'lı şemadan kalan alan, silinir.
    updated = await db.projects.find_one_and_update(
        {"_id": doc["_id"]},
        {
            "$set": {
                "codebeamer.project_id": body.project_id,
                "codebeamer.tracker_ids": body.tracker_ids,
                "updated_at": datetime.now(timezone.utc),
            },
            "$unset": {"codebeamer.tracker_id": ""},
        },
        return_document=ReturnDocument.AFTER,
    )
    return ProjectOut(id=str(updated["_id"]), **updated)
