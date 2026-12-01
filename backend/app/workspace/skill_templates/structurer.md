# Mimari ve kod yazım kuralları

Bu projenin kod yazarken uyulan kuralları var. Kod yazmadan önce bu kuralları öğren ve uy.

## Önce kuralları bul
- `CLAUDE.md`, `AGENTS.md`, `CONTRIBUTING*`, `docs/` altındaki mimari/kural dokümanları.
- Lint ve biçimlendirme ayarları: `.editorconfig`, `.eslintrc*`, `.prettierrc*`, `pyproject.toml`,
  `setup.cfg`, `.flake8`, `ruff.toml`, `checkstyle.xml`, `.clang-format` vb.
- Klasör yapısı: katmanlar (ör. controller → service → repository), modüllerin sınırları,
  dosya adlandırma biçimi.

## Yaparken
- Yeni kodu, benzer işi yapan mevcut kodun yanına ve onun kalıbıyla yaz.
- Katman kurallarını çiğneme (ör. arayüz katmanından doğrudan veritabanına erişme).
- Adlandırma, hata yönetimi ve log biçiminde projedeki örnekleri izle.
- Gerçekten gerekmedikçe yeni bağımlılık (kütüphane) ekleme; eklemen gerekiyorsa gerekçesini yaz.
- Gereksiz soyutlama ekleme; sade ve okunur kodu tercih et.
- Projede lint/biçimlendirme komutu varsa değiştirdiğin dosyalarda çalıştır.

## Bitirirken
- Kurallara uymayan ama değiştirmediğin bir yer gördüysen düzeltme; raporda öneri olarak belirt.
