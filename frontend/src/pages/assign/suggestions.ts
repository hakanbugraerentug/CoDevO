/*
 * "Benim yerime görev öner" penceresindeki öneriler; üç kaynaktan gelir: TFS, codeBeamer ve diğer ajanlar.
 * GEÇİCİ: Hepsi Görevlendir tasarımındaki (Gorevlendir.dc.html) sahte örnekler. TFS ve codeBeamer
 * entegrasyonları ile ajanların öneri backend'i gelince oradan gelecek.
 */

/** Önerinin geldiği yer. CSS'teki renkler (karo, etiket) bu id'ye göre seçilir. */
export type SuggestionSourceId = 'tfs' | 'codebeamer' | 'agents'

export type Suggestion = {
  /** Kısa tür etiketi, ör. "Bug", "YGÖ", "Security". */
  tag: string
  /** Kaynaktaki numarası ya da kısa bağlamı, ör. "#4821", "YGÖ-112", "kapsam %58". */
  reference: string
  title: string
  /** Kartın altındaki küçük bilgi, ör. "Öncelik 1", "Sprint 24". */
  meta: string
  /** "Görev yap"a basılınca editöre yazılacak görev açıklaması. */
  description: string
}

export type SuggestionSource = {
  id: SuggestionSourceId
  name: string
  subtitle: string
  /** Sütunun bir tam turu kaç saniye sürer. Sütunlar aynı hızda kaymasın diye her birinde farklı. */
  loopSeconds: number
  items: Suggestion[]
}

