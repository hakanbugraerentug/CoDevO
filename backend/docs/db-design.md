# CoDevO — Veritabanı Tasarımı

MongoDB üzerindeki collection'ların yapısı ve bu yapının arkasındaki kararlar.
Bağlantı ayarları `backend/.env`'den gelir (veritabanı: `MONGO_DB_NAME`, şu an `codevo`).

Durum: `projects` ve `project_modules` kararlaştırıldı. `notifications` ve `processes`
için yalnızca projeyle ilişkileri belli; iç yapıları sonra tasarlanacak.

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
collection'ından gelir (aktif ve biten süreçler).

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
| `allowed_users` | list[str] | Projeye erişebilen kullanıcı adları. Oluşturulurken yalnızca oluşturan kullanıcıyı içerir. |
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
bütün alanları `null` olur. Ayarlar ileride ayrı bir endpoint'le girilecek.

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
- Cevaptaki her proje, oluşturma endpoint'iyle aynı biçimdedir (`ProjectOut`): `pat` ve
  `password` yer almaz, entegrasyonlar için yalnızca `status` döner.

### Tek proje nasıl okunur

Endpoint: `GET /api/projects/{id}` (`backend/app/projects/router.py`).

- `find_one({ _id: <id>, allowed_users: <çağıran> })` ile okunur; erişim kontrolü sorgunun içindedir.
- Id biçimi bozuksa, proje yoksa ya da çağıran üye değilse aynı cevap döner: **404**.
  Böylece üye olmayan biri bir projenin var olup olmadığını öğrenemez.
- Cevap `ProjectOut` biçimindedir (`pat` ve `password` yok).
- Bu kontrol `find_project_for_user()` fonksiyonundadır. Projeye dokunan sonraki bütün
  endpoint'ler (güncelleme, silme, modül, TFS) önce bunu çağırır.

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
| `module` | str | Modül id'si (ör. `designer`). |
| `md` | str | Modülün projeye özel markdown içeriği. *(Alanın adı açık soru, aşağıya bakın.)* |
| `updated_at` | datetime | Son değişiklik zamanı. |
| *(modüle özel alanlar)* | | Her modül kendi ek alanlarını taşıyabilir. |

- **Modüle özel alanlar:** Modüllerin özellikleri birbirinden farklı olabilir. MongoDB aynı
  collection'da farklı şekilli dokümanlara izin verir; hangi alanların geçerli olduğunu
  `module` alanı belirler.
- **Ne zaman oluşur:** Proje oluşturulurken yaratılmaz. Bir modüle o proje için ilk kez veri
  girildiğinde oluşur; o zamana kadar modül varsayılan değerlerle çalışır.
- **`enabled` burada değil:** Modülün açık/kapalı bilgisi `projects.modules` içindedir, çünkü
  proje listesi bunu her projede gösterir.

### İndeksler

- `(project_id, module)` **benzersiz** — her proje-modül ikilisinden en fazla bir doküman olur.

---

## `notifications` ve `processes` (taslak)

Şu an yalnızca projeyle ilişkileri kararlaştırıldı:

- Projenin içinde id dizisi olarak **tutulmazlar**; her kayıt kendi `project_id`'sini taşır.
- Her ikisinde de `project_id` üzerinde indeks olacak.
- Frontend'deki modül başına bildirim sayısı `notifications`'tan sayılarak hesaplanır.
- Görevlendir ve Bitmiş Görevler ekranları `processes`'i gösterir.

```js
// notifications
{ _id, project_id, module: "designer", message: "...", read: false, created_at }

// processes
{ _id, project_id, module: "...", status: "...", started_at, ... }
```

İç alanları bu collection'lar ele alındığında tasarlanacak.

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

---

## Açık sorular

1. **`project_modules.md` alanı neyin içeriği?** Ajan talimatı mı, modül kuralları mı, not mu?
   Alanın adı buna göre konacak (ör. `instructions_md`, `notes_md`).
2. **`git_url` ile `tfs.url` aynı yeri mi gösteriyor?** Repo TFS'te duruyorsa ikisinden biri
   kaldırılabilir. `tfs.title`'ın tam olarak neyin başlığı olduğu da netleşmeli.
3. **Kimlik bilgileri proje mi, kullanıcı mı?** Şimdilik projede tutuluyor. PAT ve Codebeamer
   hesabı kişiye aitse ileride `users` tarafına taşınması gerekebilir.
4. **`allowed_users` için rol gerekecek mi?** Şimdilik düz kullanıcı adı listesi. Sahip/üye
   gibi bir ayrım gerekirse `[{ username, role }]` biçimine geçilir.
