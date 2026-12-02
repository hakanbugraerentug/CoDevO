# CoDevO — Veritabanı Tasarımı

MongoDB üzerindeki collection'ların yapısı ve bu yapının arkasındaki kararlar.
Bağlantı ayarları `backend/.env`'den gelir (veritabanı: `MONGO_DB_NAME`, şu an `codevo`).

Durum: `projects`, `project_modules`, `notifications` ve `processes` kararlaştırıldı.

---

## Genel kurallar

- **Kimlik:** Her doküman MongoDB'nin verdiği `_id` (ObjectId) ile tanımlanır. Ayrı bir
  `project_id` gibi alan tutulmaz. API dışarıya bunu `id` (string) olarak verir.
- **Alan adları:** `snake_case` (ör. `git_repo_name`). Tire kullanılmaz.
- **Modül id'leri:** İngilizce (aşağıdaki listeye bakın).
- **Zamanlar:** `datetime` olarak saklanır; MongoDB tarihleri UTC tutar. Backend'in istemcisi
  `tz_aware=True` ile çalışır: okunan tarihler UTC işaretli gelir ve API'deki tarihler `Z` ile
  biter. "12 dk önce" gibi metinler frontend'de hesaplanır, DB'de saklanmaz.
- **İndeksler:** Uygulama açılırken `create_indexes()` (`backend/app/db.py`) tarafından
  oluşturulur. Yeni bir indeks hem bu dokümana hem o fonksiyona eklenir.
- **Büyüyen listeler projenin içine konmaz:** Sayısı sınırsız artabilecek kayıtlar
  (bildirimler, süreçler) ayrı collection'da durur ve projeye `project_id` ile bağlanır.

---

## Modüller

Bir projede açılıp kapatılabilen 7 modül vardır:

| Modül id | Frontend'deki karşılığı (şu an) | Açıklama |
|---|---|---|
| `designer` | `dizayn` | Dizayn |
| `documenter` | `dokumanlar` | Proje dokümanları |
| `structurer` | `mimari` | Mimari / kod yazım kuralları |
| `tester` | `testler` | Testler |
| `deployer` | `canliya-alma` | Canlıya alma |
| `security_reviewer` | `guvenlik` | Güvenlik |
| `analyzer` | `analiz` | Analiz |

**Görevlendir** ve **Bitmiş Görevler** modül değildir: hiçbir modül açık olmasa da her
projede bulunurlar. Bu yüzden `modules` içinde yer almazlar; verileri `processes`
collection'ından gelir (aktif ve biten süreçler). Bildirimlerde bu iki ekranın kendi
`module_id` değerleri vardır: `tasks` ve `finished_tasks` (bkz. `notifications`).

> Not: Frontend'deki `ModuleId` (`frontend/src/pages/home/modules.ts`) şu an Türkçe ve
> Görevlendir / Bitmiş Görevler'i de içeriyor. Frontend backend'e bağlanırken ayrı bir
> görevde bu tabloya göre güncellenecek.

---

## `projects`

Bir doküman = bir proje. Proje listesi ve proje anasayfası için gereken her şey burada,
küçük tutulur. Modüllerin kendi verileri burada **değil**, `project_modules`'tadır.

### Alanlar

| Alan | Tip | Açıklama |
|---|---|---|
| `_id` | ObjectId | Projenin kimliği. |
| `title` | str | Proje adı. Örn. "Proje Alfa". Benzersiz değildir. Kartta gösterilen baş harfler bundan türetilir, saklanmaz. |
| `git_repo_name` | str | Örn. "proje-alfa". |
| `git_url` | str | Repo adresi. |
| `allowed_users` | list[str] | Projeye erişebilen kullanıcı adları. Oluşturulurken yalnızca oluşturan kullanıcıyı içerir. Oluşturan her zaman listededir. |
| `modules` | object | Her modül id'si için `{ enabled: bool }`. 7 modülün hepsi her zaman bulunur. Oluşturulurken anketten türetilir. |
| `tfs` | object | TFS entegrasyonu (aşağıda). |
| `codebeamer` | object | Codebeamer entegrasyonu (aşağıda). |
| `night_mode` | object | Otonom gece modu: `{ enabled: bool }`. İlk ayarlanana kadar dokümanda yoktur; yoksa açık sayılır (bkz. "Otonom gece modu nasıl ayarlanır"). |
| `created_at` | datetime | Proje oluşturulma zamanı. |
| `created_by` | str | Projeyi oluşturan kullanıcı adı (isteğin `Authorization` başlığından). |
| `updated_at` | datetime | Proje bilgisinin son değiştiği zaman. |

### Entegrasyonlar: `tfs` ve `codebeamer`

