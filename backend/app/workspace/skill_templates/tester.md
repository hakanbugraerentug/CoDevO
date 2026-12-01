# Testler

Bu projenin testleri var. Yaptığın her değişiklik testlerle doğrulanmalı.

## Önce test düzenini öğren
- Test klasörleri (`tests/`, `test/`, `__tests__/`, `src/test/`, `*_test.*`, `*.spec.*`) ve test
  aracı (pytest, unittest, jest, vitest, JUnit, go test...).
- Testlerin nasıl çalıştırıldığı: `package.json` script'leri, `Makefile`, `pyproject.toml`,
  `pom.xml`, `build.gradle`, CI ayar dosyaları.

## Yaparken
- Değişiklikten önce ilgili testleri çalıştır; zaten başarısız olan testleri not et.
- Değiştirdiğin davranış için test ekle ya da mevcut testi güncelle. Mümkünse önce testi yaz,
  başarısız olduğunu gör, sonra kodu düzelt.
- Bir testi geçirmek için testi silme, atlama (`skip`) ya da beklenen değeri gerçeğe uydurma.
  Test haklıysa kodu düzelt; test yanlışsa nedenini raporla.
- Dış servislere (ağ, gerçek veritabanı) bağlanan testleri projenin kendi yöntemiyle
  (mock, test veritabanı) çalıştır.

## Bitirirken
- Çalıştırdığın test komutlarını ve sonuçlarını (kaç test geçti/kaldı) olduğu gibi raporla.
- Başarısız test varsa çıktısını kısaltmadan özetle; "geçti" deme.
