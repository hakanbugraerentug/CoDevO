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
- [ ] **Proje klasöründeki `mcp.json`'da PAT ve şifre düz metin**
  (`backend/app/workspace/mcp_config.py`, `write_mcp_config`). Dosya izni 600, repo dışında.
  MCP sunucuları kimlik bilgisini ortam değişkeni olarak istediği için tamamen kaldırılamaz;
  şifreleme gelince `claude -p` başlatılırken çözülüp verilebilir.
- [ ] **caveman ve ponytail durumlarını `~/.claude/`'a yazıyor.** Bütün projelerin
  `claude -p` çalıştırmaları aynı dosyaları paylaşıyor (`.caveman-sessions/`, `.ponytail-active`,
  `ponytail-modes/`, `ponytail-statusline.sh`, `~/.config/ponytail/`). Kimlik bilgisi içermiyorlar.
  Tam ayrım gerekirse proje başına `CLAUDE_CONFIG_DIR` verilebilir, ama o zaman Claude girişinin
  de oraya taşınması gerekir. Ayrıntı: `backend/docs/workspace.md`.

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
  onlar da silinmeli. Proje klasörü artık oluşuyor: `project_dir(id)`
  (`backend/app/workspace/paths.py`); silinmesi `shutil.rmtree(project_dir(id))`.
- [ ] **Bu özellikten önce oluşturulan projelerin klasörü yok.** Klon yalnızca
  `POST /api/projects`'te yapılıyor; eski projeler için klon ve `claude/` klasörü kurulmadı.
  Gerekirse bir kerelik bir betikle (PAT'leri DB'de) klonlanabilir.
