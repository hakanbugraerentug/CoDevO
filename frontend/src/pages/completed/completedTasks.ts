/*
 * Bitmiş Görevler sayfasının veri tipleri ve örnek verisi.
 * Örnekler Bitmiş Görevler tasarımından (BitmisGorevler.dc.html).
 *
 * GEÇİCİ: Görev çalıştırıcı (backend) henüz yok; görevler, commit'ler ve diff'ler buradaki sabit
 * örneklerden geliyor. Endpoint gelince veri oradan okunacak; tipler korunursa bileşenler değişmez.
 */

/** Görevin genel sonucu: ok = bütün adımlar bitti, fail = bir adım başarısız oldu ve görev durdu. */
export type TaskStatus = 'ok' | 'fail'

/**
 * Bir commit'te değişen tek dosya.
 * lines: birleşik diff (unified diff) satırları. Her satırın ilk karakteri satırın türünü söyler:
 *   ' ' bağlam (değişmeyen), '+' eklenen, '-' silinen, '@' hunk başlığı ("@@ -18,9 +19,12 @@ ...").
 */
export type DiffFile = {
  path: string
  /** Dosya bu commit'te mi oluşturuldu? Başlığında "Yeni dosya" rozeti çıkar. */
  isNew?: boolean
  lines: string[]
}

/** Başarısız bir adımın hata bilgisi. */
export type StepFailure = {
  /** Kırmızı kutunun başlığı. Örn. "2 test başarısız oldu, adım durduruldu" */
  title: string
  /** Test çıktısı; satır sonlarıyla olduğu gibi gösterilir. */
  log: string
}

/** Görevin bir adımı (alt görevi). Kod değiştiren her adım bir commit'tir. */
export type TaskStep = {
  title: string
  /** Commit'in kısa hash'i. Commit oluşmadıysa (başarısız adım) "—". */
  hash: string
  /** Örn. "25 Kas 2026 · 01:09" */
  date: string
  /** Boşsa adımda kod değişikliği yoktur; ajan yalnızca kodu incelemiştir. */
  files: DiffFile[]
  /** Varsa adım başarısız olmuştur. */
  failure?: StepFailure
}

export type CompletedTask = {
  id: string
  title: string
  /** Görevin çalıştığı dal. Örn. "codevo/2026-11-25-0100" */
  branch: string
  /** Sekmede gösterilen zaman. Örn. "Bu gece · 01:00" */
  time: string
  /** Görevi veren kişi ya da ajan. */
  requester: string
  status: TaskStatus
  steps: TaskStep[]
}

/** GEÇİCİ: Commit'leri atan ajanın e-postası. Görev çalıştırıcı gelince ayarlardan okunacak. */
export const AGENT_EMAIL = 'codevo@aselsan.com.tr'

/** GEÇİCİ: Push'un gideceği uzak depo. Endpoint gelince projenin kendi repo adresi kullanılacak. */
export const REMOTE_URL = 'https://tfs02.aselsan.com.tr/tfs/DefaultCollection/OrnekProje/_git/ornek-repo'

/** Görevin, kod değiştiren ilk adımının sırası. Hiçbir adım kod değiştirmediyse 0. */
export function firstStepWithChanges(task: CompletedTask): number {
  const index = task.steps.findIndex((step) => step.files.length > 0)
  return index === -1 ? 0 : index
}

