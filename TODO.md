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
  Gece çalıştırıcısı onu kullanmıyor: kuyruktaki görev, mod kapalı da olsa saati gelince çalışır.
  Açıkken "görev verilmese de en uygun görevi seçme" yazılmadı. Öneri: TFS'te codevo'ya atanmış
  iş kalemleri (`backend/app/projects/tfs.py`'deki WIQL'e `[System.AssignedTo]` filtresi).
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
  (`frontend/src/pages/assign/nightLoad.ts`, `getTaskLoadPoints`). Gece çalıştırıcısı ise bir
  projede görevleri sırayla, toplamda en fazla `AGENT_PARALLEL_RUNS` görevi aynı anda çalıştırıyor
  (`backend/app/runner/scheduler.py`); grafik bunu hesaba katmıyor.

## Gece çalıştırıcısı

Kod: `backend/app/runner/`. Akış: `backend/docs/db-design.md` → "Gece nasıl çalışır".

- [ ] **Ağdaki içerik filtresi `<script src=…>` içeren istekleri engelliyor (ortam).** Bu geliştirme
  makinesinde `claude -p`'ye giden istekte `<script src="...">` gibi bir HTML satırı varsa API
  `403 Attention` dönüyor ("Failed to authenticate" diye görünür); düz metin geçiyor (2026-12-01,
  `/login` sonrası da aynı). Bu yüzden HTML dosyası okuyan adımlar başarısız oluyor (MyChess'te
  "TFS #1: Rook Moves" görevinin 6. adımı). Kodla ilgili değil; hedef sunucunun ağında ayrıca
  denenmeli, gerekirse ağ ekibine bildirilmeli.
- [ ] **Gece adımlarında test ve derleme çalışmıyor** (`backend/app/runner/step.py`,
  `ALLOWED_COMMANDS`). Karar gereği Claude yalnızca okuyan git komutlarını ve `graphify query`'yi
  çalıştırabiliyor. superpowers'ın `test-driven-development` ve `verification-before-completion`
  skill'leri test çalıştırmak istiyor; Claude reddedilip "doğrulanamadı" diyor. Proje başına bir
  test komutu alanı eklenirse yalnızca o komuta izin verilebilir.
- [ ] **Yarıda kalan görevler tek sunucu süreci varsayımıyla toparlanıyor**
  (`backend/app/runner/scheduler.py`, `recover_interrupted_runs`). Açılışta `running`'de kalan bütün
  görevler `failed` yapılıyor. Birden çok worker ile çalışılırsa biri açılırken diğerinin süren
  görevini de yarıda kalmış sayar; "projede aynı anda tek görev" kuralı da süreç içinde tutuluyor.
- [ ] **Saati geçmiş görev gündüz de çalışır.** Sunucu gece kapalıysa saati geçmiş görevler açılır
  açılmaz başlar. Yalnızca gece saatlerinde başlatmak istenirse zamanlayıcıya bir saat kontrolü eklenmeli.
- [ ] **MCP'lerin "yalnızca okuyan araçlar" listesi elle tutuluyor**
  (`backend/app/workspace/claude_cli.py`, `READ_ONLY_MCP_TOOLS`). `mcp_config.py`'deki paket sürümleri
  değişince araç adları yeniden kontrol edilmeli; yeni bir okuma aracı listede yoksa Claude onu
  kullanamaz (reddedilir).
- [ ] **Çalışan görev iptal edilemiyor.** `POST .../cancel` yalnızca bekleyen görevi iptal ediyor;
  süren bir görevi durdurmanın yolu yok (sunucuyu yeniden başlatmak dışında).

## Bitmiş Görevler

Sayfa backend'e bağlı: görevler, commit'ler, diff'ler ve push gerçek. Aşağıdakiler eksik.

- [ ] **Bütün bitmiş görevler ve diff'leri sayfa açılırken yükleniyor**
  (`frontend/src/pages/completed/completedTasksApi.ts`, `fetchCompletedTasks`). Sekmelerdeki +/-
  sayıları ve onay penceresindeki commit sayısı diff'lerden hesaplandığı için hepsi gerekiyor.
  Sayfalama yok; çok büyük diff'ler de kesilmeden geliyor (`GET .../commits`). Görevler çoğalınca
  sayılar `sub_tasks[].additions/deletions`'tan alınıp diff'ler yalnızca seçili görev için yüklenmeli.
- [ ] **Push hatasının nedeni genel görünüyor.** 409 cevabının nedeni (ör. "Gönderilecek commit yok")
  yerine "HTTP 409" yazıyor; `apiRequest` cevabın gövdesini okumuyor (bkz. "Frontend uyumu").
  Commit'i olmayan görevde Pushla butonu da açık; backend 409 ile reddediyor.
- [ ] **İnceleme durumu kaydedilmiyor** (`frontend/src/pages/completed/CompletedTasksPage.tsx`).
  Hangi commit'lerin açıldığı ve hangi dosyaların kapatıldığı sadece sayfanın state'inde; sayfadan
  çıkınca sıfırlanır. Push onayındaki "henüz açmadınız" uyarısı da buna dayanıyor.
- [ ] **Push sırasında git çıktısı akmıyor.** İstek sürerken yalnızca komut satırı görünüyor; git'in
  çıktısı push bitince bir kerede geliyor (`frontend/src/pages/completed/push.ts`).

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
