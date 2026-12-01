# CoDevO — Veritabanı Tasarımı

MongoDB üzerindeki collection'ların yapısı ve bu yapının arkasındaki kararlar.
Bağlantı ayarları `backend/.env`'den gelir (veritabanı: `MONGO_DB_NAME`, şu an `codevo`).

Durum: `projects`, `project_modules` ve `notifications` kararlaştırıldı. `processes` için
yalnızca projeyle ilişkisi belli; iç yapısı sonra tasarlanacak.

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

Proje oluşturulurken entegrasyon bilgisi alınmaz: ikisi de `status: "off"` ile başlar ve diğer
bütün alanları `null` olur. TFS ayarları `PUT /api/projects/{id}/tfs` ile girilir (bkz. "TFS nasıl
ayarlanır"); Codebeamer'ın endpoint'i henüz yok.

`tfs` alanlarının anlamı:
- `url`: TFS / Azure DevOps **proje** adresi, ör. `https://dev.azure.com/herentug0208/MyChess` ya da
  `https://tfs02.aselsan.com.tr/tfs/<koleksiyon>/<proje>`. Repo adresi değildir; repo adresi `git_url`'dedir.
- `title`: Proje adı (`MyChess`). Kullanıcıdan alınmaz, `url`'in son parçasından çıkarılır. MCP
  ayarında `AZURE_DEVOPS_DEFAULT_PROJECT` olarak kullanılacak.
- `pat`: Personal Access Token.

| `tfs` alanı | Tip | | `codebeamer` alanı | Tip |
|---|---|---|---|---|
| `status` | "ok" \| "off" \| "err" | | `status` | "ok" \| "off" \| "err" |
| `url` | str \| null | | `username` | str \| null |
| `title` | str \| null | | `password` | str \| null |
| `pat` | str \| null | | `project_id` | str \| null |
| `checked_at` | datetime \| null | | `tracker_id` | str \| null |
| | | | `checked_at` | datetime \| null |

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
  "git_url": "https://tfs.../_git/proje-alfa",
  "modules": {
    "designer": "yes", "documenter": "no", "structurer": "ai", "tester": "yes",
    "deployer": "no", "security_reviewer": "ai", "analyzer": "yes"
  }
}
```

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
| `tfs`, `codebeamer` | `status: "off"`, diğer alanlar `null` |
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
- Projenin bildirimleri de silinir (`notifications.delete_many({ project_id })`). Önce proje
  silinir; bildirim silme yarıda kalsa bile geride kalanlara kimse ulaşamaz, çünkü erişim
  proje üzerinden.
- **GEÇİCİ:** Projeye bağlı diğer kayıtlar (`processes`, `project_modules`) ve klonlanan
  proje klasörü oluştukça onların da silinmesi gerekecek.

### Modül nasıl açılır / kapatılır

Endpoint: `PATCH /api/projects/{id}/modules/{module_id}` (`backend/app/projects/router.py`).

- Projedeki herkes yapabilir.
- `module_id` 7 modülden biri olmalı (bkz. "Modüller"); değilse **422**.
- Yalnızca `modules.<module_id>.enabled` ve `updated_at` değişir; diğer modüller olduğu gibi kalır.
- Cevap, projenin güncellenmiş hali (`ProjectOut`).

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
- Cevap `ProjectOut`; `tfs` için yalnızca `status` döner, PAT dönmez.

```json
{ "url": "https://dev.azure.com/herentug0208/MyChess", "pat": "..." }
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
    project_id: "...",
    tracker_id: "...",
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

## `processes` (taslak)

Şu an yalnızca projeyle ilişkisi kararlaştırıldı:

- Projenin içinde id dizisi olarak **tutulmaz**; her kayıt kendi `project_id`'sini taşır.
- `project_id` üzerinde indeks olacak.
- Görevlendir ve Bitmiş Görevler ekranları `processes`'i gösterir.

```js
{ _id, project_id, module_id: "...", status: "...", started_at, ... }
```

İç alanları bu collection ele alındığında tasarlanacak.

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
| Entegrasyonlar oluşturulurken alınmaz | Ayar girme ve bağlantı testi ayrı bir adım; proje önce `off` ile başlar. |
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
| Okunmamış sayılar yalnızca listede (`ProjectListItem`) | Frontend sayıları yalnızca proje listesinde kullanıyor; `ProjectOut`'a konsa projeyi döndüren her endpoint (TFS ayarı dahil) bildirim saymak zorunda kalırdı. |

---

## Açık sorular

1. **`project_modules.md` alanı neyin içeriği?** Ajan talimatı mı, modül kuralları mı, not mu?
   Alanın adı buna göre konacak (ör. `instructions_md`, `notes_md`).
2. **Kimlik bilgileri proje mi, kullanıcı mı?** Şimdilik projede tutuluyor. PAT ve Codebeamer
   hesabı kişiye aitse ileride `users` tarafına taşınması gerekebilir.
