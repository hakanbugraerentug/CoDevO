import aselsanLogo from '../../assets/aselsan-logo.png'
import Emblem from '../../components/Emblem'
import Logo from '../../components/Logo'
import './BrandPanel.css'

/** Giriş sayfasının sağındaki lacivert tanıtım paneli. */
export default function BrandPanel() {
  return (
    <aside className="cv-brand-panel">
      {/* Üst satır: solda CoDevO, sağda ASELSAN logosu. */}
      <div className="cv-brand-top">
        <Logo />
        <img className="cv-brand-aselsan" src={aselsanLogo} alt="ASELSAN" />
      </div>

      {/* Orta: amblem ve slogan. */}
      <div className="cv-brand-middle">
        <Emblem mode="idle" size={180} />
        <p className="cv-brand-slogan">Projenizi bir kez anlatın, ajanlar gerisini halletsin.</p>
        <p className="cv-brand-overline">İlk AI çalışanınız · [HBT]</p>
      </div>

      {/* Alt satır. */}
      <p className="cv-brand-footer">Intranet · Active Directory ile korunur</p>
    </aside>
  )
}
