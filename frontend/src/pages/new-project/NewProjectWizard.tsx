import { useEffect, useRef, useState, type AnimationEvent, type CSSProperties, type FormEvent } from 'react'
import BrandLoader from '../../components/BrandLoader'
import Logo from '../../components/Logo'
import ModuleIcon from '../home/ModuleIcon'
import type { ProjectRef } from '../projects/projects'
import { getRepoNameFromUrl } from './gitUrl'
import ModuleChoiceGroup from './ModuleChoiceGroup'
import { createProject, type ProjectCreateRequest } from './newProjectApi'
import { MODULE_QUESTIONS, type BackendModuleId, type ModuleChoice } from './newProjectSteps'
import WizardField from './WizardField'
import './NewProjectWizard.css'

/** Bir adımın başlık bilgisi: üstteki küçük yazı ve büyük başlık (ya da soru). */
type StepHeading = {
  overline: string
  title: string
}

/** Anketin modüllerden önceki sabit adımları: proje adı, TFS, Codebeamer. */
const FIXED_STEPS: StepHeading[] = [
  { overline: 'Proje', title: 'Projenin adı ne?' },
  { overline: 'Entegrasyon · TFS', title: 'TFS bağlantı bilgileri' },
  { overline: 'Entegrasyon · Codebeamer', title: 'Codebeamer' },
]

/** İlk modül sorusunun adım sırası. Sabit adımlardan hemen sonra gelir. */
const FIRST_MODULE_STEP = FIXED_STEPS.length

/** Anketin bütün adımları: önce sabit adımlar, ardından her modül için bir soru. */
const STEPS: StepHeading[] = [
  ...FIXED_STEPS,
  ...MODULE_QUESTIONS.map((module, index) => ({
    overline: `Modül ${index + 1}/${MODULE_QUESTIONS.length} · ${module.title}`,
    title: module.question,
  })),
]

/**
 * Proje oluşturulurken yükleme ekranının en az görüneceği süre (ms).
 * İstek çok hızlı dönse bile ekran bir anlık yanıp sönmesin diye.
 */
const MIN_LOADING_MS = 1500

/** Verilen süre kadar bekleyen bir Promise. */
function wait(ms: number) {
  return new Promise<void>((resolve) => setTimeout(resolve, ms))
}

type NewProjectWizardProps = {
  /** "Yeni proje" butonunun ekrandaki orta noktası (px). Lacivert daire buradan büyür, buraya küçülür. */
  origin: { x: number; y: number }
  /** Giriş yapan kullanıcının adı; proje oluşturma isteğinde kimlik olarak gönderilir. */
  username: string
  /** Anket kapanınca, kapanış animasyonu bittikten sonra çağrılır. */
  onClose: () => void
  /** Proje oluşturulunca, oluşan projeyle çağrılır. */
  onCreated: (project: ProjectRef) => void
}

/**
 * Yeni proje anketi: "Yeni proje" butonundan büyüyen lacivert bir katmanda,
 * adım adım proje bilgilerini toplar. Son adımda projeyi oluşturur (POST /api/projects);
 * istek sürerken yükleme ekranı gösterir.
 */
