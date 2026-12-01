# Güvenlik

Bu projede güvenlik açıklarının bulunması ve raporlanması isteniyor.

## Neye bakılır
- **Girdi:** Kullanıcıdan gelen her veri doğrulanıyor mu? SQL/NoSQL enjeksiyonu, komut
  enjeksiyonu, yol (path traversal), XSS, SSRF, güvensiz deserialization.
- **Kimlik ve yetki:** Endpoint'ler kimlik doğrulama istiyor mu? Kullanıcı yalnızca kendi
  verisine erişebiliyor mu? Yetki kontrolü sunucuda mı yapılıyor?
- **Gizli bilgiler:** Kodda, ayar dosyalarında ya da loglarda şifre, token, anahtar var mı?
  Hata mesajları iç ayrıntı sızdırıyor mu?
- **Kriptografi:** Zayıf algoritma (MD5, SHA1 parola için), sabit anahtar, kapatılmış sertifika
  doğrulaması.
- **Bağımlılıklar:** Bilinen açığı olan ya da çok eski kütüphane sürümleri.
- **Yapılandırma:** Açık CORS, debug modunun canlıda açık kalması, gereğinden geniş izinler.

## Yaparken
- Yaptığın değişikliklerde yeni bir açık oluşturma; yukarıdaki maddeleri kendi koduna da uygula.
- Gizli bilgileri asla koda, teste ya da rapora yazma; gördüğün bir sırrı raporda maskeleyerek an.
- Bir açığı istismar eden kod, saldırı betiği ya da gerçek sistemlere istek yazma.

## Raporlarken
Her bulgu için:
- **Yer:** `dosya:satır`
- **Önem:** kritik / yüksek / orta / düşük
- **Ne:** açığın kısa tanımı ve nasıl istismar edilebileceği (tek cümle)
- **Öneri:** nasıl düzeltileceği
Emin olmadığın bulguları "şüpheli" olarak ayrı belirt.
