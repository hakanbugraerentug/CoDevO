/*
 * Anasayfadaki modüllerin listesi. Değerler anasayfa tasarımından (Anasayfa.dc.html).
 * Endpoint bağlanınca başlık/alt başlık backend'den gelebilir; konumlar burada kalır.
 */

export type ModuleId =
  | 'gorevlendir'
  | 'bitmis-gorevler'
  | 'dokumanlar'
  | 'mimari'
  | 'dizayn'
  | 'testler'
  | 'canliya-alma'
  | 'guvenlik'
  | 'analiz'

export type HomeModule = {
  id: ModuleId
  title: string
  subtitle: string
  /** Kartın merkezinin yatay konumu: sahne genişliğinin yüzdesi (0 = sol, 100 = sağ). */
  x: number
  /** Kartın merkezinin dikey konumu: sahne yüksekliğinin yüzdesi (0 = üst, 100 = alt). */
  y: number
  /**
   * Modülün sayfası varsa, proje adresine göre yolu (ör. 'assign' → /projects/<id>/assign).
   * Sayfası henüz olmayan modüllerde yok.
   */
  path?: string
}

/** Saat yönünde, en üstteki Görevlendir'den başlayarak. Kartlar bu sırayla belirir. */
export const MODULES: HomeModule[] = [
  { id: 'gorevlendir', title: 'Görevlendir', subtitle: 'Adım adım görev yürütme', x: 50, y: 12, path: 'assign' },
  {
    id: 'bitmis-gorevler',
    title: 'Bitmiş Görevler',
    subtitle: 'Tamamlanan görevler',
    x: 74.4,
    y: 20.9,
    path: 'completed',
  },
  { id: 'dokumanlar', title: 'Proje Dokümanları', subtitle: 'SGÖ · STT · YGÖ', x: 85, y: 43.4 },
  { id: 'mimari', title: 'Mimari', subtitle: 'Kod yazım kuralları', x: 81.5, y: 69 },
  { id: 'dizayn', title: 'Dizayn', subtitle: 'Site, dosya, koddan tasarım', x: 63, y: 86 },
  { id: 'testler', title: 'Testler', subtitle: 'Test görevleri', x: 37, y: 86 },
  { id: 'canliya-alma', title: 'Canlıya Alma', subtitle: 'Deploy adımları', x: 18.5, y: 69 },
  { id: 'guvenlik', title: 'Güvenlik', subtitle: 'Kod taraması ve bulgular', x: 15, y: 43.4 },
  { id: 'analiz', title: 'Analiz', subtitle: 'Deponun bilgi grafiği', x: 25.6, y: 20.9 },
]
