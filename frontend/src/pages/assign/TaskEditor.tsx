import { useState } from 'react'
import { NIGHT_HOURS, getLoadLevel } from './nightLoad'
import ToggleSwitch from './ToggleSwitch'
import './TaskEditor.css'

type TaskEditorProps = {
  /** Editördeki görev metni. */
  text: string
  /** Metin değişince (yazınca ya da "Temizle"ye basınca) yeni metinle çağrılır. */
  onTextChange: (text: string) => void
  /** "Hemen alt görevlere ayır" anahtarı açık mı? */
  splitNow: boolean
  /** Anahtara basılınca yeni değerle çağrılır. */
  onSplitNowChange: (splitNow: boolean) => void
  /** Seçili başlangıç saatinin sırası (NIGHT_HOURS içinde). */
  startSlot: number
  /** Bu gecenin saat saat doluluğu (mini grafik). null: henüz okunmadı ya da okunamadı; çubuklar en kısa boyda. */
  loads: number[] | null
  /** "Başlangıç" butonuna basılınca çağrılır; yoğunluk grafiği penceresi açılır. */
  onOpenStartTime: () => void
  /** "Kuyruğa ekle"ye basılınca, metin boş değilse çağrılır. */
  onSubmit: () => void
  /** Görev gönderiliyorken true; "Kuyruğa ekle" kapanır ve "Ekleniyor…" yazar. */
  submitting: boolean
  /** "Benim yerime görev öner" butonunun rozetinde gösterilen öneri sayısı. */
  suggestionCount: number
  /** "Benim yerime görev öner"e basılınca çağrılır; öneri penceresi açılır. */
  onOpenSuggestions: () => void
  /**
   * Metin bir öneriden her doldurulduğunda bir artan sayaç. Her artışta kart kısa bir turuncu
   * halkayla parlar ("buraya yazıldı" işareti). 0 ise henüz parlamadı.
   */
  highlightCount: number
}

/**
 * Görev editörü kartı: "Ana görev" başlığı, metin alanı, "alt görevlere ayır" anahtarı ve butonlar.
 * Değerler Görevlendir tasarımından (Gorevlendir.dc.html).
 */
