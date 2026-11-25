/**
 * Giriş isteği.
 * Şimdilik backend'deki GEÇİCİ sahte girişi (POST /api/auth/login) çağırır, o da her
 * kullanıcı adı ve şifreyi kabul eder. Keycloak'a geçilince bu dosya değişecek.
 */

/** Backend'in başarılı giriş cevabı. */
type LoginResponse = {
  username: string
}

/**
 * Kullanıcı adı ve şifreyi backend'e gönderir, backend'in döndürdüğü kullanıcı adını verir.
 * Sunucuya ulaşılamazsa ya da cevap başarısızsa hata fırlatır.
 */
export async function login(username: string, password: string): Promise<string> {
  const response = await fetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  })

  // fetch sadece ağ hatasında hata fırlatır. 4xx/5xx cevapları burada ayrıca yakalıyoruz.
  if (!response.ok) {
    throw new Error(`Giriş isteği başarısız: HTTP ${response.status}`)
  }

  const data: LoginResponse = await response.json()
  return data.username
}
