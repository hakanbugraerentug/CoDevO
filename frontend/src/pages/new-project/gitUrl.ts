/**
 * Git repo adresinden repo adını çıkarır: adres yolunun son parçası.
 *   "https://tfs.ornek/Koleksiyon/Proje/_git/proje-alfa"  → "proje-alfa"
 *   "https://tfs.ornek/Koleksiyon/Proje/_git/proje-alfa/" → "proje-alfa"  (sondaki "/" yok sayılır)
 *   "https://git.ornek/ekip/proje-alfa.git"               → "proje-alfa"  (sondaki ".git" atılır)
 * Adres geçerli değilse ya da yolu boşsa ("https://tfs.ornek") boş metin döner.
 */
export function getRepoNameFromUrl(url: string): string {
  let pathname: string
  try {
    // URL, adresi parçalarına ayırır; geçerli bir adres değilse hata fırlatır.
    pathname = new URL(url.trim()).pathname
  } catch {
    return ''
  }

  // "/Koleksiyon/Proje/_git/proje-alfa/" → ["Koleksiyon", "Proje", "_git", "proje-alfa"]
  const parts = pathname.split('/').filter((part) => part !== '')
  const lastPart = parts.at(-1) ?? ''
  return lastPart.replace(/\.git$/, '')
}
