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
  İsteklere kimlik başlığını ekleyen yer `frontend/src/api/apiRequest.ts`; JWT orada gönderilecek.
- [ ] **Token doğrulanmıyor.** `Authorization: Bearer <kullanıcı_adı>` başlığındaki metin
  doğrudan kullanıcı adı sayılıyor (`backend/app/fake_auth/dependencies.py:25`). Keycloak'ta
  JWT doğrulanıp kullanıcı adı içinden alınacak. `get_current_username` yeni auth modülüne
  taşınınca onu kullanan import'lar güncellenecek (şu an: `backend/app/projects/router.py:15`,
  `backend/app/notifications/router.py:18`).
- [ ] **Üye adları doğrulanmıyor.** `PUT /api/projects/{id}/allowed_users` her kullanıcı adını
  kabul ediyor (`backend/app/projects/router.py`, `update_allowed_users`); yanlış yazılmış bir ad
  sessizce listeye girer. Keycloak gelince adların gerçek bir kullanıcıya ait olduğu kontrol edilecek.

## Güvenlik

- [ ] **TFS PAT ve Codebeamer şifresi şifrelenmeden saklanıyor**
  (PAT'i yazan yer `PUT /api/projects/{id}/tfs`: `backend/app/projects/router.py:225`; boş
  başlangıç değerleri: `:262`). API'den zaten döndürülmüyor. Öneri: `.env`'deki bir
  anahtarla şifrelemek (`cryptography` kütüphanesi, Fernet).
- [ ] **Kimlik bilgileri projeye mi kullanıcıya mı ait?** Şimdilik projede tutuluyor. PAT ve
  Codebeamer hesabı kişiye aitse `users` tarafına taşınmalı.

## AI

- [ ] **Anketteki "AI karar versin" şimdilik "Evet" sayılıyor**
  (`backend/app/projects/router.py:248`). AI backend'i gelince `ai` seçilen modüller için kararı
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
- [ ] **Proje silinince bazı bağlı kayıtlar kalıyor.** `DELETE /api/projects/{id}` proje
  dokümanını ve bildirimlerini siliyor (`backend/app/projects/router.py`, `delete_project`).
  Projeye bağlı `processes`, `project_modules` kayıtları ve klonlanan proje klasörü oluştukça
  onlar da silinmeli.
- [ ] **Bildirim listesinde sayfalama yok.** `GET /api/projects/{id}/notifications` projenin
  bütün bildirimlerini tek seferde döndürüyor (`backend/app/notifications/router.py`,
  `list_project_notifications`). `created_at` sıralaması bellekte yapılıyor; yalnızca
  `project_id` indeksi var. Bildirimler çoğalınca sayfalama ve `(project_id, created_at)`
  bileşik indeksi eklenecek.

## Tasarımda açık kalan kararlar

Ayrıntılar: `backend/docs/db-design.md` → "Açık sorular".

- [ ] `project_modules.md` alanı neyin içeriği, adı ne olacak?
- [ ] `processes` collection'ının iç alanları.

## Frontend uyumu

- [ ] **Modül id'leri Türkçe.** `frontend/src/pages/home/modules.ts` İngilizce id'lere geçecek;
  Görevlendir ve Bitmiş Görevler modül listesinden ayrılacak. Eşleme tablosu:
  `backend/docs/db-design.md` → "Modüller". Geçince backend'den gelen modülleri Türkçe id'lere
  çeviren `toModules` (`frontend/src/pages/projects/projectsApi.ts:64`) sadeleşecek.
- [ ] **Anketteki PAT gönderilmiyor.** Yeni proje anketinin TFS adımı PAT'i soruyor ama
  `POST /api/projects` entegrasyon bilgisi almıyor
  (`frontend/src/pages/new-project/NewProjectWizard.tsx:179`). Backend hazır:
  `PUT /api/projects/{id}/tfs` (`{ url, pat }`). Proje oluşturulduktan sonra bu endpoint
  çağrılmalı. Dikkat: endpoint'in istediği `url` **proje** adresi (`https://dev.azure.com/kurum/proje`);
  anket şu an yalnızca repo adresini soruyor. Ya ankete proje adresi eklenecek ya da repo
  adresinden (`.../<proje>/_git/<repo>`) türetilecek.
- [ ] **Proje kartında bildirim görselleri yok.** Okunmamış sayılar backend'den geliyor
  (`unread_notifications`, `frontend/src/pages/projects/projectsApi.ts`) ve üst bardaki zilde
  toplam olarak görünüyor; ama proje kartındaki görseller (turuncu çerçeve, zil, modül
  rozetleri — `design/CoDevO — Proje Seçimi-html/ProjeSecim.dc.html`) yazılmadı.
