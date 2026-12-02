# CoDevO — Proje Klasörü (workspace)

Her projenin, o projenin yerel Claude'unun (`claude -p`) çalıştığı kendi klasörü vardır. Bu doküman
klasörün yapısını, ne zaman yazıldığını ve Claude'un bu klasörde nasıl çalıştırılacağını anlatır.

Kod: `backend/app/workspace/`. Yollar yalnızca `paths.py`'de tanımlı.

---

## Klasör yapısı

```
<WORKSPACES_DIR>/
  <proje_id>/
    repo/                              ← git klonu; claude -p burada çalışır (cwd)
      graphify-out/                    ← kod grafiği (.git/info/exclude'da, commit'lenmez)
    claude/                            ← repo DIŞINDA: commit'e giremez, git status'u kirletmez
      mcp.json                         ← azure-devops / codebeamer MCP ayarı (PAT/şifre içerir, izin 600)
      plugin/                          ← projeye özel plugin ("codevo")
        .claude-plugin/plugin.json
        skills/<skill>/SKILL.md        ← yalnızca açık modüller
  _shared/
    plugins/                           ← bütün projelerin ortak plugin'leri
      caveman/
      ponytail/
      superpowers/
```

`WORKSPACES_DIR` `backend/.env`'den gelir (mutlak yol). `<proje_id>` projenin `_id`'sidir.

**Neden `claude/` repo dışında:** İçinde PAT ve şifre var; repoda olsaydı bir commit'le TFS'e
gidebilirdi. Skill'ler de müşterinin reposuna ait değil.

---

## Ne zaman yazılır

