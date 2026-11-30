import Emblem from '../../components/Emblem'
import './WelcomeTransition.css'

type WelcomeTransitionProps = {
  /** "Hoş geldiniz, {name}" yazısında gösterilecek kullanıcı adı. */
  name: string
}

/**
 * Giriş başarılı olunca ekranı kaplayan lacivert geçiş.
 *
 * Lacivert daire ekranın sağ tarafından büyüyerek her yeri kaplar,
 * ardından amblem, karşılama yazısı ve yükleme çubuğu yükselerek belirir.
 * Ekran, LoginPage süre dolunca proje seçimine geçene kadar açık kalır.
 */
export default function WelcomeTransition({ name }: WelcomeTransitionProps) {
  return (
    <div className="cv-welcome">
      <div className="cv-welcome-content">
        <Emblem mode="active" size={140} />

        {/* role="status": ekran okuyucu karşılama yazısını okur. */}
        <div className="cv-welcome-title" role="status">
          Hoş geldiniz, {name}
        </div>

        <div className="cv-welcome-progress">
          <div className="cv-welcome-progress-bar" />
        </div>

        <div className="cv-welcome-caption">Projeler hazırlanıyor</div>
      </div>
    </div>
  )
}
