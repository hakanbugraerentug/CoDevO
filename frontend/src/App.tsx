import Emblem from './components/Emblem'
import Logo from './components/Logo'

// GEÇİCİ: 3. adımda bileşenleri görmek için.
// 4. adımda giriş sayfasıyla değiştirilecek.
export default function App() {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 48,
        padding: 48,
        background: 'var(--brand-primary)',
        color: 'var(--text-on-brand)',
      }}
    >
      <Logo />
      <Emblem mode="idle" size={180} />
      <Emblem mode="active" size={140} />
    </div>
  )
}
