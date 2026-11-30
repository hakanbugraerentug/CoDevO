# Yapılacaklar — Teknik Borç

Bilerek ertelediğimiz, geçici bir çözümle geçtiğimiz ya da "sonra değiştirelim" dediğimiz her şey.

- Bir şeyi ertelediğimizde buraya bir madde eklenir.
- Kodda karşılığı olan maddelerin yanında `GEÇİCİ:` notu da bulunur. Hepsini bulmak için:
  `grep -rn "GEÇİCİ" backend/app frontend/src`
- Bir madde bittiğinde buradan silinir (geçmişi git'te kalır).

---

## Kimlik doğrulama (Keycloak'a geçiş)

- [ ] **Sahte giriş kaldırılacak.** Login her kullanıcı adı/şifreyi kabul ediyor. Keycloak
  gelince `backend/app/fake_auth/` klasörü silinecek ve `backend/app/main.py:36-37`
  kaldırılacak. Frontend tarafında `frontend/src/pages/login/loginApi.ts` de Keycloak'a geçecek.
- [ ] **Token doğrulanmıyor.** `Authorization: Bearer <kullanıcı_adı>` başlığındaki metin
  doğrudan kullanıcı adı sayılıyor (`backend/app/fake_auth/dependencies.py:25`). Keycloak'ta
  JWT doğrulanıp kullanıcı adı içinden alınacak. `get_current_username` yeni auth modülüne
  taşınınca onu kullanan import'lar güncellenecek (şu an: `backend/app/projects/router.py:13`).

## Güvenlik

- [ ] **TFS PAT ve Codebeamer şifresi şifrelenmeden saklanıyor**
  (`backend/app/projects/router.py:58`). API'den zaten döndürülmüyor. Öneri: `.env`'deki bir
  anahtarla şifrelemek (`cryptography` kütüphanesi, Fernet).
- [ ] **Kimlik bilgileri projeye mi kullanıcıya mı ait?** Şimdilik projede tutuluyor. PAT ve
  Codebeamer hesabı kişiye aitse `users` tarafına taşınmalı.

## AI

- [ ] **Anketteki "AI karar versin" şimdilik "Evet" sayılıyor**
  (`backend/app/projects/router.py:44`). AI backend'i gelince `ai` seçilen modüller için kararı
  AI verecek. API'nin şekli değişmeyecek, frontend etkilenmeyecek.

## Veritabanı ve bağlantı

- [ ] **MongoDB'ye ulaşılamazsa 30 sn bekleniyor.** Hem uygulamanın açılışı hem `/api/health`,
  sürücünün varsayılan `serverSelectionTimeoutMS` değeri (30 sn) kadar bekleyip düşüyor.
  Öneri: `.env`'e `MONGO_TIMEOUT_MS` ekleyip `backend/app/db.py:21`'deki istemciye vermek.
- [ ] **Bağlantı havuzu ayarları varsayılanda** (`backend/app/db.py:19-20`). Gerçek trafik
  görülünce ölçülüp ayarlanacak.
- [ ] **Zaman hassasiyeti farkı.** `POST /api/projects` cevabındaki `created_at`/`updated_at`
  mikrosaniyeli (`.036969Z`), DB'den okuyan `GET /api/projects`'teki milisaniyeli (`.036000Z`).
  Aynı proje iki cevapta çok küçük bir farkla görünüyor; gerekirse oluşturma anı
  milisaniyeye yuvarlanacak.

## Tasarımda açık kalan kararlar

Ayrıntılar: `backend/docs/db-design.md` → "Açık sorular".

- [ ] `project_modules.md` alanı neyin içeriği, adı ne olacak?
- [ ] `git_url` ile `tfs.url` aynı yeri mi gösteriyor; biri kaldırılabilir mi?
- [ ] `allowed_users` için rol (sahip/üye) gerekecek mi?
- [ ] `notifications` ve `processes` collection'larının iç alanları.

## Frontend uyumu

- [ ] **`Authorization` başlığı için ortak bir çözüm yok.** Frontend kullanıcı adını sadece
  state'te tutuyor (`frontend/src/App.tsx:16`) ve sayfalara prop olarak geçiriyor. Başlığı şimdilik
  yalnızca `frontend/src/pages/new-project/newProjectApi.ts:33` ekliyor. Kimlik isteyen başka
  endpoint'ler bağlanırken (`GET /api/projects`) ortak bir istek yardımcısı yazılmalı.
- [ ] **Modül id'leri Türkçe.** `frontend/src/pages/home/modules.ts` İngilizce id'lere geçecek;
  Görevlendir ve Bitmiş Görevler modül listesinden ayrılacak. Eşleme tablosu:
  `backend/docs/db-design.md` → "Modüller".
- [ ] **Anketteki PAT gönderilmiyor.** Yeni proje anketinin TFS adımı PAT'i soruyor ama
  `POST /api/projects` entegrasyon bilgisi almıyor
  (`frontend/src/pages/new-project/NewProjectWizard.tsx:179`). TFS entegrasyon endpoint'i gelince
  PAT oraya gönderilecek.
- [ ] **Proje listesi boş** (`frontend/src/pages/projects/projects.ts:46`). Backend'deki
  `GET /api/projects` hazır; frontend'e bağlanacak (`Authorization` başlığı gerekiyor).

## Test

- [ ] **Otomatik test yok.** Şimdiye kadarki bütün kontroller elle (`curl`, `mongosh`) yapıldı.
  Backend için bir test altyapısı (ör. `pytest`) kurulmalı.
- [ ] **`/api/health`'in 503 dalı hiç denenmedi** (`backend/app/health/router.py:19-21`).
  MongoDB kapalıyken davranışı doğrulanmalı.
