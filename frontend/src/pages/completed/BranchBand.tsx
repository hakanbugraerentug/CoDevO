import type { PushStatus } from './push'
import './BranchBand.css'

/** Push durumu rozetinin yazısı ve ikonu (SVG path). */
function getPushBadge(status: PushStatus, branch: string): { text: string; icon: string } {
  switch (status) {
    case 'ok':
      return { text: `Push edildi · origin/${branch}`, icon: 'M5 12.5l4.5 4.5L19 7.5' } // tik
    case 'err':
      return { text: 'Push başarısız · uzak depo reddetti', icon: 'M6 6l12 12M18 6L6 18' } // çarpı
    case 'running':
      return { text: 'Gönderiliyor…', icon: 'M12 19V5M5 12l7-7 7 7' } // yukarı ok
    case 'idle':
      return { text: 'Push edilmedi · ana dala dokunulmadı', icon: 'M5 11h14v10H5zM8 11V8a4 4 0 0 1 8 0v3' } // kilit
  }
}

type BranchBandProps = {
  /** Görevin çalıştığı dal. */
  branch: string
  /** Dalın açıldığı uzak dal, ör. "master". */
  baseBranch: string
  pushStatus: PushStatus
}

/**
 * İçerik kartının en üstündeki lacivert bant: görevin dalı, hangi daldan ayrıldığı,
 * push durumu ve dala geçmek için kopyalanabilecek git komutu.
 * Değerler Bitmiş Görevler tasarımından (BitmisGorevler.dc.html).
 */
export default function BranchBand({ branch, baseBranch, pushStatus }: BranchBandProps) {
  const badge = getPushBadge(pushStatus, branch)
  return (
    <div className="cv-branch-band">
      <span className="cv-branch-band-icon" aria-hidden="true">
        {/* Dallanma: iki commit ve turuncu yeni dal */}
        <svg width="18" height="18" viewBox="0 0 24 24">
          <circle cx="6" cy="5" r="2.5" fill="none" stroke="currentColor" strokeWidth="2" />
          <circle cx="6" cy="19" r="2.5" fill="none" stroke="currentColor" strokeWidth="2" />
          <circle className="cv-branch-band-accent" cx="18" cy="8" r="2.5" strokeWidth="2" />
          <path d="M6 7.5v9M18 10.5c0 4-6 3-11 6" fill="none" stroke="currentColor" strokeWidth="2" />
        </svg>
      </span>

      <span className="cv-branch-band-name">
        <span className="cv-branch-band-overline">Yeni dal</span>
        <span className="cv-branch-band-branch">{branch}</span>
      </span>

      <span className="cv-branch-band-pill">
        {/* Sola ok */}
        <svg width="12" height="12" viewBox="0 0 24 24" aria-hidden="true">
          <path
            d="M19 12H5M11 6l-6 6 6 6"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        {/* Tek span: yoksa flex boşluğu dal adı ile "dalından" arasına da girerdi. "dalından":
            "master’den" gibi ünlü uyumuna uymayan bir ek çıkmasın. */}
        <span>
          <span className="cv-branch-band-mono">{baseBranch}</span> dalından ayrıldı
        </span>
      </span>

      <span className={`cv-branch-band-pill cv-branch-band-push-${pushStatus}`}>
        <svg width="12" height="12" viewBox="0 0 24 24" aria-hidden="true">
          <path
            d={badge.icon}
            fill="none"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        {badge.text}
      </span>

      <span className="cv-branch-band-spacer" />

      <span className="cv-branch-band-command">git checkout {branch}</span>
    </div>
  )
}