- [ ] **Repo adresi değişince klon güncellenmiyor.** `PATCH /api/projects/{id}` `git_url`'i
  değiştirebiliyor ama `repo/` eski adresten klonlanmış kalıyor.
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
- [ ] **Anket, proje oluşturma hatasının sebebini göstermiyor.** `POST /api/projects` klon
  başarısız olunca 422 ile sebebini döndürüyor (ör. "Repo klonlanamadı: Sunucu PAT'i kabul
  etmedi..."), ama `apiRequest` (`frontend/src/api/apiRequest.ts`) cevabın gövdesini okumadığı
  için anket hep "Proje oluşturulamadı" yazıyor.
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
  adlara `text-overflow: ellipsis` (sığmayan ad "…" ile kesilir). Bitmiş Görevler'deki
  "tamamlandı / başarısız" hapları bu yüzden 720px'in altında gizleniyor
  (`frontend/src/pages/completed/CompletedTasksPage.css`).

## Görevlendir

Sayfa backend'e bağlı; görev ekleme, hemen bölme, gece modu ve gece yoğunluğu gerçek. Aşağıdakiler
geçici ya da eksik.

- [ ] **Otonom gece modu yalnızca saklanıyor** (`backend/app/projects/router.py`, `set_night_mode`).
  Ayar projede tutuluyor ama hiçbir şeyi değiştirmiyor. Kapalıyken görevlerin ne olacağı (hemen mi
  çalışır, bekler mi) ve açıkken "görev verilmese de en uygun görevi seçme" görev çalıştırıcısı
  yazılırken kararlaştırılacak.
- [ ] **Kuyruktaki görevler hiç çalışmıyor: görev çalıştırıcısı yok.** "Kuyruğa ekle" görevi
  `processes`'e yazıyor ama onu saatinde alıp yürütecek kod yok; görevler `queued`'da kalır.
  "Hemen alt görevlere ayır" kapalı eklenen ya da hemen bölmesi başarısız olan görevler (`sub_tasks`
  boş) çalıştırıcı tarafından çalışmadan önce bölünecek.
- [ ] **Aynı anda çalışan bölme sayısı sınırsız** (`backend/app/processes/splitter.py`,
  `run_claude_split`). "Hemen alt görevlere ayır" açık her görev ayrı bir `claude -p` başlatır.
  Kullanıcı sayısı artınca bir sınır (ör. `asyncio.Semaphore`) konmalı.
- [ ] **Yarıda kalan bölmeler tek sunucu süreci varsayımıyla toparlanıyor**
  (`backend/app/processes/splitter.py`, `recover_interrupted_splits`). Açılışta `splitting`'de kalan
  bütün görevler `queued`'a çekiliyor. Birden çok worker ile çalışılırsa biri açılırken diğerinin
  süren bölmesini de yarıda kalmış sayar.
- [ ] **Alt görevler bölümü sadece bu sayfada eklenen son görevi gösteriyor**
  (`frontend/src/pages/assign/SubtaskPanel.tsx`). Sayfadan çıkıp dönünce boş görünür. Aktif
  görevlerin listesi (`GET /api/projects/{id}/processes?status=...`) için ayrı bir ekran/bölüm
  tasarlanınca oradan gösterilecek.
- [ ] **Ajan önerisi yazan ajan yok** (`backend/app/suggestions/service.py`, `create_suggestion`).
  Ajanlar sütunu `suggestions` collection'ından okuyor ama oraya yazan bir ajan henüz yok; öneriler
  şimdilik yalnızca `POST /api/projects/{id}/suggestions/agents` ile elle eklenebiliyor.
- [ ] **codeBeamer önerilerinde "açık" kuralı tahmini** (`backend/app/suggestions/codebeamer.py`,
  `CLOSED_STATUSES`). Kapalı sayılan durum adları (Closed, Done, Resolved...) gerçek sunucuda
  görülmedi; tracker ayarına göre farklı olabilir. Tasarımdaki "TFS'te karşılığı yok / YGÖ
  eşlemesi eksik" süzmesi de yok; şimdilik seçili tracker'lardaki bütün açık maddeler geliyor.
- [ ] **codeBeamer tracker seçiminin arayüzü yok** (`PUT /api/projects/{id}/codebeamer/trackers`).
  Önerilerin okunacağı codeBeamer projesi ve tracker numaraları şimdilik Swagger / curl ile
  giriliyor. Bir proje ayarları ekranı tasarlanınca oraya eklenmeli.
- [ ] **Gece yoğunluğu basit bir tahmin** (`backend/app/processes/night_load.py`). Her bekleyen
  görev başlangıç saatinden itibaren tahmini süresi kadar yer kaplıyor; görevler birbirini
  beklemiyor, üst üste biniyor. Henüz bölünmemiş görevin süresi `.env`'deki sabit
  `DEFAULT_TASK_MINUTES`; yeni görevin grafikte ekleyeceği doluluk da bundan
  (`frontend/src/pages/assign/nightLoad.ts`, `getTaskLoadPoints`). Gerçek zamanlamayı görev
  çalıştırıcısı yapınca hesap ona göre değişecek.

## Bitmiş Görevler (şimdilik sadece arayüz)

Sayfa tasarımdaki gibi çalışıyor ama backend'e bağlı değil; aşağıdakiler sahte ya da kaydedilmiyor.

- [ ] **Görevler, commit'ler ve diff'ler örnek veri** (`frontend/src/pages/completed/completedTasks.ts:70`,
  tasarımdaki 3 görev). Görev çalıştırıcısı commit atmaya başlayınca
  `GET /api/projects/{id}/processes?status=done&status=failed` (liste) ve
  `GET .../processes/{pid}` (ayrıntı) bağlanacak. Commit hash'i, tarih ve diff satırları için
  backend'de ayrıca bir alan ya da endpoint gerekecek. `CompletedTask` tipi korunursa
  bileşenler değişmez.
- [ ] **Push sahte** (`frontend/src/pages/completed/push.ts`, `startFakePush`). Git çıktısı ve
  sonuç tasarımdaki sabit satırlar: başarısız görevin push'u reddedilir, başarılınınki kabul edilir.
  Push endpoint'i, projenin kendi PAT'i ile ve yalnızca `codevo/...` dalına gönderecek şekilde
  yazılınca bağlanacak.
- [ ] **Ajan e-postası ve uzak depo adresi sabit** (`frontend/src/pages/completed/completedTasks.ts:58-62`,
  `AGENT_EMAIL`, `REMOTE_URL`). E-posta görev çalıştırıcının commit ayarlarından, repo adresi
  projenin `git_url` alanından gelmeli.
- [ ] **İnceleme durumu kaydedilmiyor** (`frontend/src/pages/completed/CompletedTasksPage.tsx:58`).
  Hangi commit'lerin açıldığı ve hangi dosyaların kapatıldığı sadece sayfanın state'inde; sayfadan
  çıkınca sıfırlanır. Push onayındaki "henüz açmadınız" uyarısı da buna dayanıyor.

## Test

- [ ] **Otomatik test yok.** Şimdiye kadarki bütün kontroller elle (`curl`, `mongosh`) yapıldı.
  Backend için bir test altyapısı (ör. `pytest`) kurulmalı.
- [ ] **`/api/health`'in 503 dalı hiç denenmedi** (`backend/app/health/router.py:19-21`).
  MongoDB kapalıyken davranışı doğrulanmalı.
- [ ] **TFS ve codeBeamer önerileri yalnızca taklit sunucularla denendi.** TFS önerileri
  (`backend/app/projects/tfs.py`, `list_open_work_items`) küçük bir Azure DevOps taklidiyle,
  codeBeamer önerileri ve tracker kontrolü (`backend/app/suggestions/codebeamer.py`)
  `~/codebeamer-mcp/mock-server.mjs` ile denendi. Gerçek TFS (WIQL, `@project`) ve gerçek
  codeBeamer'ın (`/v3/items/query` cevabının biçimi, durum adları) cevapları doğrulanmalı.
