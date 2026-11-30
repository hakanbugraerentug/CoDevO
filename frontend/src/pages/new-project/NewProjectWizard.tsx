import { useEffect, useRef, useState, type AnimationEvent, type CSSProperties, type FormEvent } from 'react'
import Logo from '../../components/Logo'
import { getRepoNameFromUrl } from './gitUrl'
import { MODULE_QUESTIONS } from './newProjectSteps'
import WizardField from './WizardField'
import './NewProjectWizard.css'

/** Bir adımın başlık bilgisi: üstteki küçük yazı ve büyük başlık (ya da soru). */
type StepHeading = {
  overline: string
  title: string
}

/** Anketin adımları: önce 3 sabit adım, ardından her modül için bir soru. */
const STEPS: StepHeading[] = [
  { overline: 'Proje', title: 'Projenin adı ne?' },
  { overline: 'Entegrasyon · TFS', title: 'TFS bağlantı bilgileri' },
  { overline: 'Entegrasyon · Codebeamer', title: 'Codebeamer' },
  ...MODULE_QUESTIONS.map((module, index) => ({
    overline: `Modül ${index + 1}/${MODULE_QUESTIONS.length} · ${module.title}`,
    title: module.question,
  })),
]

type NewProjectWizardProps = {
  /** "Yeni proje" butonunun ekrandaki orta noktası (px). Lacivert daire buradan büyür, buraya küçülür. */
  origin: { x: number; y: number }
  /** Anket kapanınca, kapanış animasyonu bittikten sonra çağrılır. */
  onClose: () => void
}

/**
 * Yeni proje anketi: "Yeni proje" butonundan büyüyen lacivert bir katmanda,
 * adım adım proje bilgilerini toplar.
 * Şimdilik proje adı ve TFS adımları dolu; modül soruları ve proje oluşturma sonraki alt görevlerde.
 */
export default function NewProjectWizard({ origin, onClose }: NewProjectWizardProps) {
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

  // Repo adı ayrıca sorulmaz; repo adresinin son parçasından türetilir.
  const repoName = getRepoNameFromUrl(gitUrl)

  const isFirst = step === 0
  const isLast = step === STEPS.length - 1
  const current = STEPS[step]

  // Gösterilen adımın cevabı tamam mı? Tamam değilse "İleri" devre dışı kalır.
  //   0: proje adı boş olmamalı
  //   1: repo adresinden bir ad çıkabilmeli ve PAT boş olmamalı
  //   diğerleri: şimdilik sorulacak bir şey yok
  let canGoNext = true
  if (step === 0) {
    canGoNext = name.trim() !== ''
  } else if (step === 1) {
    canGoNext = repoName !== '' && tfsPat.trim() !== ''
  }

  // Katman açılınca ve her adım değişince odak katmanın içinde kalmalı, yoksa klavyeyle devam edilemez.
  // Adımın bir alanı kendini zaten odakladıysa (autoFocus) dokunmayız. Odaklanacak alanı olmayan
  // adımlarda (Codebeamer) önceki adımın odaklı alanı kaldırıldığı için odak sayfaya (body) düşer;
  // o zaman odak "İleri"ye geçer, Enter ile devam edilir. "İleri" devre dışıysa katmanın kendisine geçer.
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
  }, [step])

  function close() {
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
    // Son adımda proje oluşturulacak; o kısım sonraki alt görevde.
    if (!isLast) {
      setStep(step + 1)
    }
  }

  // Adımın başlığının altındaki içerik. Modül soruları sonraki alt görevde eklenecek.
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
        <button className="cv-np-cancel" type="button" onClick={close}>
          <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
          </svg>
          Vazgeç
        </button>
      </header>

      {/* noValidate: tarayıcının kendi uyarı balonlarını kapatır, kontrolü canGoNext ile biz yapıyoruz. */}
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
          <span className="cv-np-overline">{current.overline}</span>
          <h2 id="cv-np-title" className="cv-np-title">
            {current.title}
          </h2>
          {stepContent && <div className="cv-np-fields">{stepContent}</div>}
        </div>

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
    </div>
  )
}
