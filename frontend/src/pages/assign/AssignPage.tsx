import { useEffect, useRef, useState } from 'react'
import AppHeader from '../../components/AppHeader'
import NightLoadDialog from './NightLoadDialog'
import { NIGHT_HOURS, getTaskLoadPoints } from './nightLoad'
import { fetchNightLoad, type NightLoad } from './nightLoadApi'
import NightModeCard from './NightModeCard'
import { fetchNightMode, saveNightMode } from './nightModeApi'
import { createProcess, fetchProcess, formatStartAt, type Process, type ProcessSource } from './processesApi'
import SubtaskPanel from './SubtaskPanel'
import SuggestionsDialog from './SuggestionsDialog'
import type { Suggestion, SuggestionSourceId } from './suggestionsApi'
import TaskEditor from './TaskEditor'
import Toast from './Toast'
import { countSuggestions, useSuggestions } from './useSuggestions'
import './AssignPage.css'

/** Toast'un ekranda kalma süresi (ms). Görevlendir tasarımındaki değer. */
const TOAST_MS = 2600

/** Claude görevi bölerken backend'e kaç ms'de bir "bitti mi?" diye sorulur. */
const SPLIT_POLL_MS = 2000

/** Gece yoğunluğu gelene kadar (ya da okunamazsa) seçili başlangıç saati: 01:00 (tasarımdaki). */
const FALLBACK_SLOT = NIGHT_HOURS.indexOf('01:00')