- [ ] **Bildirim listesi ve okundu işaretleme arayüzü yok.** Backend hazır:
  `GET /api/projects/{id}/notifications` ve `POST .../notifications/read`,
  `POST .../notifications/{notification_id}/read` (`backend/docs/db-design.md` → "notifications").
  Frontend'de bildirimleri gösteren ve okundu yapan bir ekran yok; bu yüzden sayılar
  arayüzden düşürülemiyor.
- [ ] **Proje seçiminde istatistik satırı ve filtre butonları yok.** Tasarımdaki dört kutu
  (Proje, Yeni bildirim, Aktif bağlantı, Bağlantı hatası) ve "Tümü / Bildirimli" butonları
  yapılmadı. O zamana kadar üst bardaki zil filtreyi aç/kapa yapıyor
  (`frontend/src/pages/projects/ProjectSelectPage.tsx`, `onNotificationsClick`).
- [ ] **Canlı sunucu bütün yolları `index.html`'e düşürmeli.** Frontend react-router kullanıyor
  (`frontend/src/App.tsx`). Canlıdaki sunucu (nginx vb.) `/projects` gibi bir adresi bulamazsa
  `index.html`'i vermeli; yoksa sayfa yenilenince 404 alınır. Vite'in geliştirme sunucusu bunu
  zaten yapıyor.
- [ ] **Giriş bilgisi sadece bellekte.** Kullanıcı adı ve seçili proje `frontend/src/App.tsx`'teki
  state'te duruyor; sayfa yenilenince ya da adres elle yazılınca girişe dönülüyor. Keycloak'la
  birlikte oturum kalıcı hale gelince `/projects/:projectId` adresinden proje backend'den okunmalı.
- [ ] **Dar ekranda üst bar taşıyor.** Modül sayfalarındaki "Proje adı / Sayfa" konum satırı
  (`frontend/src/components/AppHeader.tsx`) 360px gibi dar ekranlarda "Çıkış yap" butonunu ekran
  dışına itiyor; sayfa yatay kayıyor. Öneri: `AppHeader.css`'te konum satırına `min-width: 0` ve
  adlara `text-overflow: ellipsis` (sığmayan ad "…" ile kesilir).

## Görevlendir (şimdilik sadece arayüz)

Sayfa tasarımdaki gibi çalışıyor ama backend'e bağlı değil; aşağıdakiler sahte ya da kaydedilmiyor.

- [ ] **Otonom gece modu kaydedilmiyor** (`frontend/src/pages/assign/AssignPage.tsx:35`). Açık/kapalı
  bilgisi sadece sayfanın state'inde; sayfadan çıkınca kaybolur. Proje ayarı olarak backend'de
  saklanmalı.
- [ ] **"Kuyruğa ekle" görevi hiçbir yere göndermiyor** (`frontend/src/pages/assign/AssignPage.tsx:72`).
  Sadece "Görev kuyruğa eklendi" toast'u çıkıyor. `processes` collection'ı ve görev oluşturma
  endpoint'i gelince bağlanacak.
- [ ] **Görev önerileri sahte** (`frontend/src/pages/assign/suggestions.ts`). TFS, codeBeamer ve
  ajan önerilerinin hepsi tasarımdaki sabit örnekler (16 öneri). TFS / codeBeamer entegrasyonları
  ve ajanların öneri backend'i gelince oradan gelecek.
- [ ] **Gece yoğunluğu, kuyruk sayısı ve görevin ekleyeceği doluluk sahte**
  (`frontend/src/pages/assign/nightLoad.ts`, `getTaskLoadPoints` dahil).
  20:00–04:00 arasındaki doluluk yüzdeleri ve kuyrukta bekleyen görev sayısı (7, yeni görev
  "Kuyruk #8") tasarımdaki sabit değerler. Ajan kuyruğu backend'i gelince oradan gelecek;
  varsayılan başlangıç saati (en sakin saat) de buna göre değişir.
- [ ] **Alt görevlere bölme temsili** (`frontend/src/pages/assign/splitTask.ts`). Metin cümle,
  virgül ve "ve" bağlacından bölünüyor; adım süreleri başlık uzunluğundan türetilen anlamsız
  değerler. Gerçek bölmeyi ve süre tahminini AI yapacak; `SubtaskPlan` şekli korunursa sadece bu
  dosya değişir.

## Test

- [ ] **Otomatik test yok.** Şimdiye kadarki bütün kontroller elle (`curl`, `mongosh`) yapıldı.
  Backend için bir test altyapısı (ör. `pytest`) kurulmalı.
- [ ] **`/api/health`'in 503 dalı hiç denenmedi** (`backend/app/health/router.py:19-21`).
  MongoDB kapalıyken davranışı doğrulanmalı.
