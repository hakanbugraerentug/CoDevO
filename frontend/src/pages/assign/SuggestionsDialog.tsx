import Modal, { ModalCloseButton } from '../../components/Modal'
import { SUGGESTION_SOURCES, type Suggestion, type SuggestionSource, type SuggestionSourceId } from './suggestions'
import './SuggestionsDialog.css'

type SuggestionsDialogProps = {
  /** Bir kartta "Görev yap"a basılınca, o önerinin açıklamasıyla çağrılır. */
  onUse: (description: string) => void
  /** X, Esc ya da arka plana tıklayınca çağrılır. */
  onClose: () => void
}

/**
 * "Sizin yerinize görev önerebilir miyim?" penceresi: TFS, codeBeamer ve ajanlardan gelen
 * öneriler üç sütunda sürekli yukarı kayar. Üzerine gelince (ya da klavyeyle içine girince)
 * sütun durur. "Görev yap" önerinin açıklamasını editöre yazar.
 * Değerler Görevlendir tasarımından (Gorevlendir.dc.html).
 */
export default function SuggestionsDialog({ onUse, onClose }: SuggestionsDialogProps) {
  return (
    <Modal labelledBy="cv-suggestions-heading" onClose={onClose} size="lg">
      <div className="cv-suggestions-head">
        <span className="cv-suggestions-head-icon" aria-hidden="true">
          {/* Biri turuncu, biri lacivert iki parıltı */}
          <svg width="24" height="24" viewBox="0 0 24 24">
            <path className="cv-suggestions-accent-fill" d="M12 3l1.8 4.7 4.7 1.8-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z" />
            <path className="cv-suggestions-brand-fill" d="M19 14l.9 2.1 2.1.9-2.1.9L19 20l-.9-2.1-2.1-.9 2.1-.9z" />
          </svg>
        </span>
        <div className="cv-suggestions-heading">
          <h2 id="cv-suggestions-heading" className="cv-suggestions-title">
            Sizin yerinize görev önerebilir miyim?
          </h2>
          <p className="cv-suggestions-subtitle">
            Öneriler TFS, codeBeamer ve ajanlardan akıyor. Durdurmak için üzerine gelin, birini seçince açıklaması
            editöre yazılır.
          </p>
        </div>
        <div className="cv-suggestions-close">
          <ModalCloseButton onClick={onClose} />
        </div>
      </div>

      <div className="cv-suggestions-columns">
        {SUGGESTION_SOURCES.map((source) => (
          <SuggestionColumn key={source.id} source={source} onUse={onUse} />
        ))}
      </div>
    </Modal>
  )
}

type SuggestionColumnProps = {
  source: SuggestionSource
  onUse: (description: string) => void
}

/**
 * Bir kaynağın sütunu: üstte başlık, altında sonsuz döngüyle yukarı kayan kartlar.
 *
 * Sonsuz döngü: kartlar arka arkaya iki kez çizilir ve şerit, yüksekliğinin yarısı kadar yukarı kayar.
 * O anda ikinci kopya, ilkinin başladığı yere gelmiş olur; animasyon başa dönünce fark edilmez.
 */
function SuggestionColumn({ source, onUse }: SuggestionColumnProps) {
  return (
    <div className={`cv-suggestions-column cv-suggestions-source-${source.id}`}>
      <div className="cv-suggestions-column-head">
        <span className="cv-suggestions-source-tile" aria-hidden="true">
          <SourceIcon id={source.id} />
        </span>
        <div className="cv-suggestions-source-text">
          <span className="cv-suggestions-source-name">{source.name}</span>
          <span className="cv-suggestions-source-subtitle">{source.subtitle}</span>
        </div>
        <span className="cv-suggestions-source-count">{source.items.length}</span>
      </div>

      <div className="cv-suggestions-viewport">
        <div className="cv-suggestions-track" style={{ animationDuration: `${source.loopSeconds}s` }}>
          <div className="cv-suggestions-group">
            {source.items.map((item) => (
              <SuggestionCard key={item.reference} item={item} onUse={onUse} />
            ))}
          </div>
          {/*
            Döngü için ikinci kopya. Sadece görsel: ekran okuyucu atlar (aria-hidden) ve
            içindeki butonlara Tab ile gidilmez (inert); yoksa her öneri iki kez okunurdu.
          */}
          <div className="cv-suggestions-group cv-suggestions-group-copy" aria-hidden="true" inert>
            {source.items.map((item) => (
              <SuggestionCard key={item.reference} item={item} onUse={onUse} />
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

type SuggestionCardProps = {
  item: Suggestion
  onUse: (description: string) => void
}

/** Tek bir öneri kartı: etiket, numara, başlık, kısa bilgi ve "Görev yap". */
function SuggestionCard({ item, onUse }: SuggestionCardProps) {
  return (
    <article className="cv-suggestion">
      <div className="cv-suggestion-top">
        <span className="cv-suggestion-tag">{item.tag}</span>
        <span className="cv-suggestion-reference">{item.reference}</span>
      </div>
      <div className="cv-suggestion-title">{item.title}</div>
      <div className="cv-suggestion-bottom">
        <span className="cv-suggestion-meta">{item.meta}</span>
        {/* Her kartta aynı yazı olduğu için ekran okuyucuya hangi öneri olduğu da söylenir. */}
        <button
          className="cv-suggestion-use"
          type="button"
          aria-label={`Görev yap: ${item.title}`}
          onClick={() => onUse(item.description)}
        >
          {/* Yukarı ok */}
          <svg width="12" height="12" viewBox="0 0 24 24" aria-hidden="true">
            <path
              d="M12 19V5M5 12l7-7 7 7"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          Görev yap
        </button>
      </div>
    </article>
  )
}

/** Kaynağın 18px'lik beyaz ikonu (karonun rengi CSS'ten gelir). */
function SourceIcon({ id }: { id: SuggestionSourceId }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24">
      {id === 'tfs' && (
        // Sütunlu pano ve iş kartları
        <>
          <rect x="3" y="4" width="18" height="16" rx="2" fill="none" stroke="currentColor" strokeWidth="2" />
          <path d="M9 4v16M15 4v16" stroke="currentColor" strokeWidth="1.6" />
          <rect x="4.6" y="7" width="2.8" height="3" rx=".6" fill="currentColor" />
          <rect x="10.6" y="12" width="2.8" height="3" rx=".6" fill="currentColor" />
          <rect x="16.6" y="7" width="2.8" height="3" rx=".6" fill="currentColor" />
        </>
      )}
      {id === 'codebeamer' && (
        // Üst üste iki belge
        <>
          <path d="M8 3h8l4 4v11H8z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
          <path d="M16 3v4h4" fill="none" stroke="currentColor" strokeWidth="2" />
          <path d="M5 7v14h11" fill="none" stroke="currentColor" strokeWidth="2" />
        </>
      )}
      {id === 'agents' && (
        // İki parıltı
        <>
          <path d="M12 3l1.8 4.7 4.7 1.8-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z" fill="currentColor" />
          <path d="M18.5 14.5l.8 1.9 1.9.8-1.9.8-.8 1.9-.8-1.9-1.9-.8 1.9-.8z" fill="currentColor" />
        </>
      )}
    </svg>
  )
}