export default function TaskEditor({
  text,
  onTextChange,
  splitNow,
  onSplitNowChange,
  startSlot,
  loads,
  onOpenStartTime,
  onSubmit,
  submitting,
  suggestionCount,
  onOpenSuggestions,
  highlightCount,
}: TaskEditorProps) {
  // Boş metinle "Kuyruğa ekle"ye basılınca true olur; metin değişince ya da temizlenince kaybolur.
  const [showError, setShowError] = useState(false)
  // Hata sadece metin hâlâ boşken görünür. Metin dışarıdan (bir öneriden) dolarsa da kendiliğinden gizlenir.
  const errorVisible = showError && text.trim() === ''
  const startTime = NIGHT_HOURS[startSlot]

  // Parlama: aynı animasyon sınıfı tekrar verilince tarayıcı animasyonu baştan oynatmaz.
  // Bu yüzden her seferinde iki eş animasyonun (a / b) diğerine geçilir; sınıf değiştiği için baştan oynar.
  let highlightClass = ''
  if (highlightCount > 0) {
    highlightClass = highlightCount % 2 === 1 ? ' cv-task-editor-glow-a' : ' cv-task-editor-glow-b'
  }

  function changeText(newText: string) {
    setShowError(false)
    onTextChange(newText)
  }

  // Sadece boşluktan oluşan metin de boş sayılır.
  function submit() {
    if (text.trim() === '') {
      setShowError(true)
      return
    }
    onSubmit()
  }

  return (
    <section className={`cv-task-editor${highlightClass}`} aria-labelledby="cv-task-editor-heading">
      <div className="cv-task-editor-head">
        {/* Kalem */}
        <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
          <path className="cv-task-editor-stroke" d="M4 20h4L19 9l-4-4L4 16z" fill="none" strokeWidth="2" strokeLinejoin="round" />
          <path className="cv-task-editor-stroke" d="M13.5 6.5l4 4" strokeWidth="2" />
        </svg>
        <h2 id="cv-task-editor-heading" className="cv-task-editor-title">
          Ana görev
        </h2>
        <div className="cv-task-editor-spacer" />
        <span className="cv-task-editor-count">{text.length} karakter</span>
        {/* Basınca öneri penceresi açılır. Rozet, penceredeki öneri sayısı. */}
        <button className="cv-task-editor-suggest" type="button" aria-haspopup="dialog" onClick={onOpenSuggestions}>
          {/* Biri turuncu, biri lacivert iki parıltı */}
          <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
            <path className="cv-task-editor-accent-fill" d="M12 3l1.8 4.7 4.7 1.8-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z" />
            <path className="cv-task-editor-brand-fill" d="M19 14l.9 2.1 2.1.9-2.1.9L19 20l-.9-2.1-2.1-.9 2.1-.9z" />
          </svg>
          Benim yerime görev öner
          <span className="cv-task-editor-suggest-count">{suggestionCount}</span>
        </button>
      </div>

      {/* Etiket ekranda görünmez, sadece ekran okuyucu okur (tasarımdaki gibi). */}
      <label htmlFor="cv-task-editor-text" className="cv-sr-only">
        Ana görev açıklaması
      </label>
      {/* Hata varken aria-invalid ve aria-describedby, ekran okuyucuya alanın neden hatalı olduğunu söyler. */}
      <textarea
        id="cv-task-editor-text"
        className="cv-task-editor-text"
        rows={7}
        placeholder="Örn. Kullanıcı yönetimi ekranına rol bazlı yetkilendirme ekle, mevcut testleri güncelle ve dokümantasyonu yaz…"
        value={text}
        onChange={(event) => changeText(event.target.value)}
        aria-invalid={errorVisible}
        aria-describedby={errorVisible ? 'cv-task-editor-error' : undefined}
      />

      <div className="cv-task-editor-split">
        {/* Dallanma: ana çizgiden ayrılan iki uç */}
        <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
          <path className="cv-task-editor-stroke" d="M6 3v6a4 4 0 0 0 4 4h4M6 3v18M18 9v6" fill="none" strokeWidth="2" strokeLinecap="round" />
          <circle className="cv-task-editor-accent-fill" cx="18" cy="7" r="2.2" />
          <circle className="cv-task-editor-accent-fill" cx="18" cy="17" r="2.2" />
        </svg>
        <span id="cv-task-editor-split-label" className="cv-task-editor-split-label">
          Hemen alt görevlere ayır ve her şeyi gece hallet
        </span>
        <ToggleSwitch checked={splitNow} onChange={onSplitNowChange} labelledBy="cv-task-editor-split-label" />
      </div>

      {/* role="alert": hata belirince ekran okuyucu hemen okur. */}
      {errorVisible && (
        <div id="cv-task-editor-error" className="cv-task-editor-error" role="alert">
          Önce görevi yazın.
        </div>
      )}

      <div className="cv-task-editor-actions">
        <button className="cv-task-editor-submit" type="button" onClick={submit} disabled={submitting}>
          {/* Liste ve artı */}
          <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M4 6h12M4 12h12M4 18h8M18 15v6M15 18h6" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
          </svg>
          {submitting ? 'Ekleniyor…' : `Kuyruğa ekle · ${startTime}`}
        </button>

        {/* Başlangıç saati ve gecenin doluluğunu gösteren mini grafik; basınca yoğunluk grafiği penceresi açılır. */}
        <button
          className="cv-task-editor-start"
          type="button"
          aria-haspopup="dialog"
          aria-label={`Başlangıç saati ${startTime}, yoğunluk grafiğini aç`}
          onClick={onOpenStartTime}
        >
          {/* Saat */}
          <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
            <circle className="cv-task-editor-stroke" cx="12" cy="12" r="9" fill="none" strokeWidth="2" />
            <path className="cv-task-editor-stroke" d="M12 7v5l3 2" fill="none" strokeWidth="2" strokeLinecap="round" />
          </svg>
          Başlangıç {startTime}
          {/* Her saat için bir çubuk: yüksekliği doluluğa göre, rengi seviyeye göre; seçili saat turuncu. */}
          <span className="cv-task-editor-minichart" aria-hidden="true">
            {(loads ?? NIGHT_HOURS.map(() => 0)).map((load, slot) => (
              <span
                key={NIGHT_HOURS[slot]}
                className={
                  slot === startSlot
                    ? 'cv-task-editor-minibar cv-task-editor-minibar-selected'
                    : `cv-task-editor-minibar cv-task-editor-minibar-${getLoadLevel(load)}`
                }
                // En az 3px; %100 doluluk 18px'lik alanda 18px olur (tasarımdaki 0.18 katsayısı).
                style={{ height: `${Math.max(3, Math.round(load * 0.18))}px` }}
              />
            ))}
          </span>
          {/* Aşağı ok */}
          <svg width="12" height="12" viewBox="0 0 24 24" aria-hidden="true">
            <path
              className="cv-task-editor-chevron"
              d="M6 9l6 6 6-6"
              fill="none"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>

        <button className="cv-task-editor-clear" type="button" onClick={() => changeText('')}>
          Temizle
        </button>
      </div>
    </section>
  )
}