export const SUGGESTION_SOURCES: SuggestionSource[] = [
  {
    id: 'tfs',
    name: 'TFS',
    subtitle: 'Work item’lar',
    loopSeconds: 46,
    items: [
      {
        tag: 'Bug',
        reference: '#4821',
        title: 'Oturum zaman aşımında kullanıcı yönlendirilmiyor',
        meta: 'Öncelik 1',
        description:
          'TFS #4821: Oturum süresi dolduğunda kullanıcı giriş sayfasına yönlendirilmiyor. Oturum kontrolünü düzelt, yönlendirmeyi ekle ve birim testlerini yaz.',
      },
      {
        tag: 'Task',
        reference: '#4790',
        title: 'Rapor servisine sayfalama ekle',
        meta: 'Sprint 24',
        description:
          'TFS #4790: Rapor servisinin liste uç noktasına sayfalama ekle, sorgu parametrelerini doğrula ve API dokümantasyonunu güncelle.',
      },
      {
        tag: 'Bug',
        reference: '#4812',
        title: 'Tarih filtresi saat dilimini yanlış uyguluyor',
        meta: 'Öncelik 2',
        description:
          'TFS #4812: Tarih filtresi saat dilimini yanlış uyguluyor. Dönüşümü düzelt, sınır durumları için testler ekle.',
      },
      {
        tag: 'Story',
        reference: '#4766',
        title: 'Kullanıcı listesine CSV dışa aktarma',
        meta: 'Sprint 24',
        description:
          'TFS #4766: Kullanıcı listesine CSV dışa aktarma özelliği ekle, büyük listeler için akış kullan ve testlerini yaz.',
      },
      {
        tag: 'Task',
        reference: '#4802',
        title: 'Eski loglama kütüphanesini kaldır',
        meta: 'Teknik borç',
        description:
          'TFS #4802: Eski loglama kütüphanesini kaldır, tüm çağrıları yeni logger’a taşı ve derlemenin temiz geçtiğini doğrula.',
      },
    ],
  },
  {
    id: 'codebeamer',
    name: 'codeBeamer',
    subtitle: 'SGÖ · STT · YGÖ maddeleri',
    loopSeconds: 54,
    items: [
      {
        tag: 'YGÖ',
        reference: 'YGÖ-112',
        title: 'Rapor dışa aktarma PDF formatını desteklemeli',
        meta: 'TFS’te karşılığı yok',
        description:
          'codeBeamer YGÖ-112: Rapor dışa aktarma PDF formatını desteklemeli. PDF üretimini ekle, mevcut dışa aktarma akışına bağla ve testlerini yaz.',
      },
      {
        tag: 'SGÖ',
        reference: 'SGÖ-48',
        title: 'Sistem 3 başarısız girişte hesabı kilitlemeli',
        meta: 'YGÖ eşlemesi eksik',
        description:
          'codeBeamer SGÖ-48: Sistem 3 başarısız girişten sonra hesabı geçici olarak kilitlemeli. Kilitleme mantığını ekle, süreyi yapılandırılabilir yap ve testlerini yaz.',
      },
      {
        tag: 'STT',
        reference: 'STT-207',
        title: 'Yetki matrisi test senaryoları otomatikleştirilmeli',
        meta: 'Test tanımı',
        description: 'codeBeamer STT-207: Yetki matrisi test senaryolarını otomatik testlere dönüştür ve CI’da çalıştır.',
      },
      {
        tag: 'YGÖ',
        reference: 'YGÖ-131',
        title: 'Bildirimler kullanıcı tercihine göre filtrelenmeli',
        meta: 'Yeni madde',
        description:
          'codeBeamer YGÖ-131: Bildirimler kullanıcı tercihine göre filtrelenmeli. Tercih ayarını ekle, bildirim servisinde filtrele ve testlerini yaz.',
      },
      {
        tag: 'SGÖ',
        reference: 'SGÖ-52',
        title: 'Denetim kayıtları 1 yıl saklanmalı',
        meta: 'YGÖ eşlemesi eksik',
        description:
          'codeBeamer SGÖ-52: Denetim kayıtlarının 1 yıl saklanmasını sağla, saklama politikasını ve temizleme görevini ekle.',
      },
    ],
  },
  {
    id: 'agents',
    name: 'Ajanlar',
    subtitle: 'Diğer ajanların önerileri',
    loopSeconds: 50,
    items: [
      {
        tag: 'Security',
        reference: 'bağımlılık',
        title: '3 bağımlılıkta bilinen güvenlik açığı',
        meta: 'Yüksek',
        description:
          'Security ajanı önerisi: 3 bağımlılıkta bilinen güvenlik açığı var. Güvenli sürümlere yükselt, kırılan çağrıları düzelt ve testleri çalıştır.',
      },
      {
        tag: 'Test',
        reference: 'kapsam %58',
        title: 'Ödeme modülünde eksik birim testleri',
        meta: 'Orta',
        description:
          'Test ajanı önerisi: Ödeme modülünde birim test kapsamı düşük. Kritik akışlar için birim testleri yaz.',
      },
      {
        tag: 'Architecture',
        reference: '4 dosya',
        title: 'Servis katmanında yazım kuralı ihlalleri',
        meta: 'Düşük',
        description:
          'Architecture ajanı önerisi: Servis katmanındaki 4 dosyada yazım kuralı ihlali var. Kurallara uygun hale getir.',
      },
      {
        tag: 'Documenter',
        reference: 'README',
        title: 'Kurulum adımları güncel değil',
        meta: 'Düşük',
        description: 'Documenter ajanı önerisi: README’deki kurulum adımlarını güncel yapılandırmaya göre yeniden yaz.',
      },
      {
        tag: 'Deployment',
        reference: 'pipeline',
        title: 'Derleme adımında önbellek kullanılmıyor',
        meta: 'Orta',
        description: 'Deployment ajanı önerisi: Derleme pipeline’ında bağımlılık önbelleğini etkinleştir ve süreyi ölç.',
      },
      {
        tag: 'Designer',
        reference: 'UI',
        title: 'Form hata mesajları tasarım kurallarına uymuyor',
        meta: 'Düşük',
        description:
          'Designer ajanı önerisi: Form hata mesajlarını DESIGN.md kurallarına (--danger, 13px) uygun hale getir.',
      },
    ],
  },
]

/** Bütün kaynaklardaki öneri sayısı; "Benim yerime görev öner" butonunun rozetinde görünür. */
export const SUGGESTION_COUNT = SUGGESTION_SOURCES.reduce((sum, source) => sum + source.items.length, 0)
