import BrandLoader from '../../components/BrandLoader'
import './WelcomeTransition.css'

type WelcomeTransitionProps = {
  /** "Hoş geldiniz, {name}" yazısında gösterilecek kullanıcı adı. */
  name: string
}

/**
 * Giriş başarılı olunca ekranı kaplayan lacivert geçiş.
 *
 * Lacivert daire ekranın sağ tarafından büyüyerek her yeri kaplar,
 * ardından amblem, karşılama yazısı ve yükleme çubuğu (BrandLoader) yükselerek belirir.
 * Ekran, LoginPage süre dolunca proje seçimine geçene kadar açık kalır.
 */
export default function WelcomeTransition({ name }: WelcomeTransitionProps) {
  return (
    <div className="cv-welcome">
      <div className="cv-welcome-content">
        <BrandLoader title={`Hoş geldiniz, ${name}`} caption="Projeler hazırlanıyor" />
      </div>
    </div>
  )
}