/** GEÇİCİ: Tasarımdaki örnek görevler (en yeni en başta). */
export const COMPLETED_TASKS: CompletedTask[] = [
  {
    id: 'gorev-1',
    title: 'Oturum zaman aşımında yönlendirme (TFS #4821)',
    branch: 'codevo/2026-11-25-0100',
    time: 'Bu gece · 01:00',
    requester: 'ad.soyad',
    status: 'ok',
    steps: [
      {
        title: 'Bağlamı yükle: CODEVO.md ve ilgili dosyaları incele',
        hash: '3f1c9a2',
        date: '25 Kas 2026 · 01:02',
        files: [],
      },
      {
        title: 'Oturum süresi kontrolünü düzelt',
        hash: '8b27d4e',
        date: '25 Kas 2026 · 01:09',
        files: [
          {
            path: 'backend/app/auth/session.py',
            lines: [
              '@@ -1,5 +1,6 @@',
              ' from fastapi import HTTPException, Request',
              '+from datetime import datetime',
              ' from .store import store',
              ' ',
              ' ',
              '@@ -18,9 +19,12 @@ def get_current_session(request: Request):',
              '     token = request.cookies.get("session")',
              '     if not token:',
              '         raise HTTPException(status_code=401)',
              '-    session = store.get(token)',
              '-    return session',
              '+    session = store.get(token)',
              '+    if session is None or session.expires_at < datetime.utcnow():',
              '+        store.delete(token)',
              '+        raise HTTPException(status_code=401, detail="session_expired")',
              '+    return session',
              ' ',
              ' ',
              ' def refresh_session(token: str):',
            ],
          },
          {
            path: 'backend/app/auth/store.py',
            lines: [
              '@@ -14,6 +14,9 @@ class SessionStore:',
              '     def get(self, token):',
              '         return self._data.get(token)',
              ' ',
              '+    def delete(self, token):',
              '+        self._data.pop(token, None)',
              '+',
              '     def put(self, token, **fields):',
              '         self._data[token] = Session(**fields)',
            ],
          },
          {
            path: 'backend/app/config.py',
            lines: [
              '@@ -7,4 +7,4 @@ class Settings(BaseSettings):',
              '     app_name: str = "codevo-demo"',
              '-    session_ttl_minutes: int = 600',
              '+    session_ttl_minutes: int = 60',
              '     log_level: str = "INFO"',
            ],
          },
        ],
      },
      {
        title: 'İstemcide 401 yanıtında giriş sayfasına yönlendir',
        hash: 'c41e07b',
        date: '25 Kas 2026 · 01:16',
        files: [
          {
            path: 'frontend/src/api/client.js',
            lines: [
              '@@ -9,8 +9,17 @@ const client = axios.create({',
              '   withCredentials: true,',
              ' });',
              ' ',
              '-export default client;',
              '+client.interceptors.response.use(',
              '+  (res) => res,',
              '+  (err) => {',
              '+    if (err.response?.status === 401) {',
              '+      window.location.assign("/login?reason=expired");',
              '+    }',
              '+    return Promise.reject(err);',
              '+  }',
              '+);',
              '+',
              '+export default client;',
            ],
          },
          {
            path: 'frontend/src/pages/Login.jsx',
            lines: [
              '@@ -12,7 +12,12 @@ export default function Login() {',
              '   const [user, setUser] = useState("");',
              '+  const expired = new URLSearchParams(location.search).get("reason") === "expired";',
              ' ',
              '   return (',
              '     <form onSubmit={submit}>',
              '+      {expired && (',
              '+        <p className="form-error">Oturumunuzun süresi doldu, tekrar giriş yapın.</p>',
              '+      )}',
              '       <label htmlFor="user">Kullanıcı adı</label>',
            ],
          },
        ],
      },
      {
        title: 'Birim testlerini yaz',
        hash: 'e9a5310',
        date: '25 Kas 2026 · 01:23',
        files: [
          {
            path: 'backend/tests/test_session.py',
            isNew: true,
            lines: [
              '@@ -0,0 +1,13 @@',
              '+from datetime import datetime, timedelta',
              '+import pytest',
              '+from fastapi import HTTPException',
              '+from app.auth.session import get_current_session',
              '+',
              '+',
              '+def test_expired_session_returns_401(fake_request, store):',
              '+    store.put("t1", expires_at=datetime.utcnow() - timedelta(minutes=1))',
              '+    req = fake_request(cookies={"session": "t1"})',
              '+    with pytest.raises(HTTPException) as exc:',
              '+        get_current_session(req)',
              '+    assert exc.value.detail == "session_expired"',
              '+    assert store.get("t1") is None',
            ],
          },
          {
            path: 'backend/tests/conftest.py',
            lines: [
              '@@ -1,4 +1,10 @@',
              ' import pytest',
              '+from app.auth.store import SessionStore',
              ' ',
              ' ',
              '+@pytest.fixture',
              '+def store():',
              '+    return SessionStore()',
              '+',
              '+',
              ' @pytest.fixture',
            ],
          },
        ],
      },
      {
        title: 'Değişiklikleri özetle, Görev Raporu’na ekle',
        hash: '1d0b6fe',
        date: '25 Kas 2026 · 01:30',
        files: [
          {
            path: 'docs/CHANGELOG.md',
            lines: [
              '@@ -1,4 +1,8 @@',
              ' # Değişiklik günlüğü',
              ' ',
              '+## [Yayınlanmadı]',
              '+- Süresi dolan oturumlar artık 401 `session_expired` döndürüyor.',
              '+- İstemci 401 yanıtında giriş sayfasına yönlendiriyor.',
              '+',
              ' ## 1.4.0',
              ' - Rapor ekranı yenilendi.',
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'gorev-2',
    title: 'Rapor servisine sayfalama ekle (TFS #4790)',
    branch: 'codevo/2026-11-24-0215',
    time: 'Dün · 02:15',
    requester: 'Otonom gece modu',
    status: 'ok',
    steps: [
      {
        title: 'Liste uç noktasına sayfalama parametreleri ekle',
        hash: '5aa0c13',
        date: '24 Kas 2026 · 02:17',
        files: [
          {
            path: 'backend/app/routers/reports.py',
            lines: [
              '@@ -22,7 +22,12 @@ router = APIRouter(prefix="/reports")',
              ' @router.get("/")',
              '-def list_reports(db: Session = Depends(get_db)):',
              '-    return db.query(Report).all()',
              '+def list_reports(',
              '+    page: Pagination = Depends(),',
              '+    db: Session = Depends(get_db),',
              '+):',
              '+    q = db.query(Report).order_by(Report.created_at.desc())',
              '+    return paginate(q, page.page, page.size)',
              ' ',
              ' ',
              ' @router.get("/{report_id}")',
            ],
          },
          {
            path: 'backend/app/utils/paginate.py',
            isNew: true,
            lines: [
              '@@ -0,0 +1,7 @@',
              '+def paginate(query, page: int, size: int):',
              '+    total = query.count()',
              '+    items = query.offset((page - 1) * size).limit(size).all()',
              '+    return {',
              '+        "items": items, "page": page, "size": size,',
              '+        "total": total,',
              '+    }',
            ],
          },
        ],
      },
      {
        title: 'Sorgu parametrelerini doğrula',
        hash: '0e7f2b9',
        date: '24 Kas 2026 · 02:24',
        files: [
          {
            path: 'backend/app/schemas/pagination.py',
            isNew: true,
            lines: [
              '@@ -0,0 +1,6 @@',
              '+from pydantic import BaseModel, Field',
              '+',
              '+',
              '+class Pagination(BaseModel):',
              '+    page: int = Field(1, ge=1)',
              '+    size: int = Field(20, ge=1, le=100)',
            ],
          },
        ],
      },
      {
        title: 'API dokümantasyonunu güncelle',
        hash: 'b3d81e4',
        date: '24 Kas 2026 · 02:31',
        files: [
          {
            path: 'docs/api/reports.md',
            lines: [
              '@@ -5,4 +5,7 @@',
              ' ## GET /reports',
              '-Tüm raporları döndürür.',
              '+Raporları sayfalı döndürür.',
              '+',
              '+- `page` (varsayılan 1)',
              '+- `size` (varsayılan 20, en fazla 100)',
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'gorev-3',
    title: 'Bağımlılık güvenlik güncellemesi (Security ajanı)',
    branch: 'codevo/2026-11-23-2330',
    time: 'Pzt · 23:30',
    requester: 'Security ajanı',
    status: 'fail',
    steps: [
      {
        title: 'Bağımlılık sürümlerini yükselt',
        hash: '7c2e5d0',
        date: '23 Kas 2026 · 23:32',
        files: [
          {
            path: 'backend/requirements.txt',
            lines: [
              '@@ -3,6 +3,6 @@',
              ' fastapi==0.110.0',
              '-pydantic==1.10.13',
              '-requests==2.28.1',
              '+pydantic==2.6.4',
              '+requests==2.31.0',
              ' uvicorn==0.29.0',
            ],
          },
          {
            path: 'backend/requirements-dev.txt',
            lines: ['@@ -1,3 +1,3 @@', '-pytest==7.2.0', '+pytest==8.1.1', ' httpx==0.27.0'],
          },
        ],
      },
      {
        title: 'Kırılan çağrıları yeni sürüme uyarla',
        hash: 'a91f4c7',
        date: '23 Kas 2026 · 23:39',
        files: [
          {
            path: 'backend/app/schemas/report.py',
            lines: [
              '@@ -10,6 +10,6 @@ class Report(BaseModel):',
              '     title: str',
              '     created_at: datetime',
              ' ',
              '-    class Config:',
              '-        orm_mode = True',
              '+    model_config = ConfigDict(from_attributes=True)',
            ],
          },
          {
            path: 'backend/app/schemas/user.py',
            lines: [
              '@@ -8,5 +8,4 @@ class User(BaseModel):',
              '     email: str',
              ' ',
              '-    class Config:',
              '-        orm_mode = True',
              '+    model_config = ConfigDict(from_attributes=True)',
            ],
          },
        ],
      },
      {
        title: 'Testleri çalıştır ve sonuçları doğrula',
        hash: '—',
        date: '23 Kas 2026 · 23:46',
        files: [],
        failure: {
          title: '2 test başarısız oldu, adım durduruldu',
          log: [
            "FAILED tests/test_reports.py::test_export_csv - AttributeError: 'Report' object has no attribute 'dict'",
            "FAILED tests/test_reports.py::test_export_pdf - AttributeError: 'Report' object has no attribute 'dict'",
            '2 failed, 41 passed in 6.12s',
          ].join('\n'),
        },
      },
    ],
  },
]