| Olay | Ne olur | Kod |
|---|---|---|
| Proje oluşturulur (`POST /api/projects`) | Repo klonlanır → kod grafiği üretilir → `claude/` yazılır → proje DB'ye yazılır. Klon başarısızsa proje kaydedilmez, klasör silinir. | `router.create_project` |
| TFS değişir (`PUT .../tfs`) | `claude/` yeniden yazılır (`mcp.json`'daki azure-devops). | `sync_workspace` |
| Codebeamer değişir (`PUT .../codebeamer`) | `claude/` yeniden yazılır (`mcp.json`'daki codebeamer). | `sync_workspace` |
| Modül açılır / kapanır (`PATCH .../modules/{id}`) | `claude/` yeniden yazılır (skill eklenir / silinir). | `sync_workspace` |
| Gece bir görev başlar (zamanlayıcı) | `repo/`'daki commit'lenmemiş değişiklikler atılır, uzak depo PAT'le indirilir, `codevo/...` dalı açılır, kod grafiği güncellenir; her adımdan sonra codevo adına commit. Push yok. | `runner/process.py` (ayrıntı: `db-design.md` → "Gece nasıl çalışır") |
| Bitmiş Görevler'de push | Görevin dalı projenin PAT'iyle uzak depoya gönderilir. | `POST .../processes/{pid}/push` |

`sync_workspace()` (`backend/app/workspace/sync.py`) her seferinde `mcp.json`'u ve `plugin/`'i
**baştan** yazar. Hangi parçanın değiştiğini takip etmek gerekmez; klasör hep DB'deki son hali gösterir.

---

## 1. Klon (`git.py`)

- `git clone` PAT ile çalışır, ama PAT komut satırına, repo adresine ya da `.git/config`'e yazılmaz.
  Yalnızca o komutun ortam değişkenleriyle verilir (`GIT_CONFIG_COUNT` → `http.extraHeader`).
- Kullanıcının kayıtlı git şifreleri kullanılmaz (`credential.helper` boşaltılır). Her proje
  yalnızca kendi PAT'iyle çalışır.
- Yalnızca `http` / `https` adresleri kabul edilir (`GIT_ALLOW_PROTOCOL`): `file://` ile sunucudaki
  başka bir projenin klasörü klonlanamaz.
- Zaman aşımı 5 dk. Git 2.31+ gerekir.

## 2. MCP ayarı (`mcp_config.py`)

| Sunucu | Ne zaman eklenir | Paket | Ortam değişkenleri |
|---|---|---|---|
| `azure-devops` | `tfs.url` ve `tfs.pat` doluysa | `@tiberriver256/mcp-server-azure-devops@0.2.0` | `AZURE_DEVOPS_ORG_URL` (kurum / koleksiyon adresi), `AZURE_DEVOPS_AUTH_METHOD=pat`, `AZURE_DEVOPS_PAT`, `AZURE_DEVOPS_DEFAULT_PROJECT` |
| `codebeamer` | `codebeamer.username` ve `password` doluysa | `codebeamer-mcp@0.5.2` | `CB_URL` (`.env`'deki `CODEBEAMER_URL`), `CB_USERNAME`, `CB_PASSWORD` |

- İkisi de `npx -y <paket>@<sürüm>` ile çalışır. Sürümler sabit; yükseltmek için `mcp_config.py`'deki
  sabitler değiştirilir. Azure DevOps MCP'si **Node 24+** ister. İlk çalıştırmada npm'den indirilir
  (npm registry'ye ya da şirketin npm aynasına erişim gerekir).
- Bağlantı testi `err` olsa da sunucu eklenir: hata geçici olabilir.
- **GEÇİCİ:** PAT ve şifre `mcp.json`'da düz metin (DB'deki gibi). Dosya izni 600.

## 3. Modül skill'leri (`skills.py`)

- Her **açık** modül için bir `SKILL.md`. Kapalı modüllerin skill'i yazılmaz.
- Üst bilgi (`name`, `description`) `skills.py`'deki `MODULE_SKILLS` tablosundan gelir. Claude skill'i
  ne zaman kullanacağına `description`'a bakarak karar verir.
- Gövde: `project_modules` koleksiyonunda o modülün `md`'si varsa o, yoksa varsayılan şablon
  (`backend/app/workspace/skill_templates/<modül>.md`).
- Plugin'in adı `codevo`; skill'ler Claude'da `codevo:designer`, `codevo:security-reviewer` diye görünür.

| Modül | Skill adı |
|---|---|
| `designer` | `designer` |
| `documenter` | `documenter` |
| `structurer` | `structurer` |
| `tester` | `tester` |
| `deployer` | `deployer` |
| `security_reviewer` | `security-reviewer` |
| `analyzer` | `analyzer` |

## 4. Optimizasyon araçları

### graphify: kod grafiği

Kodu tree-sitter ile ayrıştırıp bir grafik çıkarır. Claude dosyaları tek tek okumak yerine
`graphify query "<soru>"` ile grafiğe sorar; daha az token harcanır.

- **Kurulum** (sunucuda bir kez): `uv tool install --native-tls "graphifyy==0.9.124"`.
  Paketin PyPI adı `graphifyy` (iki y), komutu `graphify`. Python 3.11.5+ ister (uv kendisi bulur).
  `--native-tls`: şirket ağı TLS'i kendi sertifikasıyla açtığı için uv'nin sistem sertifikalarını
  kullanması gerekiyor.
- **Grafik:** Proje oluşturulurken `cd repo && graphify update .` (`graphify.py`). LLM/API kullanmaz.
  `graphify-out/` `.git/info/exclude`'a eklenir. graphify kurulu değilse ya da hata verirse proje yine
  oluşturulur, yalnızca uyarı loglanır.
- **Claude'un grafiği kullanması:** `backend/claude_plugins/graphify/` plugin'i:
  - Oturum başında (`SessionStart`), grafik varsa `rules.md`'deki kuralı Claude'a verir
    ("aramadan önce `graphify query` çalıştır").
  - Arama ve okumalardan önce (`PreToolUse`) `graphify hook-guard` grafiği hatırlatır. Hiçbir aracı engellemez.
- Bilerek **kullanılmayanlar:** graphify'ın kendi `install` / `claude install` komutları repodaki
  `CLAUDE.md` ve `.claude/settings.json`'ı değiştiriyor. Kendi skill'i de doküman/görsel için
  alt ajanlarla dosya içeriklerini modele okutuyor. Bu yüzden ikisi de yok.

### caveman ve ponytail

| Plugin | Ne yapar | `claude -p`'de varsayılan | Kapatmak / açmak |
|---|---|---|---|
| caveman v5.1.0 | Claude'un cevaplarını kısaltır (çıktı token'ı azalır) | **kapalı** (`manual`) | `CAVEMAN_DEFAULT_MODE=caveman` (ya da `ultracave`, `megacave`) ile açılır |
| ponytail v5.3.3 | En sade çözümü zorlar, gereksiz kod yazdırmaz | **açık** (`full`) | `PONYTAIL_DEFAULT_MODE=off` / `lite` / `ultra` |

- **İndirme:** `backend/scripts/fetch_plugins.sh <WORKSPACES_DIR>/_shared/plugins`. Sabit commit'leri
  indirir, `.git`'i siler. Hedef sunucuda GitHub kapalı: betik GitHub'a erişebilen bir makinede
  çalıştırılır, klasör sunucuya kopyalanır.
- caveman'dan kaldırılan skill'ler: "Caveman Cloud" skill'leri (setup, discover, evidence-review,
  manage, optimize, learn) dış bir servise (caveman.so) bağlanıyor. `caveman-compress` ise CLAUDE.md
  gibi dosyaları yeniden yazıp kendi başına Claude çağırıyor.
- **Dikkat:**
  - caveman açıkken Claude'un yazdığı raporlar da kısalır. Kullanıcıya gösterilecek özetler
    üretilen çalıştırmalarda kapalı kalması önerilir.
  - ponytail, kısa yoldan yaptığı yerlere kodda `shortcut: <sınır>, <ne zaman yükseltilmeli>`
    biçiminde yorum bırakır.
  - İkisi de durumlarını `~/.claude/` altına yazar (`.caveman-sessions/`, `.ponytail-active`,
    `ponytail-modes/`, `ponytail-statusline.sh`…) ve `~/.config/ponytail/` kullanır. Bu dosyalar
    bütün projeler için ortak (bkz. TODO.md).

### superpowers

v7.0.2. TDD, sistematik hata ayıklama ve "kanıt göstermeden bitti deme" gibi çalışma disiplini
skill'leri. Her zaman açık. `fetch_plugins.sh` ile caveman ve ponytail'le birlikte indirilir.

- **Kalan skill'ler:** `using-superpowers`, `systematic-debugging`, `test-driven-development`,
  `verification-before-completion`.
- **Kaldırılanlar:** Diğer 11 skill. `claude -p`'de karşıda kullanıcı yok, Claude'un Bash'i ve alt
  ajanı kapalı. Öne çıkanlar: `brainstorming` ve `writing-plans` tasarım/plan dosyasını repoya
  (`docs/superpowers/...`) yazıp kullanıcı onayı bekliyor; bu dosya backend'in commit'iyle müşterinin
  reposuna girerdi. Worktree, merge/push ve alt ajan isteyenler de kaldırıldı. Tam liste ve
  gerekçeler: `backend/scripts/fetch_plugins.sh`.
- **SessionStart hook'u kalır:** Her oturumun başında `using-superpowers`'ı Claude'a verir ("bir
  skill uyuyorsa mutlaka kullan"). Ağa çıkmaz, dosya yazmaz. Metin hâlâ `brainstorming`'den söz
  ediyor ama skill yok. Kullanıcı talimatlarının skill'lerden önce geldiğini de söylüyor; görev
  çalıştırıcısının prompt'u "soru sorma, onay bekleme, repoya plan yazma" diyerek bunu kullanır.
- **Dikkat:** `test-driven-development` ve `verification-before-completion` test çalıştırmak istiyor;
  gece Claude'un test komutu kapalı. Claude komutu deneyip reddedilir ve "doğrulanamadı" der.

---

## Claude'u bu klasörde çalıştırmak

Bütün AI aşamaları (görevi bölme ve gece adımları) Claude'u aynı kurulumla başlatır. Ortak parça
tek yerde: `backend/app/workspace/claude_cli.py` (`project_args`, `claude_env`, `run_claude`). Elle
denemek için karşılığı:

```bash
cd <WORKSPACES_DIR>/<proje_id>/repo
GRAPHIFY_BACKEND=none CAVEMAN_DEFAULT_MODE=off \
claude -p "<prompt>" \
  --setting-sources "" \
  --strict-mcp-config --mcp-config ../claude/mcp.json \
  --permission-prompts none \
  --no-session-persistence \
  --append-system-prompt "<AUTOMATION_NOTE>" \
  --plugin-dir ../claude/plugin \
  --plugin-dir <WORKSPACES_DIR>/_shared/plugins \
  --plugin-dir <CoDevO>/backend/claude_plugins/graphify
```

| Parça | Neden |
|---|---|
| `cd .../repo` | Claude yalnızca bu projenin klonunda çalışır. Okuma ve yazma araçları bu klasörün dışına çıkamaz (denendi: dışarıdaki dosyayı okuma/yazma reddedildi). |
| `--setting-sources ""` | Hiçbir ayar dosyası yüklenmez: ne kullanıcının `~/.claude/settings.json`'u ne de müşteri reposundaki `.claude/settings.json`. Repodaki bir `allow` kuralı (ör. her Bash'e izin) aşağıdaki kısıtlamaları delemez. `--plugin-dir` ile verilen plugin'ler ve hook'ları yine yüklenir (denendi). |
| `--strict-mcp-config --mcp-config ../claude/mcp.json` | Yalnızca bu projenin MCP sunucuları; kullanıcının ya da başka bir projenin MCP'leri yok. |
| `--permission-prompts none` | İzin isteyecek her şey sormadan reddedilir; karşıda cevap verecek kimse yok. |
| `--no-session-persistence` | Oturum diske kaydedilmez; her çalıştırma bağımsız. |
| `--append-system-prompt` | `AUTOMATION_NOTE`: "soru sorma, onay bekleme, plan dosyası yazma, commit/dal/push yapma". superpowers'ın "önce brainstorming" baskısını bastırır (bkz. superpowers). |
| `--plugin-dir ../claude/plugin` | Bu projenin modül skill'leri. |
| `--plugin-dir .../_shared/plugins` | caveman, ponytail ve superpowers (klasördeki her alt klasör bir plugin olarak yüklenir). |
| `--plugin-dir .../claude_plugins/graphify` | graphify kuralı ve hook'ları. |
| `GRAPHIFY_BACKEND=none` | graphify ortamda bir API anahtarı bulsa bile LLM kullanmaz. |
| `CAVEMAN_DEFAULT_MODE=off` | Özetler ve commit mesajları kullanıcıya gösteriliyor; kısaltılmasın. |