export default function NewProjectWizard({ origin, username, onClose, onCreated }: NewProjectWizardProps) {
  // Gösterilen adımın sırası (0'dan başlar).
  const [step, setStep] = useState(0)
  // true olunca daire butona doğru küçülür; animasyon bitince onClose çağrılır.
  const [closing, setClosing] = useState(false)
  const dialogRef = useRef<HTMLDivElement>(null)
  const nextButtonRef = useRef<HTMLButtonElement>(null)

  // Anketin cevapları. Adımlar arasında gidip gelince kaybolmasınlar diye burada tutulur.
  const [name, setName] = useState('')
  const [gitUrl, setGitUrl] = useState('')
  const [tfsPat, setTfsPat] = useState('')
  // Modül id'si → seçilen seçenek. Partial: henüz cevaplanmamış modüller listede yoktur.
  const [moduleChoices, setModuleChoices] = useState<Partial<Record<BackendModuleId, ModuleChoice>>>({})

  // true iken proje oluşturma isteği sürüyor; form yerine yükleme ekranı görünür.
  const [creating, setCreating] = useState(false)
  // İstek başarısız olursa son adımda gösterilen mesaj. Boşsa mesaj yok.
  const [error, setError] = useState('')

  // Repo adı ayrıca sorulmaz; repo adresinin son parçasından türetilir.
  const repoName = getRepoNameFromUrl(gitUrl)

  const isFirst = step === 0
  const isLast = step === STEPS.length - 1
  const current = STEPS[step]
  // Gösterilen adım bir modül sorusuysa o soru, değilse undefined.
  const moduleQuestion = step >= FIRST_MODULE_STEP ? MODULE_QUESTIONS[step - FIRST_MODULE_STEP] : undefined

  // Gösterilen adımın cevabı tamam mı? Tamam değilse "İleri" devre dışı kalır.
  //   proje adı:    boş olmamalı
  //   TFS:          repo adresinden bir ad çıkabilmeli ve PAT boş olmamalı
  //   Codebeamer:   sorulacak bir şey yok
  //   modül soruları: bir seçenek seçilmiş olmalı
  let canGoNext = true
  if (step === 0) {
    canGoNext = name.trim() !== ''
  } else if (step === 1) {
    canGoNext = repoName !== '' && tfsPat.trim() !== ''
  } else if (moduleQuestion) {
    canGoNext = moduleChoices[moduleQuestion.id] !== undefined
  }

  // Katman açılınca, her adım değişince ve yükleme ekranı açılıp kapanınca odak katmanın içinde kalmalı,
  // yoksa klavyeyle devam edilemez. Adımın bir alanı kendini zaten odakladıysa (autoFocus) dokunmayız.
  // Odaklı eleman ekrandan kaldırıldıysa (önceki adımın alanı, yükleme ekranına geçince "İleri")
  // odak sayfaya (body) düşer; o zaman odak "İleri"ye geçer, Enter ile devam edilir.
  // "İleri" yoksa (yükleme ekranı) ya da devre dışıysa katmanın kendisine geçer.
  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog || dialog.contains(document.activeElement)) {
      return
    }
    const nextButton = nextButtonRef.current
    if (nextButton && !nextButton.disabled) {
      nextButton.focus()
    } else {
      dialog.focus()
    }
  }, [step, creating])

  function close() {
    // İstek gönderildikten sonra vazgeçilemez: kapatılsa da proje backend'de oluşur.
    if (creating) {
      return
    }
    // "Hareketi azalt" açıksa kapanış animasyonu çalışmaz, bitiş olayı da gelmez; doğrudan kapat.
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      onClose()
      return
    }
    setClosing(true)
  }

  // Esc tuşu "Vazgeç" ile aynı işi yapar.
  // Bağımlılık listesi yok: her çizimden sonra dinleyici yenilenir, böylece hep güncel close() çağrılır.
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        close()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  })

  // "İleri" butonu formun gönder butonu; bir alanda Enter'a basmak da buraya gelir.
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    // Tarayıcının formu gönderip sayfayı yeniden yüklemesini engelle.
    event.preventDefault()
    if (!canGoNext) {
      return
    }
    if (isLast) {
      submitProject()
    } else {
      setStep(step + 1)
    }
  }

  // Son adım: cevaplardan istek gövdesi kurulur ve proje oluşturulur.
  async function submitProject() {
    // Her modül adımı seçim yapılmadan geçilemediği için buraya gelindiğinde 7 cevap da vardır.
    // Boş bir nesneyle başlayıp döngüde dolduruyoruz; dolu olacağını TypeScript'e "as" ile söylüyoruz.
    // Yine de bir cevap eksikse istek gönderilmez.
    const modules = {} as Record<BackendModuleId, ModuleChoice>
    for (const question of MODULE_QUESTIONS) {
      const choice = moduleChoices[question.id]
      if (choice === undefined) {
        return
      }
      modules[question.id] = choice
    }

    // GEÇİCİ: PAT (tfsPat) ankette soruluyor ama gönderilmiyor; POST /api/projects entegrasyon
    // bilgisi almıyor (backend/app/projects/router.py). Entegrasyon endpoint'i gelince gönderilecek.
    const request: ProjectCreateRequest = {
      title: name.trim(),
      git_repo_name: repoName,
      git_url: gitUrl.trim(),
      modules,
    }

    setError('')
    setCreating(true)
    // En kısa yükleme süresi istekle aynı anda başlar; sonuç başarılı da olsa hatalı da olsa
    // bu süre dolmadan yükleme ekranı kapanmaz. (Promise.all kullanılmadı: istek hata verince
    // süreyi beklemeden hemen hata fırlatır, ekran bir an görünüp kaybolur.)
    const minimumLoading = wait(MIN_LOADING_MS)
    try {
      const project = await createProject(username, request)
      await minimumLoading
      onCreated(project)
    } catch {
      await minimumLoading
      setCreating(false)
      setError('Proje oluşturulamadı. Lütfen tekrar deneyin.')
    }
  }

  // Adımın başlığının altındaki içerik. Codebeamer adımında içerik yok.
  let stepContent = null
  if (step === 0) {
    stepContent = (
      <WizardField
        id="cv-np-name"
        label="Proje adı"
        placeholder="Örn. Proje Alfa"
        value={name}
        onChange={setName}
        autoFocus
      />
    )
  } else if (step === 1) {
    let repoHint = 'Repo adı bu adresin son parçasından alınır.'
    if (repoName !== '') {
      repoHint = `Repo adı: ${repoName}`
    } else if (gitUrl.trim() !== '') {
      repoHint = 'Bu adresten repo adı çıkarılamadı. Örn. https://tfs…/_git/proje-alfa'
    }

    stepContent = (
      <>
        <WizardField
          id="cv-np-git-url"
          type="url"
          label="Git repo adresi"
          placeholder="https://tfs…/_git/proje-alfa"
          value={gitUrl}
          onChange={setGitUrl}
          hint={repoHint}
          autoFocus
        />
        <WizardField
          id="cv-np-pat"
          type="password"
          label="Kişisel erişim anahtarı (PAT)"
          value={tfsPat}
          onChange={setTfsPat}
          autoComplete="off"
        />
      </>
    )
  } else if (moduleQuestion) {
    // Her modülün radyo grubu ayrı bir ad taşır; böylece adımlar arasında seçimler karışmaz.
    stepContent = (
      <ModuleChoiceGroup
        name={`cv-np-module-${moduleQuestion.id}`}
        labelledBy="cv-np-title"
        value={moduleChoices[moduleQuestion.id]}
        // State doğrudan değiştirilmez: önceki cevaplar kopyalanır, bu modülün cevabı eklenir ya da değiştirilir.
        onChange={(choice) => setModuleChoices({ ...moduleChoices, [moduleQuestion.id]: choice })}
      />
    )
  }

  function handleAnimationEnd(event: AnimationEvent<HTMLDivElement>) {
    // İçerideki animasyonların (adım geçişi vb.) bitiş olayı da buraya kadar kabarır.
    // Sadece katmanın kendi animasyonu bittiğinde ve kapanıyorsak kapat.
    if (event.target === event.currentTarget && closing) {
      onClose()
    }
  }

  // Dairenin merkezi CSS değişkenleriyle verilir (NewProjectWizard.css'teki animasyonlar kullanır).
  // TypeScript'in CSSProperties tipi "--" ile başlayan özel değişkenleri tanımadığı için tip dönüşümü gerekiyor.
  const originStyle = {
    '--cv-np-x': `${origin.x}px`,
    '--cv-np-y': `${origin.y}px`,
  } as CSSProperties

  return (
    <div
      ref={dialogRef}
      className={closing ? 'cv-np cv-np-closing' : 'cv-np'}
      style={originStyle}
      role="dialog"
      aria-modal="true"
      aria-labelledby="cv-np-title"
      tabIndex={-1}
      onAnimationEnd={handleAnimationEnd}
    >
      <header className="cv-np-top">
        <Logo />
        {/* İstek sürerken vazgeçilemez (bkz. close), buton gizlenir. */}
        {!creating && (
          <button className="cv-np-cancel" type="button" onClick={close}>
            <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
            </svg>
            Vazgeç
          </button>
        )}
      </header>

      {creating ? (
        <div className="cv-np-loading">
          <BrandLoader title={name.trim()} caption="Proje oluşturuluyor" />
        </div>
      ) : (
        // noValidate: tarayıcının kendi uyarı balonlarını kapatır, kontrolü canGoNext ile biz yapıyoruz.
        <form className="cv-np-body" onSubmit={handleSubmit} noValidate>
          <div className="cv-np-progress">
            <span className="cv-np-progress-label">
              Adım {step + 1} / {STEPS.length}
            </span>
            <div className="cv-np-progress-track">
              <div className="cv-np-progress-fill" style={{ width: `${((step + 1) / STEPS.length) * 100}%` }} />
            </div>
          </div>

          {/*
            key={step}: adım değişince bu blok yeniden oluşturulur. Böylece giriş animasyonu
            her adımda tekrar oynar ve adımın ilk alanı (autoFocus) yeniden odaklanır.
          */}
          <div key={step} className="cv-np-step">
            {moduleQuestion && (
              <span className="cv-np-module-icon">
                <ModuleIcon id={moduleQuestion.iconId} />
              </span>
            )}
            <span className="cv-np-overline">{current.overline}</span>
            <h2 id="cv-np-title" className="cv-np-title">
              {current.title}
            </h2>
            {stepContent && <div className="cv-np-fields">{stepContent}</div>}
          </div>

          {/* role="alert": mesaj çıkınca ekran okuyucu hemen okur. */}
          {error && (
            <p className="cv-np-error" role="alert">
              {error}
            </p>
          )}

          <div className="cv-np-actions">
            {!isFirst && (
              <button className="cv-np-back" type="button" onClick={() => setStep(step - 1)}>
                <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    d="M19 12H5M11 6l-6 6 6 6"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
                Geri
              </button>
            )}
            <button ref={nextButtonRef} className="cv-np-next" type="submit" disabled={!canGoNext}>
              {isLast ? 'Projeyi oluştur' : 'İleri'}
              <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  d="M5 12h14M13 6l6 6-6 6"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>
          </div>
        </form>
      )}
    </div>
  )
}
