import { useEffect, useRef, useState } from 'react'
import AppHeader from '../../components/AppHeader'
import NightLoadDialog from './NightLoadDialog'
import { CALMEST_SLOT, NIGHT_HOURS, getTaskLoadPoints } from './nightLoad'
import NightModeCard from './NightModeCard'
import { splitTask } from './splitTask'
import SubtaskPanel from './SubtaskPanel'
import SuggestionsDialog from './SuggestionsDialog'
import { SUGGESTION_COUNT } from './suggestions'
import TaskEditor from './TaskEditor'
import Toast from './Toast'
import './AssignPage.css'

/** Toast'un ekranda kalma süresi (ms). Görevlendir tasarımındaki değer. */
const TOAST_MS = 2600

type AssignPageProps = {
  /** Giriş yapan kullanıcının adı; üst bardaki avatarda gösterilir. */
  username: string
  /** Seçili projenin adı; üst bardaki konum satırında gösterilir. */
  projectName: string
  /** Üst bardaki proje adına tıklanınca çağrılır; proje anasayfasına dönülür. */
  onBackToProject: () => void
  /** "Çıkış yap" butonuna basılınca çağrılır. */
  onLogout: () => void
}

/**
 * Görevlendir sayfası: kullanıcı görevi yazar, CoDevO gece boyunca adım adım yürütür.
 * Değerler Görevlendir tasarımından (Gorevlendir.dc.html).
 */
export default function AssignPage({ username, projectName, onBackToProject, onLogout }: AssignPageProps) {
  // GEÇİCİ: Otonom gece modu sadece bu state'te; sayfadan çıkınca kaybolur, backend'e gitmez.
  // Tasarımdaki gibi açık başlar.
  const [nightMode, setNightMode] = useState(true)
  // Editördeki görev metni. Alt görevler bölümü de bundan beslenecek, bu yüzden sayfada tutuluyor.
  const [taskText, setTaskText] = useState('')
  // "Hemen alt görevlere ayır" anahtarı. Tasarımdaki gibi açık başlar.
  const [splitNow, setSplitNow] = useState(true)
  // Görevin başlangıç saatinin NIGHT_HOURS içindeki sırası. Varsayılan gecenin en sakin saati;
  // yoğunluk grafiği penceresinden değiştirilir.
  const [startSlot, setStartSlot] = useState(CALMEST_SLOT)
  // Yoğunluk grafiği penceresi açık mı?
  const [chartOpen, setChartOpen] = useState(false)
  // Öneri penceresi açık mı?
  const [suggestionsOpen, setSuggestionsOpen] = useState(false)
  // Metin bir öneriden kaç kez dolduruldu; her artışta editör kısa bir süre parlar.
  const [suggestionUseCount, setSuggestionUseCount] = useState(0)

  // Görevin adımlara bölünmüş hâli. State değil, her çizimde metinden ve saatten yeniden hesaplanır;
  // böylece metinle hiçbir zaman ayrışamaz. Alt görevler bölümü ve yoğunluk grafiği bunu kullanır.
  const plan = splitTask(taskText, startSlot)

  // Ekrandaki toast mesajı. null ise toast yok.
  const [toast, setToast] = useState<string | null>(null)
  // Toast'u kapatacak zamanlayıcının kimliği. Ekranda değişmediği için state değil ref.
  const toastTimer = useRef<number | undefined>(undefined)

  // Mesajı gösterir, TOAST_MS sonra kaldırır. Önceki toast hâlâ ekrandaysa süresi baştan başlar.
  function showToast(message: string) {
    window.clearTimeout(toastTimer.current)
    setToast(message)
    toastTimer.current = window.setTimeout(() => setToast(null), TOAST_MS)
  }

  // Sayfa kapanırken bekleyen zamanlayıcı iptal edilir; kapanmış sayfanın state'i değiştirilmez.
  useEffect(() => {
    return () => window.clearTimeout(toastTimer.current)
  }, [])

  // GEÇİCİ: Görev backend'e gönderilmiyor; sadece toast gösteriliyor.
  function handleSubmit() {
    showToast(`Görev kuyruğa eklendi · başlangıç ${NIGHT_HOURS[startSlot]}`)
  }

  // Grafik penceresinde "… saatini kullan"a basılınca: saat uygulanır, pencere kapanır.
  function handleStartTimeConfirm(slot: number) {
    setStartSlot(slot)
    setChartOpen(false)
    showToast(`Başlangıç saati ${NIGHT_HOURS[slot]} olarak ayarlandı`)
  }

  // Öneri penceresinde "Görev yap"a basılınca: açıklama editöre yazılır (eski metnin yerine),
  // pencere kapanır, editör parlar.
  function handleUseSuggestion(description: string) {
    setTaskText(description)
    setSuggestionsOpen(false)
    setSuggestionUseCount((count) => count + 1)
    showToast('Öneri görev editörüne yazıldı')
  }

  return (
    <div className="cv-assign-page">
      <AppHeader
        projectName={projectName}
        pageTitle="Görevlendir"
        onProjectClick={onBackToProject}
        username={username}
        onLogout={onLogout}
      />

      <main className="cv-assign-main">
        {/* Başlık satırı: ikon, başlık ve açıklama; sağda gece modu kartı. */}
        <div className="cv-assign-top">
          <span className="cv-assign-emblem" aria-hidden="true">
            {/* Nişangah (anasayfadaki Görevlendir ikonunun lacivert zemin için beyaz hâli) */}
            <svg width="32" height="32" viewBox="0 0 120 120">
              <circle className="cv-assign-emblem-main" cx="60" cy="60" r="27" fill="none" strokeWidth="8" />
              <circle className="cv-assign-emblem-soft" cx="60" cy="60" r="13" fill="none" strokeWidth="5" />
              <path className="cv-assign-emblem-main" d="M60 16V32M60 88V104M16 60H32M88 60H104" strokeWidth="7" />
              <circle className="cv-assign-emblem-accent" cx="60" cy="60" r="6" />
            </svg>
          </span>
          <div className="cv-assign-heading">
            <h1 className="cv-assign-title">Görevlendir</h1>
            <p className="cv-assign-subtitle">
              Görevi yazın; CoDevO gece boyunca codevo/&lt;zaman&gt; dalında adım adım yürütsün.
            </p>
          </div>
          <NightModeCard on={nightMode} onChange={setNightMode} />
        </div>

        <TaskEditor
          text={taskText}
          onTextChange={setTaskText}
          splitNow={splitNow}
          onSplitNowChange={setSplitNow}
          startSlot={startSlot}
          onOpenStartTime={() => setChartOpen(true)}
          onSubmit={handleSubmit}
          suggestionCount={SUGGESTION_COUNT}
          onOpenSuggestions={() => setSuggestionsOpen(true)}
          highlightCount={suggestionUseCount}
        />

        <SubtaskPanel text={taskText} splitNow={splitNow} startSlot={startSlot} plan={plan} />
      </main>

      {chartOpen && (
        <NightLoadDialog
          initialSlot={startSlot}
          taskLoadPoints={getTaskLoadPoints(splitNow, plan.steps.length, taskText.trim() !== '')}
          onConfirm={handleStartTimeConfirm}
          onClose={() => setChartOpen(false)}
        />
      )}

      {suggestionsOpen && (
        <SuggestionsDialog onUse={handleUseSuggestion} onClose={() => setSuggestionsOpen(false)} />
      )}

      {toast !== null && <Toast message={toast} />}
    </div>
  )
}
