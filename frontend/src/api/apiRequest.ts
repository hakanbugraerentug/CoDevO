/**
 * Backend'e kimlikli istek atmak için ortak yardımcı.
 * Her isteğe Authorization başlığını ekler, başarısız cevapta hata fırlatır
 * ve cevabın JSON gövdesini döndürür.
 */

type ApiRequestOptions = {
  /** HTTP yöntemi. Verilmezse GET. */
  method?: 'GET' | 'POST' | 'PUT'
  /** İstek gövdesi. Verilirse JSON'a çevrilip gönderilir. */
  body?: unknown
}

/**
 * <T>: cevabın tipi, çağıran tarafından verilir (ör. apiRequest<Project[]>(...)).
 * Dikkat: bu sadece TypeScript'e verilen bir söz. Cevabın gerçekten bu şekilde olduğu
 * çalışma anında kontrol edilmez; tipler backend'deki şemalarla elle uyumlu tutulmalı.
 */
export async function apiRequest<T>(username: string, path: string, options: ApiRequestOptions = {}): Promise<T> {
  const method = options.method ?? 'GET'
  const headers: Record<string, string> = {
    // GEÇİCİ: Sahte kimlik doğrulama, isteği kimin gönderdiğini bu başlıktaki kullanıcı adından
    // anlıyor (backend/app/fake_auth/dependencies.py). Keycloak'a geçince burada bir JWT olacak.
    Authorization: `Bearer ${username}`,
  }
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json'
  }

  const response = await fetch(path, {
    method,
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  })

  // fetch sadece ağ hatasında hata fırlatır. 4xx/5xx cevapları burada ayrıca yakalıyoruz.
  if (!response.ok) {
    throw new Error(`${method} ${path} başarısız: HTTP ${response.status}`)
  }

  return response.json()
}
