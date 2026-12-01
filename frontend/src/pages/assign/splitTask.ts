/*
 * Görev metnini alt görevlere (adımlara) böler; her adıma başlangıç saati ve tahmini süre verir.
 *
 * GEÇİCİ: Bu, Görevlendir tasarımındaki (Gorevlendir.dc.html) temsili bölme mantığıdır;
 * ekranın nasıl görüneceğini göstermek için var. Gerçek bölmeyi ileride AI yapacak.
 * O zaman sadece bu dosya değişir; dönen şekil (SubtaskPlan) aynı kalabilir.
 */

/** Tek bir alt görev. */
export type Subtask = {
  /** Adımın sırası; 1'den başlar. Her adım ayrı bir commit olacağı için commit numarası da budur. */
  number: number
  title: string
  /** Başlangıç saati, ör. "01:12". */
  startTime: string
  /** Tahmini süre (dakika). */
  minutes: number
}

/** Bölmenin sonucu: adımlar ve son adımın bitiş saati. */
export type SubtaskPlan = {
  steps: Subtask[]
  /** Ör. "02:16". Metin boşsa başlangıç saatinin kendisi. */
  endTime: string
}

/** Her görevin ilk adımı. */
const FIRST_STEP = 'Bağlamı yükle: CODEVO.md ve ilgili dosyaları incele'

/** Her görevin son adımları. */
const LAST_STEPS = ['Testleri çalıştır ve sonuçları doğrula', 'Değişiklikleri özetle, Görev Raporu’na ekle']

/** Metinden en fazla bu kadar adım çıkarılır (baştaki ve sondaki sabit adımlar hariç). */
const MAX_CLAUSES = 12

/**
 * Metni parçalara ayıran kalıp. Şunların her biri bir ayırıcıdır:
 *   [\n.;!?]+  → satır sonu ya da cümle sonu işaretleri
 *   ,\s*       → virgül (ve arkasındaki boşluklar)
 *   \s+ve\s+   → " ve " bağlacı (i: büyük/küçük harf fark etmez)
 */
const CLAUSE_SEPARATOR = /[\n.;!?]+|,\s*|\s+ve\s+/i

/**
 * Gecenin başlangıcından (20:00) itibaren geçen dakikayı "SS:DD" saatine çevirir.
 * Gece yarısını geçince başa döner: 300 dk → "01:00".
 */
function formatClock(minutesSince20: number): string {
  const minutesOfDay = (20 * 60 + minutesSince20) % (24 * 60)
  const hours = Math.floor(minutesOfDay / 60)
  const minutes = minutesOfDay % 60
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`
}

/** İlk harfi Türkçe kuralla büyütür: "ilk" → "İlk". */
function capitalize(text: string): string {
  return text.charAt(0).toLocaleUpperCase('tr') + text.slice(1)
}

/**
 * Görevi adımlara böler.
 *   1. Metin yukarıdaki ayırıcılardan parçalanır; 3 karakterden kısa parçalar atılır,
 *      en fazla MAX_CLAUSES parça alınır, ilk harfleri büyütülür.
 *   2. Başa bağlam yükleme, sona test ve rapor adımları eklenir.
 *   3. Adımlar başlangıç saatinden itibaren arka arkaya dizilir.
 *
 * startSlot: başlangıç saatinin NIGHT_HOURS içindeki sırası. NIGHT_HOURS 20:00'dan başlayıp
 * birer saat arttığı için sıra × 60, 20:00'dan itibaren geçen dakikadır.
 */
export function splitTask(text: string, startSlot: number): SubtaskPlan {
  let cursor = startSlot * 60

  const task = text.trim()
  if (task === '') {
    return { steps: [], endTime: formatClock(cursor) }
  }

  const clauses = task
    .split(CLAUSE_SEPARATOR)
    .map((clause) => clause.trim())
    .filter((clause) => clause.length > 3)
    .slice(0, MAX_CLAUSES)
    .map(capitalize)
  const titles = [FIRST_STEP, ...clauses, ...LAST_STEPS]

  const steps = titles.map((title, index) => {
    // Tasarımdaki formül: başlığın uzunluğundan ve sırasından 6, 10, 14, 18 ya da 22 dk üretir.
    // Bir anlamı yok; sadece adımlar farklı sürelerle görünsün diye.
    const minutes = 6 + ((title.length * 7 + index * 3) % 5) * 4
    const step: Subtask = { number: index + 1, title, startTime: formatClock(cursor), minutes }
    cursor += minutes
    return step
  })

  return { steps, endTime: formatClock(cursor) }
}