`mcp.json` ya da bir plugin klasörü yoksa (ör. bu özellikten önce oluşturulmuş proje) o argüman atlanır.

### Aşamaların araç izinleri

Her aşama ortak argümanlara kendi araçlarını ekler (`--tools`: hangi araçlar var, `--allowedTools`:
hangileri sormadan kullanılabilir, gerisi reddedilir).

| Aşama | Kod | Araçlar |
|---|---|---|
| Görevi bölme | `app/processes/splitter.py` | `Read`, `Grep`, `Glob`, `Skill` + MCP'lerin okuyan araçları. Yazma ve komut yok. |
| Gece adımı | `app/runner/step.py` | Bölmedekiler + `Edit`, `Write` (yalnızca repo içinde, `--permission-mode acceptEdits`) + yalnızca şu komutlar: `git status`, `git diff`, `git log`, `git show`, `graphify query`. |

**MCP'lerin yalnızca okuyan araçları:** Azure DevOps ve Codebeamer MCP'lerinde iş kalemi oluşturan /
güncelleyen, yorum, commit, PR ve pipeline başlatan araçlar da var. Gece kimse bakmadan TFS'i ya da
Codebeamer'ı değiştirmesinler diye yalnızca `get_*`, `list_*`, `search_*` türü araçlara izin verilir.
Liste: `claude_cli.READ_ONLY_MCP_TOOLS`. MCP paket sürümü değişince liste yeniden kontrol edilmeli.

