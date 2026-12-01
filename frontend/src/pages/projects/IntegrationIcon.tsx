type IntegrationIconProps = {
  id: 'codebeamer' | 'tfs'
}

/**
 * Entegrasyon ikonu (18px). Şekiller proje seçimi tasarımından (ProjeSecim.dc.html).
 * Rengi üst elemandan gelir (currentColor); böylece bağlantı durumuna göre CSS'ten boyanır.
 * Sadece görsel; ekran okuyucu atlar.
 */
export default function IntegrationIcon({ id }: IntegrationIconProps) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      {id === 'codebeamer' ? (
        // Üst üste iki belge
        <>
          <path d="M8 3h8l4 4v11H8z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
          <path d="M16 3v4h4" fill="none" stroke="currentColor" strokeWidth="2" />
          <path d="M5 7v14h11" fill="none" stroke="currentColor" strokeWidth="2" />
        </>
      ) : (
        // Sütunlu pano ve iş kartları
        <>
          <rect x="3" y="4" width="18" height="16" rx="2" fill="none" stroke="currentColor" strokeWidth="2" />
          <path d="M9 4v16M15 4v16" stroke="currentColor" strokeWidth="1.6" />
          <rect x="4.6" y="7" width="2.8" height="3" rx=".6" fill="currentColor" />
          <rect x="10.6" y="7" width="2.8" height="3" rx=".6" fill="currentColor" />
          <rect x="10.6" y="12" width="2.8" height="3" rx=".6" fill="currentColor" />
          <rect x="16.6" y="7" width="2.8" height="3" rx=".6" fill="currentColor" />
        </>
      )}
    </svg>
  )
}