type AssignPageProps = {
  /** Giriş yapan kullanıcının adı; üst bardaki avatarda gösterilir, isteklerde kimlik olarak gider. */
  username: string
  /** Seçili projenin id'si; görevler bu projeye eklenir. */
  projectId: string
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
export default function AssignPage({ username, projectId, projectName, onBackToProject, onLogout }: AssignPageProps) {
  // Otonom gece modu; projenin ayarı. Sayfa açılınca backend'den okunur (aşağıdaki effect),
  // o gelene kadar tasarımdaki gibi açık görünür.
  const [nightMode, setNightMode] = useState(true)
  // Editördeki görev metni. Öneri penceresi de bunu doldurduğu için sayfada tutuluyor.
  const [taskText, setTaskText] = useState('')
  // Metin bir öneriden geldiyse önerinin kaynağı (görevle birlikte kaydedilir). Editör
  // boşalınca ya da görev eklenince sıfırlanır.
  const [taskSource, setTaskSource] = useState<ProcessSource | null>(null)
  // "Hemen alt görevlere ayır" anahtarı. Tasarımdaki gibi açık başlar.
  const [splitNow, setSplitNow] = useState(true)
  // Bu gecenin doluluğu (backend'den). null: henüz gelmedi ya da okunamadı.
  const [nightLoad, setNightLoad] = useState<NightLoad | null>(null)
  // Kullanıcının yoğunluk grafiği penceresinden seçtiği başlangıç saatinin NIGHT_HOURS içindeki
  // sırası. null: henüz seçmedi; o zaman gecenin en sakin saati kullanılır.
  const [chosenSlot, setChosenSlot] = useState<number | null>(null)
  const startSlot = chosenSlot ?? nightLoad?.calmestSlot ?? FALLBACK_SLOT
  // Yoğunluk grafiği penceresi açık mı?
  const [chartOpen, setChartOpen] = useState(false)
  // Öneri penceresi açık mı?
  const [suggestionsOpen, setSuggestionsOpen] = useState(false)
  // Öneri penceresi kaç kez açıldı; her açılışta öneriler yeniden yüklenir (useSuggestions).
  const [suggestionsReloadCount, setSuggestionsReloadCount] = useState(0)
  // Üç kaynağın önerileri. Sayfa açılınca yüklenir ki butonun rozetinde sayı görünsün.
  const suggestionColumns = useSuggestions(username, projectId, suggestionsReloadCount)
  // Metin bir öneriden kaç kez dolduruldu; her artışta editör kısa bir süre parlar.
  const [suggestionUseCount, setSuggestionUseCount] = useState(0)
  // Görev gönderilirken true; bu sırada "Kuyruğa ekle" butonu kapalıdır (iki kez eklenmesin).
  const [submitting, setSubmitting] = useState(false)
  // Bu sayfada kuyruğa eklenen son görev; alt görevler bölümü bunu gösterir. null: henüz eklenmedi.
  const [lastProcess, setLastProcess] = useState<Process | null>(null)

  // Son görev Claude tarafından bölünüyorsa onun id'si, değilse null. Aşağıdaki effect buna bağlı:
  // bölme bitince (durum "splitting"ten çıkınca) null olur ve sorma durur.
  const splittingId = lastProcess?.status === 'splitting' ? lastProcess.id : null

  // Bölme sürerken SPLIT_POLL_MS'de bir görevi yeniden okur. Bölme bitince ya da sayfadan çıkınca
  // zamanlayıcı durur. ignore: effect kapandıktan sonra gelen eski cevap state'e yazılmasın
  // (ör. bu arada yeni bir görev eklendiyse).
  useEffect(() => {
    if (splittingId === null) {
      return
    }
    let ignore = false
    const timer = window.setInterval(async () => {
      try {
        const fresh = await fetchProcess(username, projectId, splittingId)
        if (!ignore) {
          setLastProcess(fresh)
        }
      } catch {
        // Ağ hatası: bir sonraki turda yeniden sorulur.
      }
    }, SPLIT_POLL_MS)
    return () => {
      ignore = true
      window.clearInterval(timer)
    }
  }, [splittingId, username, projectId])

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

  // Gece yoğunluğu: sayfa açılınca, yeni görev eklenince ve görevin durumu değişince (ör. bölme
  // bitip adımların süresi belli olunca) yeniden okunur. Okunamazsa eldeki değer korunur;
  // hiç okunamadıysa grafik "bilinmiyor" gösterir.
  const lastProcessId = lastProcess?.id
  const lastProcessStatus = lastProcess?.status
  useEffect(() => {
    let ignore = false
    fetchNightLoad(username)
      .then((load) => {
        if (!ignore) {
          setNightLoad(load)
        }
      })
      .catch(() => {})
    return () => {
      ignore = true
    }
  }, [username, lastProcessId, lastProcessStatus])

  // Sayfa açılınca projenin otonom gece modu ayarı okunur. ignore: cevap gelmeden sayfadan
  // çıkılırsa (ya da StrictMode effect'i iki kez çalıştırırsa) eski cevap state'e yazılmaz.
  // showToast yalnızca state setter'ı ve ref kullandığı için bağımlılıklara yazılmadı.
  useEffect(() => {
    let ignore = false
    fetchNightMode(username, projectId)
      .then((enabled) => {
        if (!ignore) {
          setNightMode(enabled)
        }
      })
      .catch(() => {
        if (!ignore) {
          showToast('Otonom gece modu okunamadı.')
        }
      })
    return () => {
      ignore = true
    }
  }, [username, projectId])

  // Gece modu anahtarı: önce ekranda değişir, sonra kaydedilir. Kaydedilemezse eski hâline döner.
  async function handleNightModeChange(enabled: boolean) {
    setNightMode(enabled)
    try {
      await saveNightMode(username, projectId, enabled)
    } catch {
      setNightMode(!enabled)
      showToast('Otonom gece modu kaydedilemedi. Lütfen tekrar deneyin.')
    }
  }

  // "Kuyruğa ekle": görev backend'e kaydedilir. Toast'taki saat backend'in hesapladığı gerçek
  // başlangıçtır (seçilen saat bu gece geçtiyse ertesi gece). Başarılıysa görev alt görevler
  // bölümünde görünür ve editör bir sonraki görev için temizlenir; hata olursa metin editörde kalır.
  async function handleSubmit() {
    setSubmitting(true)
    try {
      const process = await createProcess(username, projectId, {
        description: taskText,
        split_now: splitNow,
        start_hour: NIGHT_HOURS[startSlot],
        source: taskSource,
      })
      setLastProcess(process)
      setTaskText('')
      setTaskSource(null)
      showToast(`Görev kuyruğa eklendi · başlangıç ${formatStartAt(process.startAt)}`)
    } catch {
      showToast('Görev kuyruğa eklenemedi. Lütfen tekrar deneyin.')
    } finally {
      setSubmitting(false)
    }
  }

  // Grafik penceresinde "… saatini kullan"a basılınca: saat uygulanır, pencere kapanır.
  function handleStartTimeConfirm(slot: number) {
    setChosenSlot(slot)
    setChartOpen(false)
    showToast(`Başlangıç saati ${NIGHT_HOURS[slot]} olarak ayarlandı`)
  }

  // Editörde metin değişince. Editör tamamen boşalırsa (ör. "Temizle") öneriyle bağı da kopar.
  function handleTextChange(text: string) {
    setTaskText(text)
    if (text.trim() === '') {
      setTaskSource(null)
    }
  }

  // "Benim yerime görev öner": pencere açılır ve öneriler yeniden yüklenir.
  function handleOpenSuggestions() {
    setSuggestionsReloadCount((count) => count + 1)
    setSuggestionsOpen(true)
  }

  // Öneri penceresinde "Görev yap"a basılınca: açıklama editöre yazılır (eski metnin yerine),
  // önerinin kaynağı görevle birlikte kaydedilmek üzere tutulur, pencere kapanır, editör parlar.
  function handleUseSuggestion(suggestion: Suggestion, source: SuggestionSourceId) {
    setTaskText(suggestion.description)
    setTaskSource({ type: source, ref: suggestion.reference })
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
          <NightModeCard on={nightMode} onChange={handleNightModeChange} />
        </div>

        <TaskEditor
          text={taskText}
          onTextChange={handleTextChange}
          splitNow={splitNow}
          onSplitNowChange={setSplitNow}
          startSlot={startSlot}
          loads={nightLoad?.loads ?? null}
          onOpenStartTime={() => setChartOpen(true)}
          onSubmit={handleSubmit}
          submitting={submitting}
          suggestionCount={countSuggestions(suggestionColumns)}
          onOpenSuggestions={handleOpenSuggestions}
          highlightCount={suggestionUseCount}
        />

        <SubtaskPanel splitNow={splitNow} process={lastProcess} />
      </main>

      {chartOpen && (
        <NightLoadDialog
          initialSlot={startSlot}
          nightLoad={nightLoad}
          taskLoadPoints={getTaskLoadPoints(nightLoad, taskText.trim() !== '')}
          onConfirm={handleStartTimeConfirm}
          onClose={() => setChartOpen(false)}
        />
      )}

      {suggestionsOpen && (
        <SuggestionsDialog
          columns={suggestionColumns}
          onUse={handleUseSuggestion}
          onClose={() => setSuggestionsOpen(false)}
        />
      )}

      {toast !== null && <Toast message={toast} />}
    </div>
  )
}
