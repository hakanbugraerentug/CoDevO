import { useState, type FormEvent } from 'react'
import { login } from './loginApi'
import './LoginForm.css'

type LoginFormProps = {
  /** true olunca kart yukarı kayarak kaybolur ve buton devre dışı kalır. */
  leaving: boolean
  /** Backend girişi kabul edince, backend'in döndürdüğü kullanıcı adıyla çağrılır. */
  onSubmit: (username: string) => void
}

/**
 * Active Directory giriş formu.
 * Boş alan kontrolünden sonra kullanıcı adı ve şifreyi backend'e sorar (bkz. loginApi.ts).
 */
export default function LoginForm({ leaving, onSubmit }: LoginFormProps) {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  // Backend'in cevabı beklenirken true. Bu sürede buton devre dışı kalır.
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    // Tarayıcının formu gönderip sayfayı yeniden yüklemesini engelle.
    event.preventDefault()

    if (!username.trim() || !password) {
      setError('Kullanıcı adı ve şifre gerekli.')
      return
    }

    setSubmitting(true)
    let loggedInUsername: string
    try {
      loggedInUsername = await login(username.trim(), password)
    } catch {
      setError('Sunucuya ulaşılamadı. Lütfen tekrar deneyin.')
      setSubmitting(false)
      return
    }

    // Başarılı girişte submitting true kalır. Sayfa geçişe başladığı için buton zaten bir daha açılmaz.
    onSubmit(loggedInUsername)
  }

  return (
    // noValidate: tarayıcının kendi uyarı balonlarını kapatır, kontrolü biz yapıyoruz.
    <form
      className={leaving ? 'cv-login-card cv-login-card-out' : 'cv-login-card'}
      onSubmit={handleSubmit}
      noValidate
    >
      <div className="cv-login-header">
        {/* lang="en": Türkçe büyük harf kuralı "ACTİVE" yazmasın diye. */}
        <span className="cv-login-overline" lang="en">
          Active Directory
        </span>
        <h1 className="cv-login-title">Giriş yap</h1>
        <p className="cv-login-subtitle">Kurumsal kullanıcı adınız ve şifrenizle devam edin.</p>
      </div>

      <div className="cv-login-field">
        <label className="cv-login-label" htmlFor="cv-user">
          Kullanıcı adı
        </label>
        <input
          id="cv-user"
          className="cv-login-input"
          type="text"
          autoComplete="username"
          placeholder="ad.soyad"
          value={username}
          onChange={(event) => {
            setUsername(event.target.value)
            setError('')
          }}
        />
      </div>

      <div className="cv-login-field">
        <label className="cv-login-label" htmlFor="cv-pass">
          Şifre
        </label>
        <input
          id="cv-pass"
          className="cv-login-input"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(event) => {
            setPassword(event.target.value)
            setError('')
          }}
        />
      </div>

      {/* role="alert": hata çıkınca ekran okuyucu bunu hemen okur. */}
      {error && (
        <div className="cv-login-error" role="alert">
          {error}
        </div>
      )}

      {/* Devre dışı buton, Enter tuşuyla tekrar gönderimi de engeller. */}
      <button className="cv-login-button" type="submit" disabled={leaving || submitting}>
        Giriş yap
      </button>
    </form>
  )
}
