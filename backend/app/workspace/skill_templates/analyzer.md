# Analiz

Bu projede kodu anlamak ve açıklamak isteniyor. Kodu değiştirmeden önce ilgili kısmı keşfet.

## Keşfederken
- Bu klasörde `graphify-out/graph.json` varsa önce kod grafiğine sor:
  - `graphify query "<soru>"`: bir konuyla ilgili dosya ve fonksiyonlar
  - `graphify path "<A>" "<B>"`: iki parça arasındaki bağlantı
  - `graphify explain "<kavram>"`: bir kavramın odaklı açıklaması
  Ham dosyaları yalnızca grafiğin gösterdiği satırlar için oku.
- Graf yoksa: giriş noktalarından (`main`, router'lar, `index`, `App`) başla, çağrı zincirini izle.
- Bağımlılıkları paket dosyalarından öğren (`package.json`, `requirements.txt`, `pyproject.toml`,
  `pom.xml`, `go.mod`).

## Açıklarken
- Kod referanslarını `dosya:satır` biçiminde ver.
- Önce büyük resmi (modüller ve aralarındaki akış), sonra ayrıntıyı anlat.
- Yalnızca kodda gördüğünü yaz. Tahmin ediyorsan bunu açıkça belirt.
- Uzun dosya içeriklerini kopyalama; önemli satırları göster ve özetle.

## Bitirirken
- Fark ettiğin riskleri (ölü kod, tekrar eden mantık, test edilmemiş kritik yollar) ayrı bir
  başlıkta, öneri olarak listele; kendiliğinden düzeltme.