Her iki entegrasyonda da bağlantı durumu üç değerli bir `status` alanıyla tutulur
(frontend'deki `IntegrationStatus` ile aynı):

| `status` | Anlamı |
|---|---|
| `ok` | Bağlı, son kontrol başarılı |
| `off` | Yapılandırılmamış / bağlı değil |
| `err` | Yapılandırılmış ama bağlantı hatalı |

`checked_at`, bağlantının en son kontrol edildiği zamandır; hiç kontrol edilmediyse `null`.

TFS, proje oluşturulurken anketteki repo adresinden ve PAT'ten kurulur (bkz. "Proje nasıl
oluşturulur"); sonradan `PUT /api/projects/{id}/tfs` ile değiştirilebilir. Codebeamer `status: "off"`
ile başlar; kullanıcı adı ve şifre `PUT /api/projects/{id}/codebeamer` ile girilir. Codebeamer
sunucusunun adresi projede tutulmaz: bütün projeler `.env`'deki `CODEBEAMER_URL`'yi kullanır.

Bu iki entegrasyonun bilgileri, projenin Claude'u için MCP ayarına da yazılır
(`<proje klasörü>/claude/mcp.json`, bkz. `backend/docs/workspace.md`).

`tfs` alanlarının anlamı:
- `url`: TFS / Azure DevOps **proje** adresi, ör. `https://dev.azure.com/herentug0208/MyChess` ya da
  `https://tfs02.aselsan.com.tr/tfs/<koleksiyon>/<proje>`. Repo adresi değildir; repo adresi `git_url`'dedir.
- `title`: Proje adı (`MyChess`). Kullanıcıdan alınmaz, `url`'in son parçasından çıkarılır. MCP
  ayarında `AZURE_DEVOPS_DEFAULT_PROJECT` olarak kullanılır.
- `pat`: Personal Access Token. Repoya erişim (klon) de bununla yapılır. Repo adresi TFS biçiminde
  değilse `url` ve `title` `null`, `status` `off` kalır ama `pat` yine saklanır.

| `tfs` alanı | Tip | | `codebeamer` alanı | Tip |
|---|---|---|---|---|
| `status` | "ok" \| "off" \| "err" | | `status` | "ok" \| "off" \| "err" |
| `url` | str \| null | | `username` | str \| null |
| `title` | str \| null | | `password` | str \| null |
| `pat` | str \| null | | `project_id` | int \| null |
| `checked_at` | datetime \| null | | `tracker_ids` | list[int] |
| | | | `checked_at` | datetime \| null |

`codebeamer.project_id` ve `tracker_ids`: Görevlendir'deki codeBeamer önerilerinin okunacağı
codeBeamer projesi ve tracker'ları (ör. SGÖ, STT, YGÖ). Oluşturulurken `null` / `[]`; `PUT
/api/projects/{id}/codebeamer/trackers` ile girilir. Eski projelerde tek tracker'lı şemadan kalan
`tracker_id` alanı olabilir; okunmaz, tracker'lar ilk kez girilince silinir.

**Kimlik bilgileri (GEÇİCİ):** `tfs.pat` ve `codebeamer.password` şimdilik **şifrelenmeden**
saklanır. Buna karşılık:
- API cevaplarında bu alanlar **hiç döndürülmez**; dışarıya yalnızca `status` gösterilir.
- Kodda "GEÇİCİ: şifrelenecek" notuyla işaretlenir.

### Proje nasıl oluşturulur

Endpoint: `POST /api/projects` (`backend/app/projects/router.py`).

Kullanıcı önce bir anket doldurur: her modül için **Evet / Hayır / AI karar versin**
seçeneklerinden birini işaretler. İstek gövdesi:

```json
{
  "title": "Proje Alfa",
  "git_repo_name": "proje-alfa",
  "git_url": "https://tfs02.aselsan.com.tr/tfs/Koleksiyon/Proje/_git/proje-alfa",
  "pat": "...",
  "modules": {
    "designer": "yes", "documenter": "no", "structurer": "ai", "tester": "yes",
    "deployer": "no", "security_reviewer": "ai", "analyzer": "yes"
  }
}
```

`pat` zorunludur: repo bununla klonlanır. İstek klon bitene kadar bekler (en fazla 5 dk):

1. TFS ayarı repo adresinden türetilir: `.../<proje>/_git/<repo>` → proje adresi `.../<proje>`
   (`project_url_from_git_url()`, `backend/app/projects/tfs.py`). Bağlantı `PUT .../tfs`'teki gibi
   test edilir; `tfs` nesnesi `status`, `url`, `title`, `pat`, `checked_at` ile dolar. Adres bu
   biçimde değilse TFS `off` kalır, `pat` yine saklanır.
2. Repo `<WORKSPACES_DIR>/<proje_id>/repo`'ya klonlanır. `_id` bunun için DB'ye yazmadan önce
   üretilir. Klon başarısızsa (yanlış PAT, ulaşılamayan adres, zaman aşımı) proje **kaydedilmez**,
   klasör silinir ve **422** döner: `"Repo klonlanamadı: <sebep>"`.
3. Kod grafiği üretilir (graphify) ve projenin Claude ayarları (`claude/mcp.json`, modül skill'leri)
   yazılır. Ayrıntılar: `backend/docs/workspace.md`.
4. Proje DB'ye yazılır. 2'den sonraki bir adım başarısız olursa da klasör silinir.

7 modülün hepsi zorunludur. Seçim `enabled`'a şöyle çevrilir; seçimin kendisi DB'de saklanmaz:

| Seçim | `enabled` |
|---|---|
| `yes` | `true` |
| `no` | `false` |
| `ai` | `true` — **GEÇİCİ.** AI backend'i gelince bu modüller için kararı AI verecek. |

Gövdede olmayan alanları sunucu doldurur:

| Alan | Değer |
|---|---|
| `allowed_users` | `[çağıran]` |
| `created_by` | çağıran |
| `tfs` | repo adresinden ve `pat`'ten (yukarıda 1. adım) |
| `codebeamer` | `status: "off"`, diğer alanlar boş |
| `created_at`, `updated_at` | oluşturma anı (UTC) |

"Çağıran", isteğin `Authorization: Bearer <kullanıcı_adı>` başlığından okunur
(`backend/app/fake_auth/dependencies.py`). **GEÇİCİ:** Keycloak'a geçince bu başlıkta JWT
gelecek. Gövdeye `allowed_users` ya da `created_by` konsa bile yok sayılır.

### Projeler nasıl listelenir

Endpoint: `GET /api/projects` (`backend/app/projects/router.py`).

- Çağıranın `allowed_users` içinde geçtiği projeleri döner: `find({ allowed_users: <çağıran> })`.
  Bu sorgu `allowed_users` indeksini kullanır.
- Sıralama: `updated_at`'e göre azalan; en son güncellenen proje en üstte.
- Sayfalama yok; bütün liste tek seferde döner.
- Cevaptaki her proje `ProjectListItem` biçimindedir: `ProjectOut` + `unread_notifications`
  (çağıranın okunmamış bildirim sayıları; bkz. `notifications` → "Okunmamış sayılar nasıl
  hesaplanır"). `pat` ve `password` yer almaz, entegrasyonlar için yalnızca `status` döner.

### Tek proje nasıl okunur

Endpoint: `GET /api/projects/{id}` (`backend/app/projects/router.py`).

- `find_one({ _id: <id>, allowed_users: <çağıran> })` ile okunur; erişim kontrolü sorgunun içindedir.
- Id biçimi bozuksa, proje yoksa ya da çağıran üye değilse aynı cevap döner: **404**.
  Böylece üye olmayan biri bir projenin var olup olmadığını öğrenemez.
- Cevap `ProjectOut` biçimindedir (`pat` ve `password` yok).
- Bu kontrol `find_project_for_user()` fonksiyonundadır. Projeye dokunan sonraki bütün
  endpoint'ler (güncelleme, silme, modül, TFS) önce bunu çağırır.

### Proje bilgisi nasıl güncellenir

Endpoint: `PATCH /api/projects/{id}` (`backend/app/projects/router.py`).

- Projedeki herkes yapabilir (erişim kontrolü: `find_project_for_user()`).
- Değişebilen alanlar: `title`, `git_repo_name`, `git_url`. Yalnızca gönderilenler değişir;
  `null` gönderilen alan "gönderilmedi" sayılır. Değişecek hiç alan yoksa **422**.
- Diğer alanlar (`allowed_users`, `created_by`, `modules`, ...) gövdede olsa bile yok sayılır.
  Üyelerin, modüllerin ve TFS'in kendi endpoint'leri vardır.
- `updated_at` her güncellemede yenilenir. Cevap, projenin güncellenmiş hali (`ProjectOut`).

```json
{ "title": "Proje Alfa v2" }
```

### Üyeler nasıl değiştirilir

Endpoint: `PUT /api/projects/{id}/allowed_users` (`backend/app/projects/router.py`).

- Yalnızca projeyi oluşturan (`created_by`) yapabilir. Diğer üyeler **403**, üye olmayanlar
  **404** alır.
- Gövde listenin tamamıdır; gönderilen liste eskisinin yerine geçer (bu yüzden `PUT`).
- Aynı ad birden çok kez gelirse bir kez tutulur. Boş ad **422**.
- Oluşturan listeden çıkarılamaz (**422**): çıkarılsa projeye erişimini kaybeder ve projeyi
  silebilecek ya da üyeleri değiştirebilecek kimse kalmaz.
- **GEÇİCİ:** Adların gerçek bir kullanıcıya ait olduğu kontrol edilmez (Keycloak bekleniyor).
- `updated_at` yenilenir. Cevap, projenin güncellenmiş hali (`ProjectOut`).

```json
{ "allowed_users": ["hakan", "ayse"] }
```

### Proje nasıl silinir

Endpoint: `DELETE /api/projects/{id}` (`backend/app/projects/router.py`).

- Yalnızca projeyi oluşturan (`created_by`) yapabilir. Diğer üyeler **403**, üye olmayanlar
  **404** alır.
- Silme kalıcıdır (`delete_one`); geri alınamaz. Başarılıysa **204**, cevap gövdesi yok.
- Projenin bildirimleri ve görevleri de silinir (`notifications` / `processes`
  `.delete_many({ project_id })`). Önce proje silinir; bu adımlar yarıda kalsa bile geride
  kalanlara kimse ulaşamaz, çünkü erişim proje üzerinden.
- **GEÇİCİ:** Projeye bağlı diğer kayıtlar (`project_modules`) ve klonlanan proje klasörü
  oluştukça onların da silinmesi gerekecek.

### Modül nasıl açılır / kapatılır

Endpoint: `PATCH /api/projects/{id}/modules/{module_id}` (`backend/app/projects/router.py`).

- Projedeki herkes yapabilir.
- `module_id` 7 modülden biri olmalı (bkz. "Modüller"); değilse **422**.
- Yalnızca `modules.<module_id>.enabled` ve `updated_at` değişir; diğer modüller olduğu gibi kalır.
- Proje klasöründeki modül skill'leri yeniden yazılır: açılan modülün skill'i eklenir, kapananınki
  silinir (bkz. `backend/docs/workspace.md`).
- Cevap, projenin güncellenmiş hali (`ProjectOut`).

```json
{ "enabled": false }
```

### Otonom gece modu nasıl ayarlanır

Endpoint: `PUT /api/projects/{id}/night_mode` (`backend/app/projects/router.py`).
Görevlendir'deki "Otonom gece modu" kartı.

- Projedeki herkes yapabilir.
- `night_mode` nesnesi yazılır ve `updated_at` yenilenir. Cevap, projenin güncellenmiş hali
  (`ProjectOut`); `night_mode` her projede döner.
- Alan proje oluşturulurken yazılmaz. Dokümanda yoksa API onu **açık** (`enabled: true`) döner;
  tasarımda da açık başlar.
- **GEÇİCİ:** Ayar yalnızca saklanıyor. Gece çalıştırıcısı onu kullanmıyor: kuyruğa eklenen görev,
  mod kapalı da olsa saati gelince çalışır. "Görev verilmese de en uygun görevi seçme" (ör. TFS'te
  codevo'ya atanmış iş kalemleri) yazılmadı.

```json
{ "enabled": false }
```

### TFS nasıl ayarlanır

Endpoint: `PUT /api/projects/{id}/tfs` (`backend/app/projects/router.py`).
Adres ayrıştırma ve bağlantı testi: `backend/app/projects/tfs.py`.

- Projedeki herkes yapabilir. Gövde: proje adresi ve PAT.
- Adres `parse_project_url()` ile "kurum adresi + proje adı" olarak ayrıştırılır. Ayrıştırılamazsa
  (`http(s)` değil, proje adı yok, `_git` / `_boards` gibi bir alt sayfa adresi) **422**.
- Bağlantı `check_connection()` ile test edilir: `GET {kurum}/_apis/projects/{proje}`, PAT Basic
  auth'ta şifre olarak gider. Yalnızca "200 ve JSON" cevabı `ok` sayılır; yanlış PAT (302 / 401),
  olmayan proje (404), zaman aşımı (10 sn) ya da ağ hatası `err` olur.
- Test başarısız olsa da ayarlar kaydedilir ve `status: "err"` olur.
- `tfs` nesnesinin tamamı yeniden yazılır: `status`, `url`, `title` (adresten), `pat`, `checked_at`
  (test anı). `updated_at` yenilenir.
- Proje klasöründeki MCP ayarı (`claude/mcp.json`, azure-devops) yeni adres ve PAT'le yeniden yazılır.
- Cevap `ProjectOut`; `tfs` için yalnızca `status` döner, PAT dönmez.

```json
{ "url": "https://dev.azure.com/herentug0208/MyChess", "pat": "..." }
```

### Codebeamer nasıl ayarlanır

Endpoint: `PUT /api/projects/{id}/codebeamer` (`backend/app/projects/router.py`).
Bağlantı testi: `backend/app/projects/codebeamer.py`.

- Projedeki herkes yapabilir. Gövde: kullanıcı adı ve şifre. Sunucu adresi sorulmaz; `.env`'deki
  `CODEBEAMER_URL` kullanılır (ör. `https://codebeamer.sirket.com/cb/api`).
- Bağlantı `check_connection()` ile test edilir: `GET {CODEBEAMER_URL}/v3/projects`, kullanıcı adı ve
  şifre Basic auth ile gider (MCP'nin `list_projects` aracıyla aynı istek). Yalnızca "200 ve JSON"
  cevabı `ok` sayılır; yanlış şifre (401), zaman aşımı (10 sn) ya da ağ hatası `err` olur.
- Test başarısız olsa da bilgiler kaydedilir ve `status: "err"` olur (TFS'teki gibi).
- Yalnızca `codebeamer.status`, `username`, `password`, `checked_at` ve `updated_at` değişir
  (`$set` ile alan alan). `codebeamer` nesnesinin diğer alanları (Codebeamer projesi ve tracker
  seçimi) kendi endpoint'inden gelir; nesne baştan yazılsaydı onlar silinirdi.
- Proje klasöründeki MCP ayarına `codebeamer` sunucusu eklenir ya da güncellenir.
- Cevap `ProjectOut`; `codebeamer` için yalnızca `status` döner, şifre dönmez.

```json
{ "username": "hakan", "password": "..." }
```

### Codebeamer tracker'ları nasıl seçilir

Endpoint: `PUT /api/projects/{id}/codebeamer/trackers` (`backend/app/projects/router.py`).
Kontrol: `check_trackers()` (`backend/app/suggestions/codebeamer.py`).

- Projedeki herkes yapabilir. Gövde: codeBeamer proje numarası ve en az bir tracker numarası.
- Önce kullanıcı adı ve şifre girilmiş olmalı (`PUT .../codebeamer`); yoksa **409**.
- O bilgilerle codeBeamer'da kontrol edilir: `GET /v3/projects/{project_id}` (proje var mı) ve
  `GET /v3/projects/{project_id}/trackers` (tracker'lar bu projede mi). Proje yoksa ya da bir
  tracker o projede değilse **422** ve hangisi olduğu yazar. codeBeamer'a ulaşılamazsa **502**.
- Yalnızca `codebeamer.project_id`, `codebeamer.tracker_ids` ve `updated_at` değişir; eski
  `tracker_id` alanı silinir (`$unset`).
- Cevap `ProjectOut`. Arayüzde bu ayarın ekranı yok; şimdilik Swagger / curl ile.

```json
{ "project_id": 4, "tracker_ids": [201, 202, 203] }
```

### Örnek doküman

```js
{
  _id: ObjectId("..."),
  title: "Proje Alfa",
  git_repo_name: "proje-alfa",
  git_url: "https://tfs.../_git/proje-alfa",
  allowed_users: ["hakan", "ayse"],
  modules: {
    designer:          { enabled: true },
    documenter:        { enabled: false },
    structurer:        { enabled: true },
    tester:            { enabled: true },
    deployer:          { enabled: false },
    security_reviewer: { enabled: true },
    analyzer:          { enabled: true }
  },
  tfs: {
    status: "ok",
    url: "...",
    title: "...",
    pat: "...",
    checked_at: ISODate("...")
  },
  codebeamer: {
    status: "off",
    username: "...",
    password: "...",
    project_id: 4,
    tracker_ids: [201, 202, 203],
    checked_at: null
  },
  created_at: ISODate("..."),
  created_by: "hakan",
  updated_at: ISODate("...")
}
```

### İndeksler

- `allowed_users` — "bu kullanıcının projeleri" sorgusu için (`find({ allowed_users: "hakan" })`).
  Oluşturuldu: `create_indexes()` içinde.

---

## `project_modules`

Bir doküman = bir proje × bir modül. Modülün o projeye özel verisini tutar
(örneğin projeye özel bir `.md`).

| Alan | Tip | Açıklama |
|---|---|---|
| `_id` | ObjectId | |
| `project_id` | ObjectId | Ait olduğu proje (`projects._id`). |
| `module_id` | str | Modül id'si (ör. `designer`). |
| `md` | str | Modülün projeye özel markdown içeriği. *(Alanın adı açık soru, aşağıya bakın.)* |
| `updated_at` | datetime | Son değişiklik zamanı. |
| *(modüle özel alanlar)* | | Her modül kendi ek alanlarını taşıyabilir. |

- **Modüle özel alanlar:** Modüllerin özellikleri birbirinden farklı olabilir. MongoDB aynı
  collection'da farklı şekilli dokümanlara izin verir; hangi alanların geçerli olduğunu
  `module_id` alanı belirler.
- **Ne zaman oluşur:** Proje oluşturulurken yaratılmaz. Bir modüle o proje için ilk kez veri
  girildiğinde oluşur; o zamana kadar modül varsayılan değerlerle çalışır.
- **`enabled` burada değil:** Modülün açık/kapalı bilgisi `projects.modules` içindedir, çünkü
  proje listesi bunu her projede gösterir.

### İndeksler

- `(project_id, module_id)` **benzersiz** — her proje-modül ikilisinden en fazla bir doküman olur.

---

## `notifications`

Bir doküman = bir bildirim. Bildirimleri modüller oluşturur (ör. Güvenlik modülü yeni bir
bulgu bulduğunda). Proje listesi her modülün okunmamış bildirim sayısını buradan sayar.

### Alanlar

| Alan | Tip | Açıklama |
|---|---|---|
| `_id` | ObjectId | Bildirimin kimliği. |
| `project_id` | ObjectId | Ait olduğu proje (`projects._id`). |
| `module_id` | str | Bildirimin ait olduğu modül ya da ekran. Geçerli değerler aşağıda. |
| `title` | str | Kısa başlık. Boş olamaz. |
| `description` | str | Ayrıntı. Boş olamaz. |
| `read_by` | list[str] | Bildirimi okumuş kullanıcı adları. Oluşturulurken boştur (`[]`). |
| `created_at` | datetime | Oluşturulma zamanı. Sunucu doldurur. |

### `module_id` değerleri

| `module_id` | Frontend'deki kart |
|---|---|
| `designer`, `documenter`, `structurer`, `tester`, `deployer`, `security_reviewer`, `analyzer` | 7 modül (bkz. "Modüller") |
| `tasks` | Görevlendir |
| `finished_tasks` | Bitmiş Görevler |

Görevlendir ve Bitmiş Görevler modül değildir (`projects.modules` içinde yoklar) ama
bildirim alabilirler. `tasks` ve `finished_tasks` yalnızca bildirimlerde geçerlidir.

Modül projede kapalı olsa da bildirim oluşturulabilir ve sayılır (proje seçimi tasarımında
kapalı modüllerin bildirimleri de toplama dahil).

### Okundu durumu: `read_by`

Bir projede birden çok kullanıcı olabildiği için okundu bilgisi kişiye özeldir. Bir kullanıcı
için "okunmamış", `read_by` içinde adı geçmeyen bildirimdir:

```js
{ project_id: ..., read_by: { $ne: "hakan" } }   // $ne + dizi: "bu değeri içermiyor"
```

`read_by`'a ad yalnızca okundu işaretleme endpoint'leriyle eklenir (aşağıda).

### Bildirim nasıl oluşturulur

İki yol var; ikisi de aynı fonksiyonu kullanır:

- **Backend içinden:** Modül kodu `create_notification(db, project_id, module_id, title,
  description)` fonksiyonunu çağırır (`backend/app/notifications/service.py`). Bu fonksiyon
  erişim kontrolü yapmaz; çağıran backend'in kendisidir.
- **HTTP ile:** `POST /api/projects/{project_id}/notifications`
  (`backend/app/notifications/router.py`). Şimdilik test ve elle oluşturma için.

İstek gövdesi:

```json
{ "module_id": "security_reviewer", "title": "...", "description": "..." }
```

- `read_by` (`[]`) ve `created_at` sunucu doldurur; gövdeye konsa bile yok sayılır.
- Erişim kontrolü `find_project_for_user()` ile yapılır: proje yoksa, id geçersizse ya da
  çağıran projenin `allowed_users` listesinde değilse **404**. Böylece başka birinin projesinin
  var olup olmadığı belli olmaz.
- Bildirim oluşturmak projenin `updated_at`'ini değiştirmez.

### Bildirimler nasıl listelenir

Endpoint: `GET /api/projects/{project_id}/notifications` (`backend/app/notifications/router.py`).

- Projenin bildirimlerini döner; sıralama `created_at`'e göre azalan (en yeni en üstte).
- `?module_id=tester` verilirse yalnızca o modülün bildirimleri döner. Geçersiz değer **422**.
- Okunmuşlar da döner. Çağıranın okuyup okumadığı, cevaptaki `read_by`'da adının geçip
  geçmediğinden anlaşılır.
- Erişim kontrolü `find_project_for_user()` ile (üye değilse **404**).
- **GEÇİCİ:** Sayfalama yok; bütün liste tek seferde döner.

### Okundu nasıl işaretlenir

İki endpoint var (`backend/app/notifications/router.py`). İkisi de çağıranın adını `read_by`'a
`$addToSet` ile ekler: ad zaten varsa tekrar eklenmez, aynı istek iki kez gelse de liste
çoğalmaz. Diğer üyelerin okundu durumu değişmez. Başarılıysa **204**, cevap gövdesi yok.

| Endpoint | Ne yapar |
|---|---|
| `POST /api/projects/{project_id}/notifications/{notification_id}/read` | Tek bildirimi okundu yapar. Bildirim id'si bozuksa ya da bildirim bu projede değilse **404**. |
| `POST /api/projects/{project_id}/notifications/read` | Projenin bütün bildirimlerini okundu yapar. `?module_id=tester` verilirse yalnızca o modülünkileri. |

Tek bildirim sorgusunda `project_id` de bulunur: başka bir projenin bildirimi, üyesi olunan
bir projenin adresinden işaretlenemez.

### Okunmamış sayılar nasıl hesaplanır

`GET /api/projects` her proje için `unread_notifications` döner: her `module_id` için
çağıranın okumadığı bildirim sayısı. 9 değerin hepsi her zaman bulunur; bildirimi olmayanlar
`0`'dır.

Sayılar **yalnızca listede** döner (`ProjectListItem`, `backend/app/projects/schemas.py`).
Projeyi döndüren diğer endpoint'ler (tek proje, oluşturma, güncelleme, üyeler, modül, TFS)
`ProjectOut` döner; onlarda bu alan yoktur. Hesaplama `count_unread_by_module()`
fonksiyonundadır (`backend/app/notifications/service.py`).

```json
"unread_notifications": { "designer": 0, "documenter": 2, ..., "tasks": 0, "finished_tasks": 1 }
```

Bütün projelerin sayıları tek bir aggregation sorgusuyla hesaplanır; proje başına ayrı
sorgu atılmaz:

```js
db.notifications.aggregate([
  { $match: { project_id: { $in: [/* projelerin _id'leri */] }, read_by: { $ne: "hakan" } } },
  { $group: { _id: { project_id: "$project_id", module_id: "$module_id" }, count: { $sum: 1 } } }
])
```

### Örnek doküman

```js
{
  _id: ObjectId("..."),
  project_id: ObjectId("..."),
  module_id: "security_reviewer",
  title: "2 yeni güvenlik bulgusu",
  description: "...",
  read_by: ["ayse"],
  created_at: ISODate("...")
}
```

### İndeksler

- `project_id` — sayım sorgusundaki `project_id: { $in: [...] }`, listeleme ve okundu
  işaretleme sorguları için. `create_indexes()` içinde oluşturulur. Listelemedeki
  `created_at` sıralaması bellekte yapılır; bildirim sayısı çok artarsa
  `(project_id, created_at)` bileşik indeksi düşünülebilir.

---

## `processes`

Bir doküman = Görevlendir'den verilen bir görev. Görev, CoDevO'nun gece `claude -p` ile sırayla
yürüteceği alt görevlere (`sub_tasks`) bölünür. Görevlendir ve Bitmiş Görevler ekranları bu
collection'ı gösterir. Projenin içinde id dizisi olarak tutulmaz; her görev kendi `project_id`'sini
taşır.

### Alanlar

| Alan | Tip | Açıklama |
|---|---|---|
| `_id` | ObjectId | Görevin kimliği. |
| `project_id` | ObjectId | Ait olduğu proje (`projects._id`). |
| `description` | str | Kullanıcının yazdığı görev metni. Boş olamaz. |
| `split_now` | bool | "Hemen alt görevlere ayır" seçimi. `true`: görev eklenir eklenmez bölünür. `false`: gece, çalışmadan önce bölünür. |
| `status` | str | Görevin durumu (aşağıda). |
| `start_at` | datetime | Planlanan başlangıç (UTC). Kullanıcının seçtiği gece saatinden hesaplanır (aşağıda). |
| `sub_tasks` | list[object] | Alt görevler, yürütülecekleri sırayla. Bölünene kadar boştur (`[]`). |
| `source` | object \| null | Görev bir öneriden geldiyse kaynağı: `{ type, ref }`, ör. `{ type: "tfs", ref: "#4821" }`. `type`: `tfs`, `codebeamer` ya da `agents`. Elle yazıldıysa `null`. |
| `split_error` | str \| null | Hemen bölme başarısız olduysa nedeni. Bölme başarılıysa ya da hiç denenmediyse `null`. |
| `created_by` | str | Görevi ekleyen kullanıcı adı. |
| `created_at` | datetime | Eklenme zamanı. |
| `updated_at` | datetime | Son değişiklik zamanı. |
| `branch` | str \| null | Gece çalıştırıcısının açtığı dal, ör. `codevo/20261202-0100-tfs-4821`. Görev çalışmaya başlamadan yoktur. |
| `base_branch` | str \| null | Dalın açıldığı uzak dal (uzak deponun varsayılan dalı), ör. `master`. |
| `base_commit` | str \| null | Dal açıldığı andaki commit'in hash'i. |
| `started_at` | datetime \| null | Görevin çalışmaya başladığı an (`queued → running`). |
| `finished_at` | datetime \| null | Görevin bittiği an (`done` / `failed`). |
| `error` | str \| null | Görev başarısız olduysa nedeni (adım hatası, git hatası, bölme hatası, sunucunun yeniden başlaması). |
| `push` | object \| null | Dalın son push'u: `{ status: "ok" \| "err", lines: [{ text, tone }], at }`. `tone`: `command`, `plain`, `success`, `error`. Hiç push edilmediyse yoktur. |

`branch`'ten `push`'a kadarki alanlar eski dokümanlarda yoktur; API onları `null` döner.

### Alt görevler: `sub_tasks`

| Alan | Tip | Açıklama |
|---|---|---|
| `number` | int | 1'den başlayan sıra numarası. |
| `title` | str | Kısa başlık, ör. "Oturum kontrolünü düzelt". |
| `minutes` | int | Tahmini süre (dakika). Gece yoğunluğu bundan hesaplanır. |
| `status` | str | `pending`, `running`, `done` ya da `failed`. Bölününce hepsi `pending`. |
| `commit` | str \| null | Adımın commit'inin tam hash'i. Adım kod değiştirmediyse ya da başarısız olduysa `null`. |
| `commit_message` | str \| null | Claude'un yazdığı commit mesajı (commit atılmasa da saklanır). |
| `summary` | str \| null | Claude'un adımda yaptıklarının 1-3 cümlelik özeti; sonraki adımların prompt'una girer. |
| `additions` / `deletions` | int | Commit'te eklenen / silinen satır sayısı (`git show --numstat`; ikili dosyalar sayılmaz). Varsayılan 0. |
| `started_at` / `finished_at` | datetime \| null | Adımın başladığı / bittiği an. |
| `error` | str \| null | Adım başarısız olduysa nedeni (ör. `claude -p 1800 saniyede bitmedi.`). |

Bölününce yalnızca ilk dört alan yazılır; diğerlerini gece çalıştırıcısı yazar (yoksa API varsayılanı
döner). Alt görevler ayrı bir collection'da değil, görevin içinde durur: sayıları sınırlıdır (en fazla
12) ve her zaman görevle birlikte okunup yazılır. "Büyüyen listeler ayrı collection'da" kuralı
sınırsız büyüyen listeler içindir. Diff'ler DB'de tutulmaz; istendiğinde klondan okunur (aşağıda).

### Durumlar: `status`

| `status` | Anlamı |
|---|---|
| `splitting` | `claude -p` görevi şu an adımlara bölüyor. Yalnızca `split_now: true` ile eklenen görevlerde olur. |
| `queued` | Kuyrukta, başlangıç saatini bekliyor. `sub_tasks` boşsa çalışmadan önce bölünecek. |
| `running` | Gece çalıştırıcısı yürütüyor (aşağıda "Gece nasıl çalışır"). |
| `done` | Bütün adımlar bitti. |
| `failed` | Yürütme hata ile bitti. |
| `cancelled` | Kullanıcı iptal etti. Kayıt silinmez. |

```
split_now: true   →  splitting ──(adımlar yazıldı ya da bölme başarısız)──→  queued
split_now: false  →  queued
queued → running → done | failed      (gece çalıştırıcısı)
splitting | queued → cancelled        (iptal)
```

**Bekleyen görev:** durumu `splitting` ya da `queued` olan görev. Gece yoğunluğu ve kuyruk sayısı
bekleyen görevlerden hesaplanır.

### Gece ve başlangıç saati

- Gece 20:00'de başlar, 05:00'te biter. Seçilebilen saatler: `20:00`, `21:00`, …, `04:00` (9 saat).
  Her saat bir saatlik dilimdir: `01:00` → 01:00–02:00.
- Saatler `.env`'deki `TIMEZONE`'a göredir (ör. `Europe/Istanbul`); DB'de UTC saklanır.
- **Bu gece:** şu an 05:00'ten önceyse dün 20:00'de başlamış gece (hâlâ içindeyiz), değilse bugün
  20:00'de başlayacak gece.
- Seçilen saat, bu gecenin o saati olur. O saatin dilimi bitmişse (ör. 02:30'da `01:00` seçildi) bir
  sonraki gecenin aynı saati olur. Dilim hâlâ sürüyorsa (02:30'da `02:00`) bu gecenin saati kalır;
  görev ilk fırsatta başlar.
- Hesap tek yerdedir: `backend/app/processes/night.py`.

### Görev nasıl eklenir

Endpoint: `POST /api/projects/{id}/processes` (`backend/app/processes/router.py`).
Görevlendir'deki "Kuyruğa ekle" butonu.

```json
{
  "description": "Oturum zaman aşımında kullanıcıyı giriş sayfasına yönlendir.",
  "split_now": true,
  "start_hour": "01:00",
  "source": { "type": "tfs", "ref": "#4821" }
}
```

- Projedeki herkes yapabilir (erişim kontrolü: `find_project_for_user()`, değilse **404**).
- `source` isteğe bağlıdır; yalnızca görev bir öneriden geldiyse gönderilir.
- Boş `description`, 9 saatten biri olmayan `start_hour` ya da tanınmayan `source.type` **422**.
- `start_at`, `start_hour`'dan hesaplanır (yukarıdaki kural). `created_by` çağırandır.
- `split_now: false` → görev `queued` olarak kaydedilir, `sub_tasks` boştur; gece bölünecek.
- `split_now: true` → görev `splitting` olarak kaydedilir ve cevap hemen döner; bölme arka planda
  sürer (aşağıda).
- Cevap **201** ve kaydedilen görev (`ProcessOut`): `_id` → `id`, `project_id` string.
- Görev eklemek projenin `updated_at`'ini değiştirmez.

### Hemen bölme: `claude -p`

Kod: `backend/app/processes/splitter.py`.

- POST cevabı gönderildikten sonra FastAPI'nin `BackgroundTasks`'ı ile çalışır; istek Claude'u
  beklemez.
- `claude -p` görev metnini alır; adımları `--json-schema` ile tanımlı bir JSON olarak döner:
  en fazla 12 adım, her biri başlık ve tahmini dakika. Cevap ayrıca Pydantic ile denetlenir.
- **Nerede çalışır:** Projenin klonu (`<WORKSPACES_DIR>/<id>/repo`) varsa orada, projenin yerel
  kurulumuyla (MCP'leri, modül skill'leri, caveman/ponytail/superpowers, graphify; bkz.
  `backend/docs/workspace.md` → "Claude'u bu klasörde çalıştırmak") ve yalnızca okuma araçlarıyla
  (`Read`, `Grep`, `Glob`, `Skill`, MCP'lerin okuyan araçları). Klon yoksa boş bir geçici klasörde
  hiç araç ve plugin olmadan. Her iki durumda da kullanıcının ve reponun Claude ayar dosyaları
  yüklenmez (`--setting-sources ""`).
- **Başarılıysa:** `sub_tasks` yazılır (hepsi `pending`), `status: "queued"`.
- **Başarısızsa** (claude çalışmadı, hata döndü, `CLAUDE_SPLIT_TIMEOUT_SECONDS` içinde bitmedi,
  cevap şemaya uymadı): `status: "queued"`, `sub_tasks` boş, neden `split_error`'da. Görev
  kaybolmaz; gece, çalışmadan önce tekrar bölünür.
- Sonuç yalnızca görev hâlâ `splitting` ise yazılır (`update_one` koşulunda `status`); bu arada
  iptal edilen görevin üstüne yazılmaz.
- **Sunucu bölme sürerken kapanırsa:** açılışta `splitting`'de kalan görevler `queued`'a çekilir,
  `split_error`'a "yarıda kaldı" yazılır (`recover_interrupted_splits`, `main.py`). GEÇİCİ: Tek
  sunucu süreci varsayılıyor.
- Ayarlar `.env`'de: `CLAUDE_BIN` (mutlak yol), `CLAUDE_SPLIT_TIMEOUT_SECONDS`.
- `claude -p` hata verince asıl mesaj (ör. API hatası) JSON cevabın `result` alanındadır;
  `split_error`'a oradan yazılır (`claude_cli.run_claude`).

### Görevler nasıl okunur

- `GET /api/projects/{id}/processes` — projenin görevleri, en son eklenen en üstte
  (`created_at` azalan). `?status=` ile süzülür; birden çok verilebilir:
  `?status=done&status=failed`. Tanınmayan durum **422**. Sayfalama yok (GEÇİCİ).
- `GET /api/projects/{id}/processes/{pid}` — tek görev. Görevlendir, bölmenin bitip bitmediğini
  bununla sorar.
- İkisinde de erişim kontrolü `find_project_for_user()` ile yapılır. Görev başka bir projeninse,
  yoksa ya da id bozuksa **404**: sorguda `project_id` de bulunur (`find_process()`).

### Gece nasıl çalışır

Kod: `backend/app/runner/` (`scheduler.py`, `process.py`, `step.py`). Claude'un kurulumu ve izinleri:
`backend/docs/workspace.md` → "Claude'u bu klasörde çalıştırmak".

**Zamanlayıcı** (`scheduler.py`): Uygulama açılınca arka planda başlar (`main.py` → lifespan) ve
`RUNNER_POLL_SECONDS` saniyede bir bakar.
- Seçilen görevler: `status: "queued"` ve `start_at <= şimdi`, en erken başlayan önce. Sorgu
  `(status, start_at)` indeksini kullanır.
- Aynı anda en fazla `AGENT_PARALLEL_RUNS` görev (bütün projelerde). Bir projede aynı anda tek görev:
  görevler projenin aynı klonunda dal açıp commit atıyor.
- Görev `find_one_and_update` ile `queued → running` yapılır (`claim_process`); koşulda durum olduğu
  için aynı görev iki kez başlamaz, bu arada iptal edilen görev başlamaz.
- Saati geçmiş görev, sunucu ne zaman açılırsa (gündüz de olsa) ilk turda başlar.
- **Sunucu görev sürerken kapanırsa:** süren `claude -p` öldürülür; açılışta `running`'de kalan
  görevler `failed` olur, `error`: "Sunucu görev sürerken yeniden başladı…" (`recover_interrupted_runs`).
  Klondaki yarım değişiklikler bir sonraki görev başlarken atılır. GEÇİCİ: Tek sunucu süreci varsayılıyor.

**Bir görev** (`process.py`, `run_process`):
1. `sub_tasks` boşsa görev bölünür (`run_claude_split`).
2. Klondaki commit'lenmemiş değişiklikler atılır (`reset --hard`, `clean -fd`; `graphify-out/` gibi
   exclude'daki dosyalara dokunulmaz). Uzak depo projenin PAT'iyle indirilir (`git fetch`).
3. Uzak deponun varsayılan dalından (`origin/<base_branch>`) yeni dal açılır:
   `codevo/<YYYYMMDD-HHMM>-<açıklama>`. Saat `TIMEZONE`'a göre. Açıklama, görev bir öneriden geldiyse
   kaynağından (`tfs-4821`), yoksa görev metninin ilk kelimelerinden (Türkçe harfler ASCII'ye çevrilir,
   en fazla 40 karakter). Aynı adlı yerel ya da uzak dal varsa sonuna `-2`, `-3`… eklenir.
4. Kod grafiği güncellenir (`graphify update .`; hata verirse görev yine sürer).
5. Adımlar sırayla, her biri ayrı bir `claude -p` ile yürütülür (`step.py`). Prompt'ta görevin tamamı,
   bütün adımlar, önceki adımların özetleri ve şimdiki adım vardır. Claude dosyaları değiştirir ve
   `{ commit_message, summary }` döner; commit atmaz.
6. Değişiklik varsa backend `git add --all` + `git commit` yapar. Yazar `AGENT_GIT_NAME` /
   `AGENT_GIT_EMAIL` (ör. `codevo <codevo@aselsan.com.tr>`); yalnızca o komuta verilir, git ayarına
   yazılmaz. İmzalama ve repodaki git hook'ları kapalı (`commit.gpgsign=false`, `--no-verify`).
   Değişiklik yoksa commit atılmaz, `commit: null`.
7. Adım hata verirse (claude çalışmadı, hata döndü, `CLAUDE_STEP_TIMEOUT_SECONDS` içinde bitmedi,
   cevap şemaya uymadı) o adımın değişiklikleri atılır, adım `failed` olur, kalan adımlar `pending`
   kalır, görev `failed` olur.
8. Sonunda görev `done` ya da `failed` olur ve `finished_tasks` modülüne bildirim düşer ("Görev
   tamamlandı" / "Görev başarısız oldu").

Push yapılmaz; dal yerelde kalır. Kullanıcı Bitmiş Görevler'de inceleyip kendisi gönderir (aşağıda).

### Commit'ler ve diff'ler nasıl okunur

Endpoint: `GET /api/projects/{id}/processes/{pid}/commits`. Bitmiş Görevler.

- Erişim kontrolü diğer görev endpoint'leriyle aynı (`find_project_for_user`, `find_process`).
- Commit'i olan her adım için `{ number, commit, author_email, files, error }`. Commit'i olmayan
  adımlar listede yok.
- `files`: `git show <commit>`'in dosya dosya ayrılmış hali (`backend/app/runner/diff.py`):
  `{ path, is_new, lines }`. `lines`'taki her satırın ilk karakteri türünü söyler (`' '` bağlam, `+`,
  `-`, `@` hunk başlığı); frontend'deki `DiffFile` ile aynı biçim. İkili dosyaların satırı olmaz.
- Commit klonda okunamazsa (klon silinmiş ya da yeniden klonlanmış) `files: []`, nedeni `error`'da.

### Push nasıl yapılır

Endpoint: `POST /api/projects/{id}/processes/{pid}/push`. Gövde yok. Bitmiş Görevler'deki "Evet, pushla".

- Projedeki herkes yapabilir.
- **409:** görev `done` ya da `failed` değil, dalı yok ya da `codevo/` ile başlamıyor, hiçbir adımın
  commit'i yok, projenin PAT'i yok.
- `git push --no-verify origin refs/heads/<dal>:refs/heads/<dal>`: uzakta aynı adlı dala gönderilir,
  force yok, repodaki pre-push hook'u çalışmaz. PAT yalnızca komutun ortam değişkeninde
  (`backend/app/workspace/git.py`, `_git_env`).
- Uzak deponun reddetmesi 409 değildir: `push.status: "err"`. git'in çıktısı satır satır, rengiyle
  (`tone`) `push.lines`'a yazılır; ilk satır çalıştırılan komut. Cevap, görevin güncellenmiş hali.
- Aynı görev tekrar push edilebilir; `push` son denemenin sonucunu tutar.

### Görev nasıl iptal edilir

Endpoint: `POST /api/projects/{id}/processes/{pid}/cancel`. Gövde yok.

- Projedeki herkes yapabilir. Görev bulunamazsa **404** (yukarıdaki kural).
- Yalnızca bekleyen görev (`splitting`, `queued`) iptal edilir: `status: "cancelled"`. Kayıt silinmez.
- Çalışan, bitmiş ya da zaten iptal edilmiş görev **409**.
- Güncellemenin koşulunda durum da vardır: okuma ile yazma arasında görev çalışmaya başlamışsa
  iptal edilmez. Bölme sürerken iptal edilen görevin bölme sonucu yazılmaz.
- Cevap: görevin güncellenmiş hali (`ProcessOut`).
- Arayüzde iptal butonu yok (tasarımda yok); şimdilik Swagger / curl ile.

### Gece yoğunluğu nasıl hesaplanır

Endpoint: `GET /api/night-load` (`backend/app/processes/night_load.py`). Görevlendir'deki yoğunluk
grafiği, "Başlangıç" butonundaki mini grafik, "N görev kuyrukta" ve varsayılan başlangıç saati.

- Ajanlar bütün projelerde ortak olduğu için yoğunluk sunucuya aittir; adres proje altında değil.
  Bütün projelerin görevleri sayılır ama cevapta yalnızca sayılar vardır (görev metni yok).
  Giriş yapmış herkes görebilir.
- Sayılan görevler: bekleyen (`splitting`, `queued`) ve `start_at`'i bu gecenin içinde
  (20:00–05:00) olanlar. Sorgu `(status, start_at)` indeksini kullanır.
- Her görev `start_at`'ten itibaren tahmini süresi kadar yer kaplar: adımların `minutes` toplamı;
  adımlar henüz yoksa `.env`'deki `DEFAULT_TASK_MINUTES`. Bu aralığın her saatle kesişen kısmı o
  saate yazılır; 05:00'ten sonrası sayılmaz.
- Bir saatin kapasitesi `60 × AGENT_PARALLEL_RUNS` dakikadır. Doluluk = iş / kapasite, yüzde;
  %100'ü aşan %100 gösterilir.
- **En sakin saat:** dilimi bitmemiş saatlerden doluluğu en düşük olan; eşitlikte erken olan.
- **GEÇİCİ:** Basit bir tahmin: görevler birbirini beklemez, üst üste biner. Gece çalıştırıcısı ise
  bir projede görevleri sırayla, bütün projelerde en fazla `AGENT_PARALLEL_RUNS` görevi aynı anda
  çalıştırır; grafik bunu henüz hesaba katmıyor.

```json
{
  "night_start": "2026-12-01T17:00:00Z",
  "capacity_minutes": 60,
  "default_task_minutes": 30,
  "queued_count": 4,
  "calmest_hour": "21:00",
  "hours": [
    { "hour": "20:00", "start": "2026-12-01T17:00:00Z", "load": 0, "passed": true },
    { "hour": "01:00", "start": "2026-12-01T22:00:00Z", "load": 100, "passed": false }
  ]
}
```

`hours` her zaman 9 saatin hepsini sırayla içerir (örnekte kısaltıldı). `passed`: saatin dilimi
bitti; bu saati seçen görev bir sonraki geceye yazılır.

### Örnek doküman

```js
{
  _id: ObjectId("..."),
  project_id: ObjectId("..."),
  description: "Oturum zaman aşımında kullanıcıyı giriş sayfasına yönlendir ve testlerini yaz.",
  split_now: true,
  status: "queued",
  start_at: ISODate("2026-12-01T22:00:00Z"),   // 02.12 01:00, İstanbul
  sub_tasks: [
    { number: 1, title: "Oturum kontrolünü incele", minutes: 10, status: "pending" },
    { number: 2, title: "Zaman aşımında yönlendirmeyi ekle", minutes: 20, status: "pending" },
    { number: 3, title: "Birim testlerini yaz", minutes: 15, status: "pending" }
  ],
  source: { type: "tfs", ref: "#4821" },
  split_error: null,
  created_by: "hakan",
  created_at: ISODate("..."),
  updated_at: ISODate("...")
}
```

### İndeksler

- `project_id` — bir projenin görevleri (Görevlendir, Bitmiş Görevler).
- `(status, start_at)` — gece yoğunluğu: bekleyen görevlerden bu gecenin aralığında başlayanlar.

İkisi de `create_indexes()` içinde oluşturulur.

---

## `suggestions`

Görevlendir'deki "Benim yerime görev öner" penceresinin üç sütunu üç kaynaktan gelir: TFS,
codeBeamer ve ajanlar. **Yalnızca ajan önerileri DB'de saklanır** (bu collection). TFS ve
codeBeamer önerileri her istekte o sistemden canlı okunur; kopyaları tutulmaz.

### Öneriler nasıl döner

Her kaynağın kendi endpoint'i vardır; biri yavaşsa ya da hata verirse diğerleri yine gelir.
Üçü de aynı biçimde döner (`backend/app/suggestions/schemas.py`):

```json
{
  "status": "ok",
  "items": [
    { "id": "...", "tag": "Security", "reference": "3 bağımlılık", "title": "...", "meta": "Yüksek", "description": "..." }
  ]
}
```

| `status` | Anlamı |
|---|---|
| `ok` | Öneriler okundu (liste boş olabilir). |
| `off` | Kaynağın entegrasyonu projede ayarlı değil. |
| `err` | Kaynak ayarlı ama okunamadı (bağlantı, yetki...). |

- `description`: "Görev yap"a basılınca editöre yazılan görev metni.
- Her kaynaktan en fazla 20 öneri döner.
- Erişim kontrolü `find_project_for_user()` ile yapılır; üye olmayana **404**.

### Ajan önerisi: alanlar

Bir doküman = bir ajanın bir proje için yaptığı bir öneri.

| Alan | Tip | Açıklama |
|---|---|---|
| `_id` | ObjectId | Önerinin kimliği. |
| `project_id` | ObjectId | Ait olduğu proje (`projects._id`). |
| `agent` | str | Öneriyi yapan ajan: 7 modül id'sinden biri (bkz. "Modüller"). Kartın etiketi bundan türetilir (`security_reviewer` → "Security"); saklanmaz. |
| `reference` | str | Kısa bağlam, ör. "kapsam %58". Boş olamaz. |
| `title` | str | Kart başlığı. Boş olamaz. |
| `meta` | str | Kartın altındaki küçük bilgi, ör. "Yüksek". Boş olamaz. |
| `description` | str | Görev metni. Boş olamaz. |
| `created_at` | datetime | Eklenme zamanı. Sunucu doldurur. |

### Ajan önerisi nasıl eklenir ve okunur

- **Backend içinden:** ajan kodu `create_suggestion(db, project_id, agent, reference, title, meta,
  description)` çağırır (`backend/app/suggestions/service.py`). Erişim kontrolü yapmaz.
- **HTTP ile:** `POST /api/projects/{id}/suggestions/agents` (gövde: yukarıdaki alanlar, `_id`,
  `project_id` ve `created_at` hariç). Şimdilik test ve elle ekleme için. Geçersiz `agent` ya da
  boş metin **422**. Cevap **201** ve önerinin kartı.
- **Okuma:** `GET /api/projects/{id}/suggestions/agents` — en yeni en üstte, en fazla 20.
  `status` her zaman `ok`.
- Proje silinince önerileri de silinir.
- Ajanlar henüz yok; şimdilik öneriler yalnızca POST ile eklenebilir.

### TFS önerileri

Endpoint: `GET /api/projects/{id}/suggestions/tfs`. Kod: `list_open_work_items`
(`backend/app/projects/tfs.py`) ve `list_tfs_suggestions` (`backend/app/suggestions/router.py`).

- Projede `tfs.url` ya da `tfs.pat` yoksa `status: "off"`.
- Projenin kayıtlı adresi ve PAT'iyle iki istek atılır: WIQL sorgusu (`POST {kurum}/{proje}/_apis/wit/wiql`)
  açık work item'ların id'lerini, `GET {kurum}/_apis/wit/workitems?ids=...` alanlarını getirir.
- **Açık:** durumu `Closed`, `Done`, `Removed`, `Resolved` olmayan. Son değişen 20 tanesi alınır,
  önceliğe göre sıralanır (önceliği olmayan sona).
- Alanlar tek tek istenmez (bütün alanlar gelir): şablonda olmayan bir alan istemek bütün isteği
  hataya düşürür.
- Kart: etiket iş tipi ("Bug", "Task"...), numara `#id`, alt bilgi "Öncelik N" (yoksa durum).
  Görev metni: `TFS #id: başlık.` + açıklama (HTML'den düz metne, en fazla 500 karakter; Bug'larda
  açıklama yoksa "Repro Steps").
- TFS'e ulaşılamazsa, PAT yanlışsa ya da cevap "200 ve JSON" değilse `status: "err"`.

### codeBeamer önerileri

Endpoint: `GET /api/projects/{id}/suggestions/codebeamer`. Kod: `list_open_items`
(`backend/app/suggestions/codebeamer.py`) ve `list_codebeamer_suggestions`
(`backend/app/suggestions/router.py`).

- Projede kullanıcı adı / şifre ya da `tracker_ids` yoksa `status: "off"`.
- `.env`'deki `CODEBEAMER_URL` ile tek istek: `GET /v3/items/query?queryString=tracker.id IN (...)`
  (cbQL). Cevap sürüme göre liste ya da `{ items: [...] }` olabilir; ikisi de okunur.
- **Açık:** durumu `Closed`, `Done`, `Resolved`, `Rejected`, `Obsolete`, `Kapalı` olmayan (büyük/küçük
  harf fark etmez). En fazla 20 madde. GEÇİCİ: Durum adları tracker ayarına göre değişir; gerçek
  sunucuda görülünce liste güncellenecek. Tasarımdaki "TFS'te karşılığı yok / YGÖ eşlemesi eksik"
  kuralı da henüz yok.
- Kart: etiket tracker adının tireden önceki kısmı ("YGÖ - Yazılım Gereksinim Özellikleri" → "YGÖ"),
  numara `#id`, alt bilgi madde durumu. Görev metni: `codeBeamer YGÖ #id: başlık.` + açıklama
  (wiki işaretleri atılmış, en fazla 500 karakter).
- codeBeamer'a ulaşılamazsa ya da cevap beklenmedikse `status: "err"`.

### İndeksler

- `project_id` — bir projenin önerileri. `create_indexes()` içinde oluşturulur.

---

## Kararlar ve gerekçeleri

| Karar | Gerekçe |
|---|---|
| Ayrı `project_id` yerine `_id` | MongoDB her dokümana zaten benzersiz `_id` veriyor; ikinci bir id gereksiz. |
| `snake_case` alan adları | Tireli adlara Python'da ve JS'te nokta ile erişilemiyor. |
| Modül id'leri İngilizce | Tek bir isim seti; backend ve frontend aynı id'leri kullanacak. |
| Görevlendir / Bitmiş Görevler modül değil | Her projede her zaman var, açılıp kapatılamazlar. |
| `notifications` / `processes` ayrı collection | Sınırsız büyürler; projede dizi olarak tutulsalar her eklemede proje dokümanı güncellenir, büyür ve 16 MB doküman sınırına doğru gider. |
| Modül verisi `project_modules`'ta | `.md` gibi içerikler büyüyebilir ve ayrı ekranlarda okunup yazılır; proje listesinin bunları okumasına gerek yok. |
| `enabled` projede | Proje listesi her projenin modül durumunu gösteriyor; ayrı sorgu gerektirmesin. |
| `valid: bool` yerine `status: ok/off/err` | Frontend üç durum gösteriyor; boolean "bağlı değil" ile "hatalı"yı ayıramıyor. |
| Kimlik bilgileri şimdilik şifresiz | Bilinçli geçici karar. API'den hiç döndürülmeyerek sızma riski azaltılıyor. |
| `title` benzersiz değil | Aynı adla birden çok proje oluşturulabilir. |
| Anket seçimi `yes` / `no` / `ai`; `ai` şimdilik açık sayılır | API'nin şekli AI gelince değişmesin; frontend etkilenmez. |
| TFS oluşturulurken repo adresinden ve PAT'ten kurulur | Klon için PAT zaten gerekiyor; proje adresi `.../<proje>/_git/<repo>`'dan türetilebildiği için kullanıcıya ayrıca sorulmaz. |
| Codebeamer oluşturulurken alınmaz | Ayar girme ve bağlantı testi ayrı bir adım; `off` ile başlar. |
| Codebeamer adresi `.env`'de (`CODEBEAMER_URL`), projede değil | Şirkette tek bir Codebeamer sunucusu var; projede yalnızca kullanıcı adı ve şifre tutulur. |
| Proje oluşturma klonu bekler; klon başarısızsa proje kaydedilmez | Repo klasörü olmayan bir proje çalıştırılamaz; yanlış PAT hemen, anketteyken fark edilir. |
| Klasör adı için `_id` DB'den önce üretilir (`ObjectId()`) | Klasör ve kayıt aynı kimliği taşır; klon başarısızsa DB'ye hiç yazılmaz. |
| Çağıran `Authorization: Bearer` başlığından okunur | Keycloak'a geçince aynı başlıkta JWT gelecek; endpoint'ler değişmeyecek. |
| Ayrı rol alanı yok; `created_by` sahip sayılır | Yalnızca oluşturana açık işler (silme, üye yönetimi) `created_by` ile ayırt edilebiliyor; `allowed_users` düz bir ad listesi olarak kalabildi. |
| Üye listesi ayrı endpoint'le (`PUT .../allowed_users`) değişir | Proje bilgisini herkes, üyeleri yalnızca oluşturan değiştirebiliyor; farklı yetki kuralı, farklı endpoint. |
| `tfs.url` proje adresi, `git_url` repo adresi | İkisi farklı şeyler: work item'lar ve MCP projeyle, klon repoyla çalışır. |
| `tfs.title` adresten çıkarılır ve saklanır | Kullanıcıya ayrıca sorulmaz, adresle uyumsuz olamaz. Saklanır ki MCP ayarı onu doğrudan okusun. |
| TFS testi REST API ile (`_apis/projects/{proje}`) | Tek istekle hem PAT'in geçerliliği hem projenin varlığı kontrol edilir; `git` gerekmez. |
| TFS testi sistemin sertifika listesini kullanır | `httpx`'in kendi listesinde kurum içi sertifikalar yok; şirket ağında her istek TLS hatasıyla düşüyordu. |
| TFS testi başarısızsa da ayarlar kaydedilir | `err` zaten "yapılandırılmış ama hatalı" demek; kullanıcı kayıtlı ayarı görüp düzeltebilir. |
| Bildirimde okundu bilgisi `read_by` listesinde | Projede birden çok kullanıcı var; tek bir `read: bool` biri okuyunca herkesin sayısını düşürürdü. |
| Görev ekranları için `tasks` / `finished_tasks` | Görevlendir ve Bitmiş Görevler modül değil ama kartlarında bildirim rozeti var; her kart kendi sayısını gösterir. |
| Bildirim oluşturma: fonksiyon + endpoint | Modüller backend içinden fonksiyonu çağırır; endpoint aynı kodu test / elle oluşturma için açar. |
| Bildirimde erişim yoksa da 404 | Başka bir kullanıcının projesinin var olduğu sızmasın (`GET /api/projects/{id}` ile aynı kural). |
| Okunmamış sayılar tek aggregation ile | Proje sayısı arttıkça sorgu sayısı artmasın. |
| Alt görevler görevin içinde (`sub_tasks`) | Sayıları sınırlı (en fazla 12) ve hep görevle birlikte okunup yazılıyor; ayrı collection gereksiz sorgu getirirdi. |
| Hemen bölme başarısız olursa görev adımsız kuyruğa girer | Görev kaybolmaz; "hemen bölme kapalı" seçilmiş gibi gece bölünür. |
| Başlangıç saati backend'de hesaplanır, saat dilimi `.env`'de | "Bu gece" ve "saat geçtiyse ertesi gece" kuralı tek yerde; tarayıcının saatine bağlı değil. |
| Gece yoğunluğu proje altında değil (`/api/night-load`) | Ajan kapasitesi sunucuya ait, bütün projeler paylaşıyor. Cevapta yalnızca sayılar var; başka projenin görevi görünmez. |
| Gece modu alanı yoksa açık sayılır | Proje oluşturmaya dokunmadan eski ve yeni projeler aynı davranır; tasarımda da açık başlıyor. |
| Yalnızca ajan önerileri saklanır | TFS ve codeBeamer'ın kaynağı zaten o sistemler; kopya tutulsa eskir. Ajan önerilerinin başka kaynağı yok. |
| Her öneri kaynağının ayrı endpoint'i | Bir kaynak yavaşsa ya da hata verirse diğer sütunlar yine dolar. |
| Öneri cevabında `status` (ok/off/err) | Sütun "bağlı değil" ile "okunamadı"yı boş listeden ayırabilsin. |
| Ajan etiketi saklanmaz, `agent`'tan türetilir | Etiket adı değişirse eski kayıtlar da yeni adla görünür. |
| Okunmamış sayılar yalnızca listede (`ProjectListItem`) | Frontend sayıları yalnızca proje listesinde kullanıyor; `ProjectOut`'a konsa projeyi döndüren her endpoint (TFS ayarı dahil) bildirim saymak zorunda kalırdı. |

---

## Açık sorular

1. **`project_modules.md` alanı neyin içeriği?** Ajan talimatı mı, modül kuralları mı, not mu?
   Alanın adı buna göre konacak (ör. `instructions_md`, `notes_md`).
2. **Kimlik bilgileri proje mi, kullanıcı mı?** Şimdilik projede tutuluyor. PAT ve Codebeamer
   hesabı kişiye aitse ileride `users` tarafına taşınması gerekebilir.