**Hata mesajı:** API hatalarında `claude -p` 1 koduyla çıkar ve asıl mesajı stderr'e değil JSON
cevabın `result` alanına yazar. `run_claude` mesajı oradan alır.

### Doğrulama (2026-12-01)

Test projesinde (TFS + Codebeamer ayarlı, `tester` kapalı) yukarıdaki komutla Claude'a ne gördüğü
soruldu:
- MCP: yalnızca `azure-devops` ve `codebeamer`.
- Skill'ler: `codevo:analyzer`, `codevo:designer`, `codevo:security-reviewer`, `codevo:structurer`
  (`tester` yok), caveman ve ponytail skill'leri. Kullanıcının global plugin'leri yok.
- graphify kuralı oturum başında verilmiş.

superpowers eklendikten sonra aynı komutla (yalnızca `--tools Skill` açıkken) tekrar soruldu:
`superpowers:` önekli yalnızca 4 skill görünüyor (`using-superpowers`, `systematic-debugging`,
`test-driven-development`, `verification-before-completion`). Oturum başında "You have superpowers"
metni geliyor. Önek almayan `code-review`, `simplify` gibi skill'ler Claude Code'un kendi yerleşik
skill'leri; kullanıcının global plugin'leri değil. Not: `--tools ""` verilirse Skill aracı da
kapanır ve Claude skill listesini göremez.
